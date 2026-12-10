const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const S=require('../src/scenario-jiufa.js');
const HeroCatalogue=require('../src/heroes.js');
const JiufaMapArt=require('../src/jiufa-map-art.js');

const CORE=['yangping','hanzhong','changan','tianshui'];
const PLACES=['石营','董亭','南安','五丈原','祖厉','金城','襄武','隃麋','街亭','上邽','祁山','陈仓','郿','子午谷','褒中','赤岸','定军山','武都','阴平','阴盘','漆','槐里'];
const PASSES=['潼关','函谷关','武关','阳平关','白水关','剑阁','葭萌关','涪水关','绵竹关'];
const close=(actual,expected,epsilon=.01,label='')=>assert(Math.abs(actual-expected)<epsilon,`${label}${actual} != ${expected}`);

// 历史特性的最终绝对值：逐站点写死，专项测试据此校验，断言与 UI 都不重算倍率。
// 小据点规则档在 2026-11-02 抬到 1200/3900/3600，倍率乘在档值上，所以这些终值跟着基础值一起变。
const historyTargets={
  chencang:{granaryCapacity:7800,maxDurability:60,defense:.15},
  dingjunshan:{grainBase:2.24},
  hanzhong:{granaryCapacity:9000,vaultCapacity:7500},
  chengdu:{grainBase:5},
  shanggui:{garrisonCapacity:1440},
  changan:{moneyBase:2.21},
  luoyang:{moneyBase:2.46},
  tongguan:{maxDurability:100,defense:.36},
  yangping:{maxDurability:95,defense:.35},
  jiange:{maxDurability:100,defense:.36},
  shiying:{granaryCapacity:5850,garrisonCapacity:1440,grainBase:1.2},
  qishan:{maxDurability:60,defense:.15},
  dongting:{defense:.15,moneyBase:.4},
  nanan:{grainBase:2,granaryCapacity:4875},
  xiangwu:{recruitmentBase:1.08,vaultCapacity:4320},
  baozhong:{granaryCapacity:5460,moneyBase:.6},
  chian:{maxDurability:54,defense:.15,grainBase:1.28},
  wuzhangyuan:{grainBase:2,defense:.15}
};
const productionTargets={};
for(const id of ['jieting','zuli','jincheng','yumi','shanggui','qishan','chencang','mei','yinpan','qi','huaili'])
  productionTargets[id]={recruitmentBase:.7,grainBase:1.4,moneyBase:.3};
for(const id of ['wuzhangyuan','dingjunshan','wudu','baozhong','shiying'])
  productionTargets[id]={recruitmentBase:.6,grainBase:1.3,moneyBase:.3};
const bonusAt=(id,field)=>{const entry=S.siteBonuses[id];return entry?entry.multipliers[field]:undefined;};
const historyValue=(id,field,fallback)=>{const target=(historyTargets[id]||{})[field];return target===undefined?fallback:target;};
// 解析顺序是规则档 → 历史倍率 → siteOverrides 绝对覆盖，因此期望值要先吃覆盖、再吃历史终值。
const overrideAt=(id,field)=>S.siteOverrides[id]?.[field];
const designValue=(id,field,fallback)=>productionTargets[id]?.[field]??overrideAt(id,field)??historyValue(id,field,fallback);
// 关口常驻免伤只从 siteRules 取值，道路方向按被攻击据点（road.to）折算。
const siegeReductionOf=id=>S.siteRules(id).siegeDamageReduction??0;
const takenFactor=id=>1-siegeReductionOf(id);
function createHarness(){
  const nodes=new Map(),box={width:1100,height:720},bodyClasses=new Set(),windowEvents={};
  function makeNode(id){
    const node={
      id,value:'',checked:true,hidden:true,open:false,attributes:{},events:{},classes:new Set(),markup:'',
      get innerHTML(){return this.markup;},
      set innerHTML(value){this.markup=String(value);register(this.markup);},
      classList:{
        toggle(name,on){if(on)node.classes.add(name);else node.classes.delete(name);},
        add(name){node.classes.add(name);},remove(name){node.classes.delete(name);},contains(name){return node.classes.has(name);}
      },
      style:{setProperty(){}},
      focus(){},blur(){},close(){this.open=false;},showModal(){this.open=true;},
      setAttribute(key,value){this.attributes[key]=value;},
      insertAdjacentHTML(where,value){this.markup+=value;register(value);},
      addEventListener(name,fn){this.events[name]=fn;},
      getBoundingClientRect(){return box;},
      getScreenCTM(){return {inverse(){return {};}};},
      setPointerCapture(){},hasPointerCapture(){return true;},releasePointerCapture(){},
      querySelector(){return {focus(){}};}
    };
    return node;
  }
  function register(html){for(const match of String(html).matchAll(/id="([^"\s]+)"/g))if(!nodes.has(match[1]))nodes.set(match[1],makeNode(match[1]));}
  register(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'));
  const get=id=>{assert(nodes.has(id),'Missing element '+id);return nodes.get(id);};
  const context={
    ScenarioJiufa:S,
    HeroCatalogue,
    JiufaMapArt,
    document:{getElementById:get,querySelectorAll:()=>[],body:{classList:{add(name){bodyClasses.add(name);},remove(name){bodyClasses.delete(name);},toggle(name,on){on?bodyClasses.add(name):bodyClasses.delete(name);},contains(name){return bodyClasses.has(name);}}}},
    window:{addEventListener(name,fn){(windowEvents[name]??=[]).push(fn);}},
    DOMPoint:class{constructor(x,y){this.x=x;this.y=y;}matrixTransform(){return this;}}
  };
  vm.createContext(context);
  vm.runInContext(readBrowserSource('scenario-jiufa-map.js'),context);
  return {get,bodyClasses};
}

function run(){
  let passed=0;
  const test=(name,fn)=>{fn();passed++;console.log('PASS '+name);};

  test('scenario metadata registers the playable map with an independent save key',()=>{
    assert.equal(S.id,'jiufa-253');assert.equal(S.title,'九伐中原');assert.equal(S.year,234);
    assert.equal(S.mapOnly,false);assert.equal(S.playable,true);assert.equal(S.mapId,'jiufa');
    assert.equal(S.saveKey,'sanguo-jiufa-253-v1');
    assert.equal(S.dialogId,'scenario-jiufa-dialog');assert.equal(S.openButtonId,'play-jiufa');
    assert.deepEqual(S.diplomacy.initial,[{from:'wei',to:'shu',value:0},{from:'shu',to:'wei',value:0}]);
    for(const site of S.sites){for(const key of ['troops','grain','money','rate','grainRate','moneyRate','income','garrisonCapacity','granaryCapacity','vaultCapacity','autoRecruitLimit','maxDurability','defense','recruitmentBase','grain'])assert.equal(site[key],undefined,`${site.name} has ${key}`);assert(S.siteRules(site),`${site.name} resolves static rules`);}
  });

  test('initial stocks cover all 42 sites, stay inside resolved caps and expose faction totals',()=>{
    assert.equal(Object.isFrozen(S.initialResources),true);
    assert.deepEqual(Object.keys(S.initialResources).sort(),S.sites.map(site=>site.id).sort());
    for(const site of S.sites){
      const stock=S.initialResources[site.id],rules=S.siteRules(site);
      assert.equal(Object.isFrozen(stock),true,`${site.id} stock is frozen`);
      assert.deepEqual(Object.keys(stock).sort(),['grain','money','troops']);
      for(const [field,cap] of [['troops',rules.garrisonCapacity],['grain',rules.granaryCapacity],['money',rules.vaultCapacity]]){
        assert(Number.isInteger(stock[field])&&stock[field]>=0,`${site.id} ${field} must be a non-negative integer`);
        assert(stock[field]<=cap,`${site.id} ${field} ${stock[field]} exceeds the resolved cap ${cap}`);
      }
    }
    const totals=faction=>S.factionSites[faction].siteIds.reduce((sum,id)=>{const stock=S.initialResources[id];return {troops:sum.troops+stock.troops,grain:sum.grain+stock.grain,money:sum.money+stock.money};},{troops:0,grain:0,money:0});
    assert.deepEqual(totals('wei'),{troops:15250,grain:58250,money:25710});
    assert.deepEqual(totals('shu'),{troops:10300,grain:53000,money:15310});
    assert(totals('wei').troops>totals('shu').troops,'Wei keeps the larger pool');
    assert(totals('wei').money>totals('shu').money,'Wei keeps the richer treasury');
    assert.deepEqual(S.initialResources.luoyang,{troops:900,grain:3500,money:3200},'洛阳都城储备再减第二轮');
    assert.deepEqual(S.initialResources.chengdu,{troops:500,grain:2300,money:1000},'成都再压一档都城储备');
    assert.deepEqual(S.initialResources.tongguan,{troops:500,grain:3400,money:700},'潼关两轮都只减兵粮');
    assert.deepEqual(S.initialResources.hangu,{troops:500,grain:2600,money:500},'函谷关与潼关同减兵粮');
    assert.deepEqual(S.initialResources.changan,{troops:1200,grain:3200,money:3000},'关中中枢两轮连让，只留1200守军');
    assert.deepEqual(S.initialResources.mianzhu,{troops:200,grain:2600,money:300},'绵竹关第二轮再减兵力');
    assert.equal(S.initialResources.hanzhong.troops,1300,'the northern-expedition base keeps a reserve below its raised cap');
    assert.equal(S.initialResources.hanzhong.grain,6000);assert.equal(S.initialResources.hanzhong.money,2600);
    assert.equal(S.initialResources.yangping.troops,800,'阳平关以守关兵力换掉部分前锋储备');
    assert.equal(S.initialResources.yangping.grain,5400);assert.equal(S.initialResources.yangping.money,550);
    assert.equal(S.initialResources.chian.troops,400,'赤岸保留褒斜道中段前哨增兵的第二轮减编');
    assert.equal(S.byId.wuzhangyuan.faction,'shu','五丈原按剧本架空设定归蜀，作为褒斜道出山前哨');
    assert.deepEqual(S.initialResources.wuzhangyuan,{troops:1000,grain:1500,money:600},'五丈原仍按上一轮的前哨配置开局');
    assert.equal(S.siteRules('wuzhangyuan').garrisonCapacity,1200,'五丈原沿用抬档后的普通小据点驻军上限');
    assert.equal(S.initialResources.mei.troops,1150,'郿接管五丈原方向的魏军前锋');
    assert.equal(S.initialResources.baozhong.troops,200,'褒中把兵力前出给赤岸与五丈原');
    assert.equal(S.initialHeroCities.zhonghui,'mei','钟会随据点归属改驻郿口');
    assert.equal(S.initialResources.chencang.grain,4000,'Chencang stores reserves under its doubled granary');
    assert.equal(S.initialResources['wei-rear'].grain,15000);
    assert.equal(S.initialResources['shu-rear'].grain,12500);
    // 2026-11-02 减压名单逐项钉住，防止后续批次悄悄改回：只动库存，规则档另有专项校验。
    for(const [id,troops,grain,money] of [['shangyong',700,2300,900],['xiangwu',300,1400,500],['nanan',300,1400,300],['jiange',550,3800,450],['baishui',450,2700,320],['jiameng',350,2300,260]])
      assert.deepEqual(S.initialResources[id],{troops,grain,money},`${id} 按第一轮减压表开局`);
    // 第二轮（同日）只减兵力与个别粮草，洛阳、潼关、绵竹关、赤岸已在上方单独钉住。
    for(const [id,troops,grain,money] of [['yinpan',200,850,200],['qi',150,700,180],['wuguan',400,2400,350],['shanggui',400,1500,380],['anding',800,2800,1000],['wuwei',500,1500,800],['zitong',500,2600,1100],['dingjunshan',100,2200,220]])
      assert.deepEqual(S.initialResources[id],{troops,grain,money},`${id} 按第二轮减压表开局`);
    // 子午谷在第二轮被压到100后，开局逼长安连续发车补防；2026-11-03 回到150，缺口135已低于补防的150门槛。
    assert.deepEqual(S.initialResources.ziwugu,{troops:150,grain:600,money:140},'子午谷按补防线下值开局');
    assert.equal(Object.isFrozen(S.resourceNotes),true);
    assert.deepEqual(Object.keys(S.resourceNotes).sort(),['蜀','魏'].sort());
    for(const text of Object.values(S.resourceNotes))assert(text.length>20);
    assert(S.introduction.includes('初始钱粮兵')&&S.introduction.includes('架空魏蜀武将名册'));
    assert(S.note.includes('初始钱粮兵')&&S.note.includes('已接入引擎')&&S.note.includes('独立存档'));
  });

  test('253 roster keeps the listed 249–253 casualties plus nine post-234 officers, seats 曹叡 as Wei ruler and stations every officer',()=>{
    assert.equal(S.heroes.length,HeroCatalogue.heroes.length-8);assert.equal(S.heroes.length,256);
    const byId=Object.fromEntries(S.heroes.map(hero=>[hero.id,hero]));
    const wei=S.factions.find(faction=>faction.id==='wei'),shu=S.factions.find(faction=>faction.id==='shu');
    assert.equal(wei.heroIds.length,25);assert.equal(shu.heroIds.length,25);
    assert.equal(wei.leaderId,'caorui','开局234年10月的魏帝是曹叡，不是239年才即位的曹芳');
    assert.equal(byId.caorui.status,'faction');assert.equal(byId.caorui.faction,'魏');assert.equal(byId.caorui.assignment,'曹叡');
    assert.equal(S.initialHeroCities.caorui,'luoyang');
    assert.equal(byId.caofang,undefined,'曹芳234年只有两岁，不入本图名册');
    assert.equal(S.heroes.filter(hero=>hero.status==='faction').length,50);
    assert.deepEqual(S.relaxedDeathIds,['sima','caoshuang','heyan','huanfan','xumiao','tianyu','dengzhi','menghuo','mazhong']);
    for(const id of S.relaxedDeathIds)assert.equal(byId[id].status,'faction',`${id} stays after the relaxed cutoff`);
    assert.deepEqual(S.lateOfficerIds,['chenqun','xinpi','yanghu','manchong','huangquan','jiangwan','wangping','madai','weiyan']);
    for(const id of S.lateOfficerIds){
      const hero=byId[id];
      assert.equal(hero.status,'faction',`${id} stays on the roster`);
      assert(hero.death>=234,`${id} must belong to the post-Zhuge Liang timeline`);
      assert.equal(hero.reason,null,`${id} resolves through heroOverrides, not a missing faction`);
      assert(Object.hasOwn(S.heroOverrides,id)&&typeof S.heroOverrides[id].assignment==='string',`${id} is pinned by an override`);
    }
    assert.equal(byId.chenqun.faction,'魏');assert.equal(byId.xinpi.faction,'魏');assert.equal(byId.yanghu.faction,'魏');
    assert.equal(byId.manchong.faction,'魏');assert.equal(byId.huangquan.faction,'魏');
    assert.equal(byId.jiangwan.faction,'蜀');assert.equal(byId.wangping.faction,'蜀');assert.equal(byId.madai.faction,'蜀');assert.equal(byId.weiyan.faction,'蜀');
    assert.equal(byId.sima.faction,'魏');assert.equal(byId.caoshuang.faction,'魏');assert.equal(byId.tianyu.faction,'魏');assert.equal(byId.xumiao.faction,'魏');
    assert.equal(byId.dengzhi.faction,'蜀');assert.equal(byId.menghuo.faction,'蜀');assert.equal(byId.mazhong.faction,'蜀');
    assert.equal(byId.zhuge.status,'dead');assert.equal(byId.sun.status,'dead');assert.equal(byId.zhuran.status,'dead','the relaxed list does not resurrect Wu officers');
    assert.equal(byId.feiyi.status,'faction','a death year of 253 stays on the roster');
    assert.equal(byId.xiahouba.faction,'蜀');assert.equal(byId.xiahouba.assignment,'刘禅');
    assert.deepEqual(S.heroOverrides,{caorui:{assignment:'曹叡'},xiahouba:{assignment:'刘禅'},s_jiangwei:{assignment:'刘禅'},chenqun:{assignment:'曹芳'},xinpi:{assignment:'曹芳'},yanghu:{assignment:'曹芳'},manchong:{assignment:'曹芳'},huangquan:{assignment:'曹芳'},jiangwan:{assignment:'刘禅'},wangping:{assignment:'刘禅'},madai:{assignment:'刘禅'},weiyan:{assignment:'刘禅'}});
    assert.deepEqual(S.excludedHeroIds,['jiangwei','caofang','s_lvbu','s_chengong','s_cao','s_yuanshao','s_zhang','s_lumeng']);assert.equal(byId.jiangwei,undefined,'普通姜维不进入本图名册');assert.equal(byId.s_lvbu,undefined,'神吕布不进入九伐名册');assert.equal(byId.s_chengong,undefined,'神陈宫不进入九伐名册');assert.equal(byId.s_yuanshao,undefined,'特殊袁绍不进入九伐名册');assert.equal(byId.s_zhang,undefined,'特殊张飞不进入九伐名册');assert.equal(byId.s_lumeng,undefined,'特殊吕蒙不进入九伐名册');
    assert.equal(byId.s_jiangwei.status,'faction');assert.equal(byId.s_jiangwei.faction,'蜀');assert.equal(byId.s_jiangwei.assignment,'刘禅');
    for(const id of ['dingfeng','lukang','zhugeke'])assert.equal(byId[id].reason,'missing-faction',`${id} is Wu, not a Jiufa faction`);
    assert.equal(byId.yanghu.status,'faction','羊祜直接编入魏，不再留在野');assert.equal(byId.huatuo.status,'unconfigured');
    assert.deepEqual(S.heroes.filter(hero=>hero.status==='unconfigured').map(hero=>hero.id),['huatuo','dingfeng','lukang','zhugeke']);
    assert.equal(S.heroes.filter(hero=>hero.status==='free').length,0,'本图名册没有可用在野武将');
    assert.equal(S.heroes.filter(hero=>hero.status==='dead').length,202);
    assert(S.heroSource.includes('227/2')&&S.heroSource.includes('249/1')&&S.heroSource.includes('249年1月后去世的9人')&&S.heroSource.includes('夏侯霸')&&S.heroSource.includes('九伐孤忠｜姜维')&&S.heroSource.includes('234年及以后')&&S.heroSource.includes('羊祜')&&S.heroSource.includes('魏延')&&S.heroSource.includes('满宠')&&S.heroSource.includes('黄权'));
    assert(S.heroSource.includes('曹叡')&&S.heroSource.includes('226—239')&&S.heroSource.includes('曹芳232年生'),`${S.heroSource}`);
    const stationed=new Set(Object.values(S.garrisons).flat());
    assert.equal(stationed.size,50);assert.equal(Object.keys(S.initialHeroCities).length,50);
    assert.equal(S.initialHeroCities.sima,'luoyang');assert.equal(S.initialHeroCities.dengzhi,'chengdu');assert.equal(S.initialHeroCities.menghuo,'wudu');assert.equal(S.initialHeroCities.mazhong,'fushui');
    assert.equal(S.initialHeroCities.chenqun,'luoyang');assert.equal(S.initialHeroCities.xinpi,'changan');assert.equal(S.initialHeroCities.yanghu,'shangyong');
    assert.equal(S.initialHeroCities.jiangwan,'zitong');assert.equal(S.initialHeroCities.wangping,'hanzhong');assert.equal(S.initialHeroCities.madai,'hanzhong');
    assert.equal(S.initialHeroCities.manchong,'changan','满宠督关中，驻长安');assert.equal(S.initialHeroCities.huangquan,'shangyong','黄权名义领益州，驻上庸');assert.equal(S.initialHeroCities.weiyan,'hanzhong','魏延镇北，驻汉中');
    assert.equal(S.initialHeroCities.s_jiangwei,'yangping');
    for(const id of ['wei-rear','shu-rear'])assert(!Object.hasOwn(S.garrisons,id),`${id} 不得配置初始驻将`);
    for(const id of ['chencang','jieting','qishan','dongting','nanan','shiying','wudu','yinping','baozhong','chian'])assert(S.garrisons[id]?.length>0,`${id} 前线小据点需要驻将`);
    assert.deepEqual(S.garrisons.zitong,['jiangwan'],'梓潼只有蒋琬一名驻将');
    for(const [siteId,ids] of Object.entries(S.garrisons)){
      const site=S.byId[siteId],owner=S.factions.find(faction=>faction.id===site.faction).name;
      assert(site.kind==='city'||site.kind==='pass'||site.kind==='place',`${siteId} is not a stationable site`);
      for(const id of ids)assert.equal(byId[id].faction,owner,`${id} does not belong to ${siteId}'s owner`);
    }
    for(const hero of S.heroes.filter(hero=>hero.status==='faction')){
      assert(stationed.has(hero.id),`${hero.name} has no station`);
      const entry=HeroCatalogue.byId[hero.id];
      assert(entry,`${hero.id} is missing from the hero catalogue`);
      for(const key of ['command','might','intelligence','politics'])assert(Number.isFinite(entry[key]),`${hero.id} ${key}`);
    }
    assert.deepEqual(shu.heroIds.filter(id=>id==='s_jiangwei'),['s_jiangwei']);
    assert(!shu.heroIds.includes('jiangwei'),'普通姜维已由特殊武将替换');
    assert.equal(S.initialHeroCities.s_jiangwei,'yangping');
    assert(!Object.hasOwn(S.initialHeroCities,'jiangwei'));
    assert.equal(S.initialHeroCities.xiahouba,'yangping');
  });

  test('9 cities, 2 rear nodes, 9 passes and 22 corridor places',()=>{
    const byKind=kind=>S.sites.filter(site=>site.kind===kind);
    assert.equal(S.sites.length,42);assert.equal(new Set(S.sites.map(site=>site.id)).size,42);
    assert.deepEqual(byKind('city').map(site=>site.name).sort(),['上庸','天水','安定','成都','武威','洛阳','汉中','长安','梓潼'].sort());
    assert.equal(byKind('city').length,9);assert.equal(byKind('rear').length,2);assert.equal(byKind('pass').length,9);assert.equal(byKind('place').length,22);
    assert.deepEqual(byKind('pass').map(site=>site.name).sort(),PASSES.slice().sort());
    assert.deepEqual(byKind('place').map(site=>site.name).sort(),PLACES.slice().sort());
    assert.deepEqual(byKind('rear').map(site=>site.name),['后方城市','后方城市']);
    assert.deepEqual(byKind('rear').map(site=>site.shortName).sort(),['蜀后方','魏后方']);
    for(const site of ['成固','兴势','江油','渝麋','骆谷'])assert(!S.sites.some(candidate=>candidate.name===site),`${site} should not be a map site`);
  });

  test('魏蜀 ownership covers every site and no third faction appears',()=>{
    assert.deepEqual(S.factions.map(faction=>faction.name),['魏','蜀']);
    assert.equal(S.factions[0].color,'#536c91');assert.equal(S.factions[1].color,'#427568');
    const wei=S.factions.find(faction=>faction.id==='wei'),shu=S.factions.find(faction=>faction.id==='shu');
    assert.deepEqual(S.factionSites.wei.cityIds.map(id=>S.byId[id].name).sort(),['上庸','天水','安定','武威','洛阳','长安'].sort());
    assert.deepEqual(S.factionSites.shu.cityIds.map(id=>S.byId[id].name).sort(),['成都','汉中','梓潼'].sort());
    assert.deepEqual(S.factionSites.wei.passIds.map(id=>S.byId[id].name).sort(),['潼关','函谷关','武关'].sort());
    assert.deepEqual(S.factionSites.shu.passIds.map(id=>S.byId[id].name).sort(),PASSES.filter(name=>!['潼关','函谷关','武关'].includes(name)).sort());
    assert.deepEqual(S.factionSites.wei.placeIds.map(id=>S.byId[id].name).sort(),['董亭','南安','祖厉','金城','襄武','隃麋','街亭','上邽','祁山','陈仓','郿','子午谷','阴盘','漆','槐里'].sort());
    assert.deepEqual(S.factionSites.shu.placeIds.map(id=>S.byId[id].name).sort(),['石营','五丈原','褒中','赤岸','定军山','武都','阴平'].sort());
    assert.equal(wei.name,'魏');assert.equal(shu.name,'蜀');
    assert.equal(S.factionSites.wei.siteIds.length,25);assert.equal(S.factionSites.shu.siteIds.length,17);
    for(const site of S.sites){assert(S.siteOwners[site.id]);assert(S.byId[site.id]===site);assert(S.regions[site.region]);assert(site.x>S.viewport.x&&site.x<S.viewport.x+S.viewport.w);assert(site.y>S.viewport.y&&site.y<S.viewport.y+S.viewport.h);assert(site.notes);}
  });

  test('small places stay inside the Yangping-Hanzhong-Changan-Tianshui corridor',()=>{
    const andingChain=new Set(['yinpan','qi','huaili','zuli']);
    for(const site of S.sites.filter(site=>site.kind==='place')){
      if(andingChain.has(site.id))continue;
      const distance=Math.min(...CORE.map(id=>Math.hypot(site.x-S.byId[id].x,site.y-S.byId[id].y)));
      assert(distance<=380,`${site.name} is ${Math.round(distance)}px from the corridor`);
    }
    for(const id of ['jieting','chencang','ziwugu','qishan','wudu','yinping','dingjunshan','baozhong','chian'])assert(S.byId[id],`missing corridor place ${id}`);
    for(const pass of S.sites.filter(site=>site.kind==='pass')){
      const nearest=Math.min(...S.sites.filter(site=>site.kind==='city').map(city=>Math.hypot(pass.x-city.x,pass.y-city.y)));
      assert(nearest<420,`${pass.name} is not near a city`);
    }
    const wudu=S.byId.wudu,yangping=S.byId.yangping,qishan=S.byId.qishan,hanzhong=S.byId.hanzhong;
    const jieting=S.byId.jieting,shanggui=S.byId.shanggui,tianshui=S.byId.tianshui;
    assert(wudu.x<yangping.x&&wudu.y<yangping.y,'武都应在阳平关西北');
    assert(yangping.y-wudu.y>=40,'武都应在阳平关上方留出明显间距');
    assert(wudu.x>qishan.x&&wudu.y>qishan.y,'武都应在祁山东南');
    assert(jieting.y<tianshui.y&&tianshui.y<shanggui.y&&shanggui.y<qishan.y&&qishan.y<wudu.y,'陇右诸点应由北向南依次排列');
    assert(tianshui.x<shanggui.x&&tianshui.y<shanggui.y,'冀县代表节点应在上邽西北');
    assert(qishan.x<shanggui.x&&qishan.y>shanggui.y,'祁山应在上邽西南');
    const qishanRoad=S.roadBetween('tianshui','qishan');
    assert(qishanRoad.via[0]>S.byId.dongting.x+80,'祁山道曲线应与西侧董亭支路拉开');
    assert(yangping.x<hanzhong.x&&yangping.y<hanzhong.y,'阳平关应在汉中西北');
    const jiange=S.byId.jiange,jiameng=S.byId.jiameng,fushui=S.byId.fushui,mianzhu=S.byId.mianzhu,zitong=S.byId.zitong;
    assert(jiameng.x>jiange.x&&jiameng.y<jiange.y,'葭萌关应在剑阁东北');
    assert(zitong.y>jiange.y&&zitong.x<=jiange.x,'梓潼应在剑阁南偏西');
    assert(fushui.x<zitong.x&&fushui.y<zitong.y,'按南坝定位的涪水关应在梓潼西北');
    assert(mianzhu.y>fushui.y&&mianzhu.y>zitong.y,'绵竹关应在涪水关和梓潼以南');
    assert(S.byId.chengdu.x<mianzhu.x&&S.byId.chengdu.y>mianzhu.y,'成都应在绵竹关西南');
    const yinpingRoad=S.roadBetween('yinping','fushui');
    assert(S.byId.yinping.y<fushui.y&&yinpingRoad.via[0]<fushui.x,'阴平道应从北向南沿剑阁西侧山地出山');
    assert(S.roadBetween('baishui','jiameng'));
    assert(S.roadBetween('jiange','zitong'));
    assert.equal(S.roadBetween('jiameng','zitong'),null);
  });

  test('Anding-Changan road runs through the three prefecture seats',()=>{
    const chain=['anding','yinpan','qi','huaili','changan'];
    for(let index=0;index<chain.length-1;index++)assert(S.roadBetween(chain[index],chain[index+1]),`missing ${chain[index]}-${chain[index+1]}`);
    assert.equal(S.route('anding','changan').join('|'),chain.join('|'));
    assert.deepEqual(chain.slice(1,4).map(id=>S.byId[id].name),['阴盘','漆','槐里']);
    for(const id of chain.slice(1,4))assert.equal(S.factionSites.wei.placeIds.includes(id),true,`${id} should be Wei`);
  });

  test('four new prefectures split corridors without changing total distance or march time',()=>{
    const corridors=[
      {path:['wuwei','zuli','anding'],km:614,speed:.85},
      {path:['wuwei','jincheng','xiangwu','tianshui'],km:660,speed:.85},
      {path:['jieting','yumi','chencang'],km:205,speed:.75}
    ];
    for(const {path,km,speed} of corridors){
      for(const ids of [path,path.slice().reverse()]){
        const plan=S.routePlan(ids[0],ids.at(-1));
        assert.deepEqual(plan.path,ids);
        assert.equal(plan.distanceKm,km);
        close(plan.seconds,km/(6*speed),1e-9);
      }
      assert.equal(S.roadBetween(path[0],path.at(-1)),null);
      for(const id of path.slice(1,-1)){
        assert.equal(S.byId[id].kind,'place');assert.equal(S.byId[id].faction,'wei');
        assert.equal(S.siteRules(id).profileId,'place');
      }
    }
    assert(S.byId.zuli.x>S.byId.wuwei.x&&S.byId.zuli.x<S.byId.anding.x);
    assert(S.byId.jincheng.y>S.byId.wuwei.y&&S.byId.jincheng.y<S.byId.xiangwu.y);
    assert(S.byId.xiangwu.x<S.byId.tianshui.x&&S.byId.xiangwu.y<S.byId.tianshui.y);
    assert(S.byId.yumi.x<S.byId.chencang.x&&S.byId.yumi.y<S.byId.chencang.y);
  });

  test('road effects still bind existing segments and split corridors retain terrain and external modifiers',()=>{
    const existing=new Set(S.roads.map(road=>[road.from,road.to].sort().join('|')));
    for(const rule of S.marchModifiers)for(const key of rule.roadKeys)assert(existing.has(key),`${rule.label} points at deleted ${key}`);
    for(const rule of S.combatRules.roadDamageRules)assert(existing.has([rule.from,rule.to].sort().join('|')),`${rule.label} points at a deleted road`);
    for(const path of [['wuwei','zuli','anding'],['wuwei','jincheng','xiangwu','tianshui'],['jieting','yumi','chencang']]){
      for(const ids of [path,path.slice().reverse()]){
        const options={modifiers:[()=>({id:'external-slow',speedDelta:-.1})]};
        const plan=S.routePlan(ids[0],ids.at(-1),options);
        assert.deepEqual(plan.path,ids);
        for(const leg of plan.legs){
          const terrainSpeed=S.terrainTypes[leg.terrainId].speed;
          close(leg.speedFactor,terrainSpeed-.1,1e-9);
          assert.equal(leg.modifiers.length,1);
          assert.equal(leg.modifiers[0].id,'external-slow');
          close(S.combatDamageFactor('field','attacker',leg),.9,1e-9);
          close(S.combatDamageFactor('siege','attacker',leg),.9,1e-9);
          assert.equal(S.combatDamageFactor('siege','defender',leg),1);
        }
      }
    }
    close(S.marchProfile('chencang','yangping').speedFactor,.4,1e-9);
    close(S.combatDamageFactor('field','attacker',{from:'chencang',to:'yangping'}),.81,1e-9);
  });

  test('northern expedition branches and Wuzhangyuan preserve corridor effects',()=>{
    assert.deepEqual(S.neighbors('shiying').map(site=>site.id).sort(),['qishan','wudu']);
    assert.deepEqual(S.neighbors('dongting').map(site=>site.id).sort(),['nanan','qishan','tianshui']);
    assert.deepEqual(S.route('shiying','nanan'),['shiying','qishan','dongting','nanan']);
    assert.equal(S.roadBetween('shiying','dongting'),null);
    assert.deepEqual(S.route('wudu','tianshui'),['wudu','shiying','qishan','tianshui']);
    assert(S.roadBetween('nanan','xiangwu'));
    assert.equal(S.byId.shiying.faction,'shu');
    assert.equal(S.byId.wuzhangyuan.faction,'shu','五丈原按剧本架空设定成为蜀方褒斜道出山前哨');
    for(const id of ['dongting','nanan'])assert.equal(S.byId[id].faction,'wei');
    assert.equal(S.byId.mei.faction,'wei','魏方以郿口接住五丈原方向的锋线');
    for(const id of ['shiying','dongting','nanan','wuzhangyuan'])assert.equal(S.siteRules(id).profileId,'place');
    const qishan=S.routePlan('wudu','qishan');
    assert.deepEqual(qishan.path,['wudu','shiying','qishan']);
    assert.equal(qishan.distanceKm,93);close(qishan.seconds,93/4.5,1e-9);
    assert.equal(S.roadBetween('qishan','wudu'),null);
    assert.equal(S.roadBetween('chian','mei'),null);
    assert(S.byId.wuzhangyuan.x<S.byId.mei.x&&S.byId.wuzhangyuan.y>S.byId.mei.y);
    assert(S.byId.wuzhangyuan.y>735,'五丈原须位于渭水南岸');
    for(const path of [['chian','wuzhangyuan','mei'],['mei','wuzhangyuan','chian']]){
      const plan=S.routePlan(path[0],path[2]);
      assert.deepEqual(plan.path,path);assert.equal(plan.distanceKm,153);
      close(plan.seconds,153/(6*.45),1e-9);
      for(const leg of plan.legs){
        close(leg.speedFactor,.45,1e-9);
        assert.deepEqual(leg.modifiers.map(rule=>rule.id),['baoxie-extra-slow']);
      }
    }
  });

  test('roads are valid, connected and label the northern-expedition routes',()=>{
    const seen=new Set();
    for(const road of S.roads){
      assert(S.byId[road.from]&&S.byId[road.to]);assert.notEqual(road.from,road.to);assert(Array.isArray(road.via)&&road.via.length===2);
      const key=[road.from,road.to].sort().join('|');assert(!seen.has(key),`duplicate road ${key}`);seen.add(key);
    }
    assert.equal(S.roads.length,51);
    assert.equal(S.routePlan('wuwei','tianshui').distanceKm,660);
    assert.equal(S.roadBetween('wuwei','jincheng').label,'金城道');
    assert.equal(S.roadBetween('yinping','baishui'),null);
    assert.equal(S.roadBetween('yinping','fushui').label,'阴平道');
    const reached=new Set(['chengdu']),queue=['chengdu'];
    while(queue.length){const id=queue.shift();for(const link of S.links(id))if(!reached.has(link.other)){reached.add(link.other);queue.push(link.other);}}
    assert.equal(reached.size,S.sites.length);
    for(const site of S.sites)assert(S.links(site.id).length>0,`${site.name} is isolated`);
    const labels=new Set(S.roads.map(road=>road.label).filter(Boolean));
    for(const label of ['陇山道','陈仓道','褒斜道','子午道','金牛道','阴平道','祁山道','汉水道','武关道','金城道'])assert(labels.has(label),`missing ${label}`);
    const route=S.route('chengdu','changan');
    assert.deepEqual(route,['chengdu','mianzhu','zitong','jiange','jiameng','baishui','yangping','chencang','mei','changan']);
    assert.equal(S.route('hanzhong','changan').join('|'),'hanzhong|baozhong|chian|wuzhangyuan|mei|changan');
    assert.equal(S.route('no-such-site','changan'),null);
    assert(S.roadBetween('yangping','chencang'));
  });

  test('Fushui gates the Yinping branch and the main road joins it only at Mianzhu',()=>{
    assert.equal(S.roadBetween('zitong','fushui'),null);
    assert(S.roadBetween('zitong','mianzhu'));
    assert.deepEqual(S.neighbors('fushui').map(site=>site.id).sort(),['mianzhu','yinping']);
    assert.deepEqual(S.route('fushui','chengdu'),['fushui','mianzhu','chengdu']);
    // 删除涪水关后，阴平仍能绕走北方主干，但阴平南下支路不能越关直达绵竹。
    assert.equal(S.roadBetween('yinping','mianzhu'),null);
    assert.equal(S.route('chengdu','hanzhong').includes('fushui'),false);
  });

  test('rear transport can only deliver directly to a first neighbor without changing speed',()=>{
    assert.equal(S.byId.hulao,undefined);
    assert.equal(S.siteRules('hulao'),null);
    assert.equal(S.routePlan('hulao','luoyang'),null);
    assert.deepEqual(S.neighbors('wei-rear').map(site=>site.id).sort(),['luoyang','shangyong']);
    for(const from of ['shu-rear','wei-rear'])for(const target of S.sites){
      const allowed=!!S.roadBetween(from,target.id);
      assert.equal(S.canTransport(from,target.id),allowed);
      const plan=S.transportRoutePlan(from,target.id);
      if(!allowed){assert.equal(plan,null);continue;}
      assert.deepEqual(plan.path,[from,target.id]);
      close(plan.seconds,S.marchTime(from,target.id),1e-9);
      assert(Object.isFrozen(plan)&&Object.isFrozen(plan.path));
    }
    assert.equal(S.canTransport('shu-rear','hanzhong'),false);
    assert.equal(S.canTransport('wei-rear','luoyang'),true);
    assert.equal(S.canTransport('unknown','chengdu'),false);
    assert.equal(S.canTransport('chengdu','chengdu'),false);
    assert.deepEqual(S.transportRoutePlan('chengdu','hanzhong'),S.routePlan('chengdu','hanzhong'));
    close(S.transportRoutePlan('shu-rear','chengdu',{modifiers:[()=>({timeMultiplier:2})]}).seconds,40);
    assert(S.routePlan('shu-rear','hanzhong'),'ordinary route preview stays geographic');
  });

  test('every road exposes planned distance, terrain and normal march time',()=>{
    assert.equal(S.baseSpeedKmPerSecond,6);
    const counts={plain:0,hills:0,mountain:0,gorge:0};
    for(const road of S.roads){
      const type=S.terrainTypes[road.terrain];
      assert(type,`${road.from}-${road.to} has unknown terrain`);
      counts[road.terrain]+=1;
      assert(Number.isInteger(road.distanceKm)&&road.distanceKm>0,`${road.from}-${road.to} has invalid km`);
      const journey=S.travel(road.from,road.to);
      assert(journey,`missing travel ${road.from}-${road.to}`);
      assert.equal(journey.distanceKm,road.distanceKm);
      assert.equal(journey.terrainId,road.terrain);
      assert.equal(journey.terrain,type.label);
      assert.equal(journey.speedFactor,type.speed);
      assert.equal(journey.terrainTags.join(),road.terrain);
      close(journey.baseSeconds,road.distanceKm/(6*type.speed),1e-9,`${road.from}-${road.to} seconds `);
      assert.equal(S.travel(road.to,road.from),journey);
    }
    assert.deepEqual(counts,{plain:5,hills:19,mountain:16,gorge:11});
    close(S.routePlan('wuwei','tianshui').seconds,129.41);
    close(S.marchTime('yinping','fushui'),275);
    assert.equal(S.travel('hanzhong','changan'),null);
    assert.equal(S.marchTime('hanzhong','changan'),null);
    assert.equal(S.routePlan('no-such-site','changan'),null);
    close(S.marchTime('hanzhong','baozhong'),7.56);
    close(S.marchTime('chian','wuzhangyuan')+S.marchTime('wuzhangyuan','mei'),56.67);
    close(S.marchTime('anding','jieting'),41.78);
    close(S.routePlan('wuwei','anding').seconds,120.39);
    close(S.marchTime('luoyang','hangu'),36.27);
    close(S.marchTime('chengdu','shu-rear'),20);
  });

  test('route preview chooses the fastest normal march and reports totals',()=>{
    const plan=S.routePlan('hanzhong','changan');
    assert.deepEqual(plan.path,['hanzhong','baozhong','chian','wuzhangyuan','mei','changan']);
    assert.equal(plan.distanceKm,381);
    close(plan.seconds,112.04);
    assert.equal(plan.legs.length,5);
    assert.deepEqual(plan.legs.map(leg=>leg.to),plan.path.slice(1));
    close(plan.legs.reduce((sum,leg)=>sum+leg.seconds,0),plan.seconds,1e-9);
    assert(S.marchTime('hanzhong','ziwugu')+S.marchTime('ziwugu','changan')>plan.seconds);
    const anding=S.routePlan('anding','changan');
    assert.deepEqual(anding.path,['anding','yinpan','qi','huaili','changan']);
    assert.equal(anding.distanceKm,238);
    close(anding.seconds,45.43);
    close(S.routePlan('tianshui','changan').seconds,95.25);
    close(S.routePlan('wuwei','changan').seconds,165.82);
    assert.deepEqual(S.route('wuwei','tianshui'),['wuwei','jincheng','xiangwu','tianshui']);
    close(S.routePlan('wuwei','tianshui').seconds,129.41);
    assert.deepEqual(S.route('yinping','chengdu'),['yinping','fushui','mianzhu','chengdu']);
    assert.equal(S.routePlan('yinping','chengdu').distanceKm,565);
    close(S.routePlan('yinping','chengdu').seconds,318.23);
    close(S.routePlan('luoyang','changan').seconds,80.98);
    close(S.routePlan('chengdu','hanzhong').seconds,198.61);
    const same=S.routePlan('hanzhong','hanzhong');
    assert.deepEqual(same.path,['hanzhong']);assert.equal(same.distanceKm,0);assert.equal(same.seconds,0);
    assert.equal(same.legs.length,0);
  });

  test('Yinping hazards are bidirectional, local and compose with extra modifiers',()=>{
    for(const [from,to] of [['yinping','fushui'],['fushui','yinping']]){
      const profile=S.marchProfile(from,to);
      close(profile.baseSeconds,100);
      close(profile.speedFactor,.2,1e-9);
      close(profile.seconds,275);
      assert.deepEqual(profile.modifiers.map(item=>item.id),['yinping-extra-slow']);
      assert.equal(profile.modifiers[0].label,'阴平绝险');
      close(S.marchTime(from,to,{modifiers:[()=>({timeMultiplier:1.5})]}),412.5);
    }
    close(S.marchProfile('wudu','yinping').speedFactor,.15,1e-9);
    assert.equal(S.marchProfile('fushui','mianzhu').modifiers.length,0);
    assert.equal(S.travel('yinping','fushui').speedFactor,.55);
    assert.deepEqual(S.route('yinping','fushui'),['yinping','fushui']);
  });

  test('regional hazards cover only the configured roads in both directions',()=>{
    const expected=new Map([
      ['hanzhong|ziwugu',.15],['changan|ziwugu',.15],['fushui|yinping',.2],
      ['wudu|yinping',.15],['wudu|yangping',.65],['baozhong|chian',.45],['baozhong|hanzhong',.75],
      ['hanzhong|shangyong',.3],['chian|wuzhangyuan',.45],['mei|wuzhangyuan',.45],['chencang|yangping',.4],['baishui|yangping',.65],
      ['baishui|jiameng',.4],['jiameng|jiange',.4]
    ]);
    for(const road of S.roads){
      const key=[road.from,road.to].sort().join('|'),speed=expected.get(key);
      for(const [a,b] of [[road.from,road.to],[road.to,road.from]]){
        const profile=S.marchProfile(a,b);
        close(profile.speedFactor,speed??S.terrainTypes[road.terrain].speed,1e-9,key);
        assert.equal(profile.modifiers.length,speed===undefined?0:1,key);
        close(profile.seconds,road.distanceKm/(6*profile.speedFactor),1e-9);
      }
    }
  });

  test('AI offensive route restrictions cover only the five configured roads in both directions',()=>{
    const expected=[['hanzhong','ziwugu'],['ziwugu','changan'],['hanzhong','shangyong'],['wudu','yinping'],['yinping','fushui']];
    assert.deepEqual(S.aiAttackBlockedRoads,expected);
    for(const [from,to] of expected){
      assert(S.roadBetween(from,to),`${from}-${to} remains a real road`);
      assert.equal(S.aiAttackRoadBlocked(from,to),true,`${from}-${to} blocks AI attack intent`);
      assert.equal(S.aiAttackRoadBlocked(to,from),true,`${to}-${from} blocks AI attack intent`);
    }
    for(const [from,to] of [['hanzhong','baozhong'],['wudu','yangping'],['fushui','mianzhu']])assert.equal(S.aiAttackRoadBlocked(from,to),false,`${from}-${to} remains eligible for AI attacks`);
  });

  test('ziwu road and combat rules match the scenario modifiers',()=>{
    const hanzhongZiwugu=S.marchProfile('hanzhong','ziwugu');
    close(hanzhongZiwugu.baseSeconds,60.91);
    close(hanzhongZiwugu.speedFactor,0.15,1e-9);
    close(hanzhongZiwugu.seconds,223.33);
    assert.equal(hanzhongZiwugu.modifiers[0].id,'ziwugu-extra-slow');
    assert.equal(hanzhongZiwugu.modifiers[0].label,'子午道险阻');
    assert.equal(hanzhongZiwugu.modifiers[0].speedDelta,-0.4);
    close(S.marchTime('ziwugu','changan'),142.22);
    close(S.marchTime('changan','ziwugu'),142.22);
    close(S.marchTime('hanzhong','ziwugu'),223.33);
    const plan=S.routePlan('hanzhong','changan');
    assert.equal(plan.distanceKm,381);
    close(plan.seconds,112.04);
    const direct=S.routePlan('hanzhong','ziwugu');
    assert.deepEqual(direct.path,['hanzhong','ziwugu']);
    assert.equal(direct.distanceKm,201);
    close(direct.seconds,223.33,.02);
    assert.equal(S.combatDamageFactor('field','attacker'),0.9);
    assert.equal(S.combatDamageFactor('field','defender'),0.9);
    assert.equal(S.combatDamageFactor('siege','attacker'),0.9);
    assert.equal(S.combatDamageFactor('siege','defender'),1);
    assert.throws(()=>S.combatDamageFactor('siege','bystander'),TypeError);
    assert.throws(()=>S.combatDamageFactor('naval','attacker'),TypeError);
    assert.equal(S.combatRules.siegeDefenseDamageFactor,1);
    assert(S.combatRules.note.includes('守城方造成伤害'));
  });

  test('Road damage penalties affect field sides and siege attackers but never defenders',()=>{
    for(const road of S.roads){
      const key=[road.from,road.to].sort().join('|');
      const factor=key==='hanzhong|shangyong'?.8:key==='fushui|yinping'?.75:key==='wudu|yinping'?.6:key==='chencang|yangping'?.9:key==='hanzhong|ziwugu'?.8:key==='changan|ziwugu'?.8:1;
      for(const [from,to] of [[road.from,road.to],[road.to,road.from]]){
        for(const role of ['attacker','defender'])close(S.combatDamageFactor('field',role,{from,to}),.9*factor,1e-9);
        close(S.combatDamageFactor('siege','attacker',{from,to}),.9*factor*takenFactor(to),1e-9);
        assert.equal(S.combatDamageFactor('siege','defender',{from,to}),1);
      }
    }
    for(const road of [null,[],{}, {from:'yinping',to:'changan'}])assert.throws(()=>S.combatDamageFactor('field','attacker',road),TypeError);
    assert.equal(S.combatDamageFactor('field','attacker'),.9);
  });

  test('optional march modifiers compose and can change the chosen road',()=>{
    const slowPlan=S.routePlan('hanzhong','changan',{modifiers:[()=>({id:'rain',label:'连日大雨',timeMultiplier:1.5})]});
    assert.deepEqual(slowPlan.path,['hanzhong','baozhong','chian','wuzhangyuan','mei','changan']);
    close(slowPlan.seconds,112.04*1.5,.02);
    assert.equal(slowPlan.legs[0].modifiers.at(-1).id,'rain');
    assert.equal(slowPlan.legs[0].modifiers.at(-1).label,'连日大雨');
    const byNumber=S.marchProfile('hanzhong','baozhong',{modifiers:[()=>2]});
    close(byNumber.baseSeconds,6.67);
    close(byNumber.seconds,3.54);
    close(byNumber.speedFactor,1.6,1e-9);
    close(S.marchProfile('hanzhong','baozhong',{modifiers:[()=>({speedFactor:2})]}).seconds,3.54);
    const byDelta=S.marchProfile('hanzhong','baozhong',{modifiers:[()=>({speedDelta:0.15})]});
    close(byDelta.speedFactor,.9,1e-9);
    close(byDelta.seconds,6.30);
    close(S.marchProfile('hanzhong','baozhong',{modifiers:[()=>({addSeconds:10})]}).seconds,17.56);
    close(S.marchProfile('hanzhong','baozhong',{modifiers:[()=>({timeMultiplier:1.5}),()=>({addSeconds:10})]}).seconds,21.33);
    let seen;
    S.marchTime('hanzhong','baozhong',{modifiers:[({context})=>{seen=context;return null;}],context:{rain:true}});
    assert.deepEqual(seen,{rain:true});
    const avoidJieting=({from,to})=>['jieting','yumi'].includes(from)||['jieting','yumi'].includes(to)?{timeMultiplier:3}:null;
    assert.deepEqual(S.route('tianshui','changan',{modifiers:[avoidJieting]}),['tianshui','qishan','shiying','wudu','yangping','chencang','mei','changan']);
  });

  test('invalid march modifiers fail loudly',()=>{
    assert.throws(()=>S.marchTime('hanzhong','baozhong',{modifiers:'rain'}),TypeError);
    assert.throws(()=>S.marchTime('hanzhong','baozhong',{modifiers:[42]}),TypeError);
    assert.throws(()=>S.marchTime('hanzhong','baozhong',{modifiers:[()=> 'fast']}),TypeError);
    assert.throws(()=>S.marchTime('hanzhong','baozhong',{modifiers:[()=>({})]}),TypeError);
    assert.throws(()=>S.marchTime('hanzhong','baozhong',{modifiers:[()=>({speedFactor:0})]}),TypeError);
    assert.throws(()=>S.marchTime('hanzhong','baozhong',{modifiers:[()=>({timeMultiplier:-1})]}),TypeError);
    assert.throws(()=>S.marchTime('hanzhong','baozhong',{modifiers:[()=>({addSeconds:NaN})]}),TypeError);
    assert.throws(()=>S.marchTime('hanzhong','baozhong',{modifiers:[()=>({speedDelta:-1})]}),RangeError);
    assert.throws(()=>S.route('hanzhong','changan',{modifiers:'rain'}),TypeError);
  });

  test('medium and large city rules reuse the national capacity standards',()=>{
    const standards={medium:{autoRecruitLimit:1200,garrisonCapacity:1800,granaryCapacity:6000,vaultCapacity:6000,maxDurability:80,defense:.22},large:{autoRecruitLimit:1400,garrisonCapacity:2100,granaryCapacity:7000,vaultCapacity:7000,maxDurability:100,defense:.3}};
    const cities=S.sites.filter(site=>site.kind==='city');
    assert.equal(cities.length,9);
    for(const site of cities){
      const rules=S.siteRules(site),expected=standards[site.size];
      assert.equal(rules.profileId,`city-${site.size}`);
      assert.equal(rules.profileLabel,site.size==='large'?'大城':'中城');
      for(const key of Object.keys(expected))assert.equal(rules[key],designValue(site.id,key,expected[key]),`${site.name} ${key}`);
      if(!overrideAt(site.id,'garrisonCapacity')&&!bonusAt(site.id,'garrisonCapacity'))assert.equal(rules.garrisonCapacity,rules.autoRecruitLimit*1.5,`${site.name} garrison ratio`);
      if(!bonusAt(site.id,'granaryCapacity'))assert.equal(rules.granaryCapacity,rules.autoRecruitLimit*5,`${site.name} granary ratio`);
      if(!bonusAt(site.id,'vaultCapacity'))assert.equal(rules.vaultCapacity,rules.autoRecruitLimit*5,`${site.name} vault ratio`);
      assert.equal(rules.hasFortification,true);assert.equal(rules.hasPublicSupport,true);assert.equal(rules.canAppointGovernor,true);
      assert.equal(rules.productionRatio,1);assert.equal(rules.siteId,site.id);assert.equal(rules.kind,'city');
    }
    assert.equal(S.sites.some(site=>site.size==='small'),false,'this map has no small city');
    assert.equal(S.siteRules('chengdu').profileId,'city-large');
  });

  test('passes keep fortification but no auto recruitment, support or governor',()=>{
    const passes=S.sites.filter(site=>site.kind==='pass');
    assert.equal(passes.length,9);
    for(const site of passes){
      const rules=S.siteRules(site.id);
      assert.equal(rules.profileId,'pass',site.name);
      assert.equal(rules.autoRecruitLimit,0);
      assert.equal(rules.granaryCapacity,12000);assert.equal(rules.vaultCapacity,3000);
      assert.equal(rules.maxDurability,historyValue(site.id,'maxDurability',80));assert.equal(rules.defense,historyValue(site.id,'defense',.3));
      assert.equal(rules.recruitmentBase,0);assert.equal(rules.grainBase,0);assert.equal(rules.moneyBase,0);
      assert.equal(rules.hasFortification,true,`${site.name} keeps fortification`);
      assert.equal(rules.hasPublicSupport,false);assert.equal(rules.canAppointGovernor,false);
    }
  });

  test('Shu holds the Qinling line with a wider garrison cap than the pass standard',()=>{
    const base=S.profiles.pass.garrisonCapacity,keyPasses=['yangping','jiange'],frontPasses=['baishui','jiameng','fushui','mianzhu'];
    assert.equal(base,1200);
    for(const id of keyPasses)assert.equal(S.siteRules(id).garrisonCapacity,base+300,`${id} is a north-expedition lock`);
    for(const id of frontPasses)assert.equal(S.siteRules(id).garrisonCapacity,base+200,`${id} guards the Shu roads`);
    for(const site of S.sites.filter(candidate=>candidate.kind==='pass'&&candidate.faction!=='shu'))
      assert.equal(S.siteRules(site).garrisonCapacity,base,`${site.name} keeps the pass standard`);
    // 覆盖只登记驻军上限，粮仓与金库仍走关口档。
    for(const id of [...keyPasses,...frontPasses]){
      assert.equal(Object.keys(S.siteOverrides[id]).length,1,`${id} patches one field`);
      assert.equal(S.siteRules(id).granaryCapacity,S.profiles.pass.granaryCapacity,`${id} granary`);
      assert.equal(S.siteRules(id).vaultCapacity,S.profiles.pass.vaultCapacity,`${id} vault`);
    }
    assert.equal(S.siteRules('hanzhong').garrisonCapacity,S.profiles['city-medium'].garrisonCapacity+300,'hanzhong stores the expedition army');
    assert.equal(S.siteRules('hanzhong').granaryCapacity,9000,'hanzhong keeps its historical granary');
    assert.equal(S.siteRules('hanzhong').vaultCapacity,7500,'hanzhong keeps its historical vault');
    // 名单与地图归属必须一致：蜀属关口全覆盖，汉中另计，两处险道小据点各自压档。
    const hazardPlaces=['ziwugu','yinping'];
    assert.deepEqual(Object.keys(S.siteOverrides).sort(),[...frontPasses,'hanzhong',...keyPasses,...hazardPlaces].sort());
    for(const site of S.sites)assert.equal(Object.hasOwn(S.siteOverrides,site.id),(site.faction==='shu'&&(site.kind==='pass'||site.id==='hanzhong'))||hazardPlaces.includes(site.id),`${site.name} override membership`);
  });

  test('place defaults stay strictly below the small-city standard',()=>{
    const small=S.profiles['city-small'],place=S.profiles.place,facts=['autoRecruitLimit','garrisonCapacity','granaryCapacity','vaultCapacity','maxDurability','defense','recruitmentBase','grainBase','moneyBase'];
    for(const key of facts)assert(place[key]<small[key],`${key} place ${place[key]} is not below small ${small[key]}`);
    const defaults=S.siteRules('qishan');
    assert.equal(defaults.profileId,'place');assert.equal(defaults.profileLabel,'小据点');
    assert.equal(defaults.hasFortification,true);assert.equal(defaults.hasPublicSupport,true);assert.equal(defaults.canAppointGovernor,true);
    for(const site of S.sites.filter(candidate=>candidate.kind==='place'))assert.equal(Object.hasOwn(S.siteOverrides,site.id),['ziwugu','yinping'].includes(site.id),`${site.name} ships no built-in capacity preset`);
    for(const site of S.sites.filter(candidate=>candidate.kind==='place'&&!['ziwugu','yinping'].includes(candidate.id)))
      for(const key of facts)assert.equal(S.siteRules(site)[key],designValue(site.id,key,place[key]),`${site.name} ${key}`);
    // 子午谷与阴平：三项容量按固定差额压档，三项产量另按绝对值定档，其余字段仍沿用小据点档。
    for(const id of ['ziwugu','yinping']){
      const rules=S.siteRules(id);
      assert.equal(rules.garrisonCapacity,place.garrisonCapacity-400,`${id} garrison cap`);
      assert.equal(rules.granaryCapacity,place.granaryCapacity-1000,`${id} granary cap`);
      assert.equal(rules.vaultCapacity,place.vaultCapacity-2000,`${id} vault cap`);
      assert.equal(rules.recruitmentBase,.2,`${id} recruitment base`);
      assert.equal(rules.grainBase,.8,`${id} grain base`);
      assert.equal(rules.moneyBase,.1,`${id} money base`);
      for(const key of ['autoRecruitLimit','maxDurability','defense'])assert.equal(rules[key],place[key],`${id} ${key} keeps the place default`);
      assert.equal(rules.profileId,'place',`${id} still reports the place profile`);
      const stock=S.initialResources[id];
      assert(stock.troops<rules.garrisonCapacity&&stock.grain<rules.granaryCapacity&&stock.money<rules.vaultCapacity,`${id} opening stock stays under the reduced caps`);
    }
  });

  test('site overrides patch only the listed fields',()=>{
    const place=S.profiles.place,chencang=S.siteRules('chencang');
    assert.deepEqual(S.siteOverrides,{yangping:{garrisonCapacity:1500},jiange:{garrisonCapacity:1500},baishui:{garrisonCapacity:1400},jiameng:{garrisonCapacity:1400},fushui:{garrisonCapacity:1400},mianzhu:{garrisonCapacity:1400},hanzhong:{garrisonCapacity:2100},ziwugu:{garrisonCapacity:800,granaryCapacity:2900,vaultCapacity:1600,recruitmentBase:.2,grainBase:.8,moneyBase:.1},yinping:{garrisonCapacity:800,granaryCapacity:2900,vaultCapacity:1600,recruitmentBase:.2,grainBase:.8,moneyBase:.1}},'the registry ships the Shu garrison line plus the two hazard valleys');
    assert.equal(chencang.profileId,'place');assert.equal(chencang.profileLabel,'小据点');
    for(const key of ['autoRecruitLimit','garrisonCapacity','granaryCapacity','vaultCapacity','maxDurability','defense','recruitmentBase','grainBase','moneyBase','hasFortification','hasPublicSupport','canAppointGovernor'])
      assert.equal(chencang[key],designValue('chencang',key,place[key]),`chencang ${key} must use the place default`);
    const patched=S.siteRules('qishan',{garrisonCapacity:1234,moneyBase:.75,hasPublicSupport:false});
    assert.equal(patched.garrisonCapacity,1234);assert.equal(patched.moneyBase,.75);assert.equal(patched.hasPublicSupport,false);
    assert.equal(patched.autoRecruitLimit,place.autoRecruitLimit);assert.equal(patched.granaryCapacity,place.granaryCapacity);
    assert.equal(patched.vaultCapacity,place.vaultCapacity);assert.equal(patched.maxDurability,60);
    assert.equal(S.siteRules('qishan').garrisonCapacity,place.garrisonCapacity,'a temporary override must not leak back');
    assert.equal(S.siteRules('qishan').moneyBase,.3);
    assert.equal(S.siteRules('qishan').hasPublicSupport,true);
    assert.equal(S.siteRules('zitong').garrisonCapacity,S.profiles['city-medium'].garrisonCapacity,'other sites stay untouched');
    close(S.siteRules('wei-rear').grainBase,S.profiles.rear.grainBase*S.rearProductionRatio,1e-9,'wei rear grain');
    for(const patch of [{troops:1},{grain:5},{garrisonCapacity:-1},{garrisonCapacity:'x'},{hasPublicSupport:'yes'},{maxDurability:NaN},'rain',[]])
      assert.throws(()=>S.siteRules('qishan',patch),TypeError,String(patch));
  });

  test('rear nodes drop fortification, support and governor; Wei output is 2.5x the Shu base',()=>{
    const large=S.profiles['city-large'],rear=S.profiles.rear;
    const shu=S.siteRules('shu-rear'),wei=S.siteRules('wei-rear');
    assert.equal(S.rearProductionRatio,2.5);
    for(const rules of [shu,wei]){
      assert.equal(rules.profileId,'rear');assert.equal(rules.profileLabel,'后方城市');
      assert.equal(rules.hasFortification,false);assert.equal(rules.hasPublicSupport,false);assert.equal(rules.canAppointGovernor,false);
      assert.equal(rules.maxDurability,null,'absent fortification is null, not 0');assert.equal(rules.defense,null);
      assert(rules.garrisonCapacity>large.garrisonCapacity);assert(rules.granaryCapacity>large.granaryCapacity);assert(rules.vaultCapacity>large.vaultCapacity);
    }
    for(const key of ['autoRecruitLimit','garrisonCapacity','granaryCapacity','vaultCapacity'])assert.equal(shu[key],wei[key],key);
    for(const key of ['recruitmentBase','grainBase','moneyBase']){
      assert.equal(shu[key],rear[key],`shu rear ${key}`);
      assert.equal(wei[key],Number((rear[key]*2.5).toFixed(2)),`wei rear ${key}`);
      close(wei[key]/shu[key],2.5,1e-9,`${key} ratio`);
    }
    assert.equal(shu.productionRatio,1);assert.equal(wei.productionRatio,2.5);
    for(const site of S.sites.filter(candidate=>candidate.kind!=='rear'))assert.equal(S.siteRules(site).productionRatio,1,site.name);
  });

  test('the rule interface is immutable and unknown ids resolve to null',()=>{
    assert.equal(Object.isFrozen(S.profiles),true);
    for(const [id,profile] of Object.entries(S.profiles)){assert.equal(Object.isFrozen(profile),true,id);assert.equal(profile.id,id);}
    assert.equal(Object.isFrozen(S.siteOverrides),true);
    assert.deepEqual(Object.keys(S.siteOverrides),['yangping','jiange','baishui','jiameng','fushui','mianzhu','hanzhong','ziwugu','yinping'],'the override registry is the Shu garrison line plus the two hazard valleys');
    for(const entry of Object.values(S.siteOverrides))assert.equal(Object.isFrozen(entry),true,'presets are frozen per site');
    assert.throws(()=>{'use strict';S.siteOverrides.chencang=Object.freeze({garrisonCapacity:1500});},TypeError,'presets are registered in source, not at runtime');
    const rules=S.siteRules('hanzhong');
    assert.equal(Object.isFrozen(rules),true);
    rules.garrisonCapacity=1;assert.equal(rules.garrisonCapacity,2100,'returned rules cannot be rewritten');
    assert.throws(()=>{'use strict';rules.hasPublicSupport=false;},TypeError);
    assert.throws(()=>{'use strict';S.profiles.place.garrisonCapacity=1;},TypeError);
    assert.equal(S.profiles.place.garrisonCapacity,1200);
    assert.equal(S.siteRules('no-such-site'),null);assert.equal(S.siteRules(''),null);
    assert.equal(S.siteRules(null),null);assert.equal(S.siteRules(undefined),null);
    assert.equal(S.siteRules(42),null);assert.equal(S.siteRules({}),null);
    assert.equal(S.siteRules({id:'luoyang'}),null,'a kind is required to resolve a profile');
    assert.equal(S.siteRules(S.byId.jiange).profileId,'pass');
  });

  test('detail panel renders the static rule card for every node kind',()=>{
    const {get}=createHarness();
    get('open-jiufa').onclick();
    const locate=id=>get('jiufa-screen').events.click({target:{closest:selector=>selector==='[data-jiufa-locate]'?{dataset:{jiufaLocate:id}}:null}});
    const detail=id=>{locate(id);return get('jiufa-detail').innerHTML;};
    for(const id of ['hanzhong','yangping','qishan','wei-rear','shu-rear']){
      const html=detail(id),rules=S.siteRules(id),stock=S.initialResources[id];
      assert(html.includes('scenario-city-metrics'),`${id} reuses the metric card structure`);
      assert(html.includes('jiufa-site-metrics'),`${id} metric card`);
      for(const label of ['驻军上限','粮仓上限','金库上限','自动征兵上限','基础征兵','基础产粮','基础税收'])assert(html.includes(label),`${id} ${label}`);
      for(const value of [rules.garrisonCapacity,rules.granaryCapacity,rules.vaultCapacity,rules.autoRecruitLimit,rules.recruitmentBase,rules.grainBase,rules.moneyBase])
        assert(html.includes(`<strong>${value}</strong>`),`${id} shows ${value}`);
      assert(html.includes('初始钱粮兵（开局值）'),`${id} labels the initial stock card`);
      for(const label of ['初始兵力','初始粮草','初始金钱'])assert(html.includes(label),`${id} ${label}`);
      for(const [field,cap] of [['troops',rules.garrisonCapacity],['grain',rules.granaryCapacity],['money',rules.vaultCapacity]]){
        assert(html.includes(`<strong>${stock[field]}</strong>`),`${id} shows ${field} stock`);
        assert(html.includes(`上限 ${cap}`),`${id} shows the ${field} cap beside the stock`);
      }
      assert(!html.includes('<i style='),`${id} shows no fake progress bar`);
      assert(!html.includes('/ 100'),`${id} shows no fake current stock`);
      assert(html.includes('相邻据点与道路'),`${id} keeps ownership, notes and adjacency`);
    }
    const hanzhong=detail('hanzhong');
    assert(hanzhong.includes('中城')&&hanzhong.includes('减伤22%')&&hanzhong.includes('可任命')&&hanzhong.includes('可变动'));
    assert(!hanzhong.includes('无城防')&&!hanzhong.includes('无民心'));
    const yangping=detail('yangping');
    assert(yangping.includes('关口')&&yangping.includes('减伤35%')&&yangping.includes('无民心')&&yangping.includes('不可任命内政官'));
    const qishan=detail('qishan');
    assert(qishan.includes('小据点')&&qishan.includes('减伤15%')&&qishan.includes('可任命'));
    const chencang=S.siteRules('chencang');
    for(const value of [chencang.garrisonCapacity,chencang.granaryCapacity])
      assert(detail('chencang').includes(`<strong>${value}</strong>`),`chencang card shows ${value}`);
    const wei=detail('wei-rear');
    assert(wei.includes('无城防')&&wei.includes('无民心')&&wei.includes('不可任命内政官'));
    assert(wei.includes('产量 ×2.5')&&wei.includes('后方城市'));
    const shu=detail('shu-rear');
    assert(!shu.includes('产量 ×'),'the Shu rear keeps the base numbers');
    assert(shu.includes('无城防')&&shu.includes('<strong>3200</strong>')&&shu.includes('<strong>16000</strong>')&&shu.includes('<strong>12000</strong>'));
  });

  test('map page is loaded after the data and art modules and exposes all controls',()=>{
    const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
    const at=needle=>html.indexOf(needle);
    assert(at('src/scenario-jiufa.js')>0&&at('src/jiufa-map-art.js')>at('src/scenario-jiufa.js'));
    assert(at('src/scenario-war.js')>at('src/jiufa-map-art.js'),'the war adapter loads after the map data and art');
    assert(at('src/scenario-map-layout.js')>at('src/scenario-war.js'));
    assert(at('src/scenario-play.js')>at('src/scenario-map-layout.js'));
    assert(at('src/scenario-jiufa-preview.js')>at('src/scenario-play.js'));
    assert(at('src/scenario-jiufa-map.js')>at('src/scenario-jiufa-preview.js'));
    for(const id of ['play-jiufa','open-jiufa','scenario-jiufa-dialog','scenario-jiufa-start','scenario-jiufa-observe','scenario-jiufa-recover','scenario-jiufa-entry-error','jiufa-screen','jiufa-svg','close-jiufa','jiufa-zoom-in','jiufa-zoom-out','jiufa-zoom-reset','jiufa-roads','jiufa-terrain','jiufa-places','jiufa-rear','jiufa-factions','jiufa-search','jiufa-detail','jiufa-list','jiufa-legend','jiufa-roster-open','jiufa-roster-dialog','jiufa-roster-close','jiufa-roster-summary','jiufa-roster-body'])assert(html.includes(`id="${id}"`),`missing #${id}`);
    assert(html.includes('九伐中原')&&html.includes('北伐走廊 · 魏蜀双方 · 42处据点 · 架空魏蜀名册'));
    assert(html.includes('独立存档 · 可生产、招募、出兵、攻城与外交'));
    assert(html.includes('249年1月后去世的9人仍保留在册'),'the roster footer states the relaxed cutoff');
    assert(!html.includes('按卒年筛至253年1月'),'the strict cutoff wording is gone');
    assert(!html.includes('初始库存待配置'));assert(!html.includes('武将与初始库存待配置'));assert(!html.includes('武将、资源与收入待配置'));
  });

  test('map UI opens, renders ownership, searches, filters and previews a route',()=>{
    const {get,bodyClasses}=createHarness();
    get('open-jiufa').onclick();
    assert.equal(get('jiufa-screen').hidden,false);assert(bodyClasses.has('at-jiufa'));
    const svg=get('jiufa-svg').innerHTML;
    assert.equal((svg.match(/data-jiufa-site="/g)||[]).length,42);
    for(const name of ['成都','长安','汉中','阳平关','子午谷','街亭','阴盘','漆','槐里','后方城市'])assert(svg.includes(name),`map missing ${name}`);
    assert(svg.includes('#536c91')&&svg.includes('#427568'));
    assert(svg.includes('陈仓道')&&svg.includes('子午道')&&svg.includes('褒斜道'));
    assert(get('jiufa-legend').innerHTML.includes('6城 · 3关 · 15地名 · 1后方'));
    assert(get('jiufa-legend').innerHTML.includes('3城 · 6关 · 7地名 · 1后方'));
    const legendTotals=faction=>S.factionSites[faction].siteIds.reduce((sum,id)=>{const stock=S.initialResources[id];return {troops:sum.troops+stock.troops,grain:sum.grain+stock.grain,money:sum.money+stock.money};},{troops:0,grain:0,money:0});
    const legendText=faction=>{const t=legendTotals(faction);return `初始 兵 ${t.troops} · 粮 ${t.grain} · 钱 ${t.money}`;};
    for(const faction of ['wei','shu'])assert(get('jiufa-legend').innerHTML.includes(legendText(faction)),`${faction} legend shows the summed opening stock`);
    assert(get('jiufa-legend').innerHTML.includes('初始钱粮兵为本剧本开局值'));
    assert(get('jiufa-legend').innerHTML.includes('子午道险阻'));
    assert(get('jiufa-legend').innerHTML.includes('阴平绝险'));
    assert(get('jiufa-legend').innerHTML.includes('阴平缘崖'));
    assert(get('jiufa-legend').innerHTML.includes('最终伤害额外减少25%'));
    assert(get('jiufa-legend').innerHTML.includes('阴平北道狭险'));
    assert(get('jiufa-legend').innerHTML.includes('守城方造成伤害不变'));
    const initialDetail=get('jiufa-detail').innerHTML;
    assert(initialDetail.includes('汉中'));
    assert(initialDetail.includes('初始钱粮兵（开局值）'));
    for(const value of ['1300','6000','2600'])assert(initialDetail.includes(`<strong>${value}</strong>`),`default detail shows ${value}`);
    assert.equal((get('jiufa-list').innerHTML.match(/data-jiufa-locate="/g)||[]).length,42);
    assert.equal(get('jiufa-count').textContent,'42 / 42');

    get('jiufa-search').value='街亭';get('jiufa-search').oninput();
    assert(get('jiufa-list').innerHTML.includes('街亭'));assert.equal(get('jiufa-count').textContent,'1 / 42');
    get('jiufa-search').value='ＨＡＮＺＨＯＮＧ';get('jiufa-search').oninput();assert.equal(get('jiufa-count').textContent,'1 / 42');assert(get('jiufa-list').innerHTML.includes('汉中'));
    get('jiufa-search').value='魏';get('jiufa-search').oninput();assert.equal(get('jiufa-count').textContent,'25 / 42','可按开局势力查找');
    get('jiufa-search').value='';get('jiufa-search').oninput();

    get('jiufa-factions').onclick({target:{closest:()=>({dataset:{jiufaFaction:'wei'}})}});
    assert.equal(get('jiufa-count').textContent,'25 / 42');
    assert((get('jiufa-svg').innerHTML.match(/is-dim/g)||[]).length>=15);

    get('jiufa-places').checked=false;get('jiufa-places').onchange();
    assert(get('jiufa-svg').classList.contains('hide-places'));
    get('jiufa-places').checked=true;get('jiufa-places').onchange();

    const locate=id=>get('jiufa-screen').events.click({target:{closest:selector=>selector==='[data-jiufa-locate]'?{dataset:{jiufaLocate:id}}:null}});
    locate('hanzhong');
    const hanzhongDetail=get('jiufa-detail').innerHTML;
    assert(hanzhongDetail.includes('汉中'));
    assert(hanzhongDetail.includes('52 公里 · 12 秒'));
    assert(hanzhongDetail.includes('201 公里 · 224 秒'));
    get('jiufa-set-origin').onclick();
    locate('changan');
    const routed=get('jiufa-detail').innerHTML;
    assert(routed.includes('总里程 381 公里 · 正常行军 113 秒'));
    assert(routed.includes('154 公里 · 31 秒'));
    const routeNote=routed.slice(routed.indexOf('atlas-route-note'));
    assert(routeNote.includes('褒中')&&routeNote.includes('赤岸'));
    assert(!routeNote.includes('子午谷'));
    assert(get('jiufa-svg').innerHTML.includes('is-origin'));
    assert(get('jiufa-svg').innerHTML.includes('route-active'));
    get('jiufa-clear-route').onclick();
    locate('changan');
    assert(!get('jiufa-detail').innerHTML.includes('atlas-route-note'));

    get('close-jiufa').onclick();
    assert.equal(get('jiufa-screen').hidden,true);assert(!bodyClasses.has('at-jiufa'));
  });

  test('roster dialog lists both factions with stations and closes with the map',()=>{
    const {get}=createHarness();
    get('open-jiufa').onclick();
    get('jiufa-roster-open').onclick();
    assert.equal(get('jiufa-roster-dialog').open,true);
    const body=get('jiufa-roster-body').innerHTML;
    assert(body.includes('id="jiufa-roster-wei"')&&body.includes('id="jiufa-roster-shu"'));
    assert.equal((body.match(/<tr/g)||[]).length,52,'two header rows plus 50 officers');
    assert.equal((body.match(/jiufa-roster-leader/g)||[]).length,2,'one leader badge per faction');
    for(const name of ['曹叡','司马师','司马懿','曹爽','邓艾','郭淮','九伐孤忠｜姜维','刘禅','夏侯霸','费祎','邓芝','孟获','马忠','陈群','辛毗','羊祜','蒋琬','王平','马岱','魏延','满宠','黄权','汉中','洛阳','成都','梓潼','上庸','长安'])assert(body.includes(name),`roster missing ${name}`);
    assert(!body.includes('曹芳'),'234年开局曹芳两岁，不入本图名册');
    assert(body.includes('<th scope="col">驻城</th>'));
    assert(body.includes('君主 曹叡')&&body.includes('君主 刘禅'));
    assert.equal((body.match(/25将/g)||[]).length,2,'魏蜀各 25 将');
    assert(body.includes('魏延')&&body.includes('黄权'),'new late officers show in the roster table');
    const summary=get('jiufa-roster-summary').textContent;
    for(const text of ['共 256 人','魏 25 将','蜀 25 将','未配置 4 人','已死亡 202 人','属吴'])assert(summary.includes(text),`summary missing ${text}`);
    assert(!summary.includes('在野'),'羊祜入册后本图没有在野武将，空组不再出现在摘要里');
    get('jiufa-roster-close').onclick();
    assert.equal(get('jiufa-roster-dialog').open,false);
    get('jiufa-roster-open').onclick();
    get('close-jiufa').onclick();
    assert.equal(get('jiufa-roster-dialog').open,false,'leaving the map also closes the roster');
    assert.equal(get('jiufa-screen').hidden,true);
  });


  test('historical batches land on the exact registered final values',()=>{
    assert.deepEqual(Object.keys(S.siteBonuses).sort(),Object.keys(historyTargets).sort(),'all registered sites have explicit final-value expectations');
    for(const [id,targets] of Object.entries(historyTargets)){
      const rules=S.siteRules(id),profile=S.profiles[rules.profileId],entry=S.siteBonuses[id];
      assert.deepEqual(Object.keys(entry.multipliers).sort(),Object.keys(targets).sort(),`${id} multiplies exactly the documented fields`);
      for(const [field,value] of Object.entries(targets))assert.equal(rules[field],productionTargets[id]?.[field]??value,`${id} ${field} final value`);
      for(const field of Object.keys(S.bonusFields))if(targets[field]===undefined)assert.equal(rules[field],productionTargets[id]?.[field]??overrideAt(id,field)??profile[field],`${id} ${field} keeps the ${rules.profileId} default`);
      assert.equal(rules.bonus.label,entry.label,`${id} exposes its historical card`);
    }
    for(const site of S.sites){
      if(historyTargets[site.id]||site.kind==='rear')continue;
      const rules=S.siteRules(site);
      assert.equal(rules.bonus,null,`${site.name} ships no historical bonus`);
      for(const field of Object.keys(S.bonusFields))assert.equal(rules[field],productionTargets[site.id]?.[field]??overrideAt(site.id,field)??S.profiles[rules.profileId][field],`${site.name} ${field} stays at the profile default`);
    }
  });

  test('historical entries carry a name, a design basis and percentage wording',()=>{
    for(const [id,entry] of Object.entries(S.siteBonuses)){
      const card=S.siteBonusCards[id];
      assert(entry.label.length>1&&entry.basis.length>6,`${id} carries display text`);
      assert(entry.basis.includes('。'),`${id} basis stays a short sentence`);
      assert.equal(card.siteId,id);assert.equal(card.label,entry.label);assert.equal(card.basis,entry.basis);
      assert.equal(card.summary,card.effects.map(effect=>effect.text).join(' · '),`${id} summary joins the effect lines`);
      for(const effect of card.effects){
        assert(S.bonusFields[effect.field],`${id} names a known field`);
        assert.equal(effect.value,(S.previousProduction(id)??S.siteRules(id))[effect.field],`${id} ${effect.field} card value equals the historical rule before the initial production override`);
        assert(Number.isInteger(effect.percent)&&effect.percent!==0,`${id} ${effect.field} percent is usable`);
      }
    }
    assert.equal(S.siteBonusCards.chencang.label,'陈仓重镇');
    assert.equal(S.siteBonusCards.chencang.summary,'粮仓上限 +100% · 城防上限 +33% · 城防减伤 +25%');
    assert.equal(S.siteBonusCards.dingjunshan.summary,'基础产粮 +40%');
    assert.equal(S.siteBonusCards.hanzhong.summary,'粮仓上限 +50% · 金库上限 +25%');
    assert.equal(S.siteBonusCards.luoyang.summary,'基础税收 +45%');
    assert.equal(S.siteBonusCards.yangping.summary,'城防上限 +19% · 城防减伤 +17%');
  });

  test('resolution order is profile, historical multiplier, override registry, temporary patch',()=>{
    assert.equal(Object.keys(S.siteOverrides).length,9,'the absolute override entry point holds the Shu garrison line plus the two hazard valleys');
    assert.equal(S.siteRules('yangping').garrisonCapacity,1500,'the override wins over the pass profile');
    assert.equal(S.siteRules('ziwugu').granaryCapacity,2900,'the hazard patch wins over the place profile');
    assert.equal(S.siteRules('ziwugu',{granaryCapacity:3400}).granaryCapacity,3400,'a temporary patch wins over the hazard registry');
    assert.equal(S.siteRules('ziwugu').granaryCapacity,2900,'the hazard patch is not written back either');
    assert.equal(S.siteRules('yangping',{garrisonCapacity:1700}).garrisonCapacity,1700,'a temporary patch still wins over the registry');
    assert.equal(S.siteRules('yangping').garrisonCapacity,1500,'the temporary patch never writes back to the registry');
    assert.equal(S.siteRules('tongguan').maxDurability,100);assert.equal(S.siteRules('tongguan').defense,.36);
    const patched=S.siteRules('tongguan',{maxDurability:120});
    assert.equal(patched.maxDurability,120,'a temporary absolute patch overrides the historical result');
    assert.equal(patched.defense,.36,'the untouched historical field keeps the multiplied value');
    assert.equal(S.siteRules('tongguan').maxDurability,100,'the patch never writes back');
    assert.equal(S.siteRules('jiange').maxDurability,100,'another historical pass is unaffected');
    assert.equal(S.siteRules('wuguan').maxDurability,80,'a pass without a historical entry keeps the pass profile');
    const hanzhong=S.siteRules('hanzhong',{granaryCapacity:500,vaultCapacity:600,autoRecruitLimit:900});
    assert.equal(hanzhong.granaryCapacity,500);assert.equal(hanzhong.vaultCapacity,600);assert.equal(hanzhong.autoRecruitLimit,900);
    assert.equal(S.siteRules('hanzhong').granaryCapacity,9000,'hanzhong restores the historical granary total');
    assert.equal(S.siteRules('hanzhong').vaultCapacity,7500,'hanzhong restores the historical vault total');
    assert.equal(S.siteRules('chengdu',{grainBase:1}).grainBase,1,'a temporary grain rate wins over the multiplier');
    assert.equal(S.siteRules('chengdu').grainBase,5,'chengdu restores its historical grain rate');
    assert.equal(S.siteRules('wei-rear').grainBase,Number((S.profiles.rear.grainBase*S.rearProductionRatio).toFixed(2)),'the rear ratio still applies where no history is registered');
  });

  test('historical tables, entries and returned cards are frozen',()=>{
    assert.equal(Object.isFrozen(S.siteBonuses),true);assert.equal(Object.isFrozen(S.bonusFields),true);assert.equal(Object.isFrozen(S.siteBonusCards),true);
    for(const [id,entry] of Object.entries(S.siteBonuses)){
      assert.equal(Object.isFrozen(entry),true,`${id} entry`);
      assert.equal(Object.isFrozen(entry.multipliers),true,`${id} multipliers`);
      const card=S.siteBonusCards[id];
      assert.equal(Object.isFrozen(card),true,`${id} card`);assert.equal(Object.isFrozen(card.effects),true,`${id} effects`);
      for(const effect of card.effects)assert.equal(Object.isFrozen(effect),true,`${id} effect`);
    }
    const rules=S.siteRules('chencang');
    assert.equal(Object.isFrozen(rules.bonus),true);
    assert.throws(()=>{'use strict';S.siteBonuses.chengdu=Object.freeze({label:'x',basis:'y。',multipliers:{defense:2}});},TypeError,'the table is registered in source, not at runtime');
    assert.throws(()=>{'use strict';S.siteBonuses.dingjunshan.multipliers.grainBase=3;},TypeError);
    assert.throws(()=>{'use strict';rules.bonus.effects[0].text='x';},TypeError);
    assert.equal(S.siteRules('chencang').bonus.summary,'粮仓上限 +100% · 城防上限 +33% · 城防减伤 +25%','rendered wording cannot be rewritten');
    assert.equal(S.siteBonuses.chencang.multipliers.defense,1.25);
    assert.equal(S.profiles.place.granaryCapacity,3900,'the profile itself is never multiplied in place');
  });

  test('every multiplier names a numeric rule field and a positive finite number',()=>{
    for(const [field,meta] of Object.entries(S.bonusFields)){
      assert(Object.isFrozen(meta),`${field} meta`);
      assert(meta.label.length>1&&[('integer'),('rate')].includes(meta.round),`${field} rounds to integers or two decimals`);
      assert(S.profiles.place[field]!==undefined&&S.profiles.pass[field]!==undefined,`${field} exists on the numeric rule profiles`);
    }
    for(const [id,entry] of Object.entries(S.siteBonuses)){
      assert(S.byId[id],`${id} is a real site`);
      const fields=Object.keys(entry.multipliers);
      assert(fields.length>0,`${id} registers at least one field`);
      for(const field of fields){
        assert(S.bonusFields[field],`${id} ${field} is not an allowed historical field`);
        const multiplier=entry.multipliers[field];
        assert(Number.isFinite(multiplier)&&multiplier>0&&multiplier!==1,`${id} ${field} multiplier ${multiplier} is not a usable positive number`);
      }
    }
    for(const [id,patch] of Object.entries(S.siteOverrides))for(const field of Object.keys(patch)){
      assert(S.bonusFields[field],`${id} overrides ${field}, which is not a numeric rule field`);
      const value=patch[field];
      assert(Number.isFinite(value)&&value>0,`${id} ${field} preset is a positive finite number`);
      if(S.bonusFields[field].round==='integer')assert(Number.isInteger(value),`${id} ${field} preset is a positive integer`);
    }
  });

  test('an illegal historical configuration fails at module load',()=>{
    const source=fs.readFileSync(path.join(__dirname,'../src/scenario-jiufa.js'),'utf8');
    const load=text=>{const context={HeroAppearances:require('../src/hero-appearances.js')};vm.createContext(context);vm.runInContext(text,context);return context.ScenarioJiufa;};
    assert(load(source).siteRules('chencang').granaryCapacity===7800,'the shipped module still loads');
    const quote=String.fromCharCode(39),registered='{granaryCapacity:2,maxDurability:4/3,defense:1.25}';
    const tamper=(from,to)=>source.split(from).join(to);
    for(const [name,tampered] of [
      ['未知字段',tamper(registered,'{granaryCapacity:2,troops:3}')],
      ['非数值字段',tamper(registered,'{hasFortification:2}')],
      ['零倍率',tamper(registered,'{granaryCapacity:0}')],
      ['负倍率',tamper(registered,'{granaryCapacity:-2}')],
      ['非有限倍率',tamper(registered,'{granaryCapacity:Infinity}')],
      ['空倍率表',tamper(registered,'{}')],
      ['未知据点',tamper('jiange:siteBonus(','jiange2:siteBonus(')],
      ['无数量规则档',tamper('jiange:siteBonus(',quote+'wei-rear'+quote+':siteBonus(')]
    ]){
      assert(tampered!==source,`${name} tampering found its anchor`);
      let rejected=false;
      try{load(tampered);}catch(error){rejected=error instanceof TypeError||/历史特性/.test(error.message);}
      assert(rejected,`${name} must not load`);
    }
  });

  test('a garrison preset that no longer matches the Shu line fails at module load',()=>{
    const source=fs.readFileSync(path.join(__dirname,'../src/scenario-jiufa.js'),'utf8');
    const load=text=>{const context={HeroAppearances:require('../src/hero-appearances.js')};vm.createContext(context);vm.runInContext(text,context);return context.ScenarioJiufa;};
    const front="    baishui:Object.freeze({garrisonCapacity:profiles.pass.garrisonCapacity+shuPassBonus.front}),";
    const tamper=(from,to)=>source.split(from).join(to);
    assert(/蜀属关口|不属于蜀方/.test(source),'the preset registry is guarded at module load');
    for(const [name,tampered,reason] of [
      ['蜀属关口漏登记',tamper(front+'\n',''),/蜀属关口 baishui 缺少驻军上限覆盖/],
      ['魏属关口被登记',tamper(front,front+'\n    wuguan:Object.freeze({garrisonCapacity:profiles.pass.garrisonCapacity+shuPassBonus.front}),'),/关口 wuguan 不属于蜀方却被覆盖驻军上限/]
    ]){
      assert(tampered!==source,`${name} tampering found its anchor`);
      let message='';
      try{load(tampered);message='loaded';}catch(error){message=error.message;}
      assert(reason.test(message),`${name} must not load, got: ${message}`);
    }
  });

  test('an illegal initial stock table fails at module load',()=>{
    const source=fs.readFileSync(path.join(__dirname,'../src/scenario-jiufa.js'),'utf8');
    const load=text=>{const context={HeroAppearances:require('../src/hero-appearances.js')};vm.createContext(context);vm.runInContext(text,context);return context.ScenarioJiufa;};
    assert.equal(load(source).initialResources.luoyang.troops,900,'the shipped module still loads');
    const row="['luoyang',900,3500,3200],";
    const tamper=(from,to)=>source.split(from).join(to);
    for(const [name,tampered] of [
      ['兵力超过驻军上限',tamper(row,"['luoyang',2101,3500,3200],")],
      ['粮草超过粮仓上限',tamper(row,"['luoyang',900,7001,3200],")],
      ['金钱超过金库上限',tamper(row,"['luoyang',900,3500,7001],")],
      ['负数',tamper(row,"['luoyang',-1,3500,3200],")],
      ['非整数',tamper(row,"['luoyang',900.5,3500,3200],")],
      ['缺少据点',tamper(row,'')],
      ['未知据点',tamper(row,row+"['hulao',100,100,100],")]
    ]){
      assert(tampered!==source,`${name} tampering found its anchor`);
      let rejected=false;
      try{load(tampered);}catch(error){rejected=/初始钱粮兵|初始兵力|初始粮草|初始金钱/.test(error.message);}
      assert(rejected,`${name} must not load`);
    }
  });

  test('the detail panel shows the historical section only where a bonus is registered',()=>{
    const {get}=createHarness();
    get('open-jiufa').onclick();
    const locate=id=>get('jiufa-screen').events.click({target:{closest:selector=>selector==='[data-jiufa-locate]'?{dataset:{jiufaLocate:id}}:null}});
    const detail=id=>{locate(id);return get('jiufa-detail').innerHTML;};
    for(const id of Object.keys(S.siteBonuses)){
      const card=S.siteBonusCards[id],rules=S.siteRules(id),html=detail(id),profileValue=S.profiles[rules.profileId].granaryCapacity;
      assert(html.includes('scenario-city-effects'),`${id} reuses the effects block`);
      assert(html.includes('历史特性'),`${id} labels the historical section`);
      assert(html.includes(card.label)&&html.includes(card.summary)&&html.includes(card.basis),`${id} shows name, effects and basis`);
      for(const effect of card.effects)assert(html.includes(effect.text),`${id} shows ${effect.text}`);
      assert(html.includes(`粮仓上限</span><strong>${rules.granaryCapacity}</strong>`),`${id} metric card shows the resolved absolute value`);
      assert(html.includes('据点规则')&&html.includes('相邻据点与道路'),`${id} keeps the rule card and adjacency`);
      if(rules.granaryCapacity!==profileValue)assert(!html.includes(`粮仓上限</span><strong>${profileValue}</strong>`),`${id} granary metric is not stuck on the profile default`);
    }
    for(const id of ['zuli','wuguan','mianzhu','baishui','jiameng','zitong','wei-rear','shu-rear']){
      const html=detail(id);
      assert(!html.includes('scenario-city-effects'),`${id} shows no empty historical block`);
      assert(!html.includes('历史特性'),`${id} shows no historical label`);
    }
    assert(detail('chencang').includes('陈仓道'),'chencang keeps its road label');
    const mapSource=fs.readFileSync(path.join(__dirname,'../src/scenario-jiufa-map.js'),'utf8');
    const blockStart=mapSource.indexOf('function bonusCard'),blockEnd=mapSource.indexOf('function rulesCard'),bonusBlock=mapSource.slice(blockStart,blockEnd);
    assert(blockStart>=0&&blockStart<blockEnd,'the historical section renders through one shared helper');
    for(const id of Object.keys(S.siteBonuses))assert(!bonusBlock.includes(id),'the historical block must not branch on '+id);
    assert((mapSource.match(/rules\.bonus/g)||[]).length===1,'rules.bonus is read in exactly one place');
    assert(!/siteBonuses|siteBonusCards|bonusFields/.test(mapSource),'the map UI reads only siteRules output');
    assert(mapSource.includes('rules.bonus'),'the map UI renders whatever rules.bonus carries');
  });
  test('the pass immunity table is frozen data covering exactly the nine passes',()=>{
    const defense=S.combatRules.passDefense,passes=S.sites.filter(site=>site.kind==='pass');
    assert.equal(Object.isFrozen(defense),true);
    assert.equal(Object.isFrozen(defense.reductions),true);
    assert.equal(Object.isFrozen(defense.extraReductions),true);
    for(const entry of defense.extraReductions)assert.equal(Object.isFrozen(entry),true);
    assert.equal(defense.generalReduction,0.2);
    assert.deepEqual(defense.extraReductions,[Object.freeze({siteId:'jiange',label:'剑门天险',extra:0.1})]);
    assert.deepEqual(Object.keys(defense.reductions).sort(),passes.map(site=>site.id).sort(),'the table covers every pass and nothing else');
    for(const site of passes){
      const expected=site.id==='jiange'?0.3:0.2;
      assert.equal(defense.reductions[site.id],expected,`${site.name} reduction`);
      assert.equal(S.siteRules(site.id).siegeDamageReduction,expected,`${site.name} rule card reduction`);
    }
    for(const site of S.sites.filter(candidate=>candidate.kind!=='pass')){
      assert.equal(Object.prototype.hasOwnProperty.call(defense.reductions,site.id),false,`${site.name} is not a pass`);
      assert.equal(S.siteRules(site.id).siegeDamageReduction,null,`${site.name} exposes no permanent immunity`);
    }
    assert.equal(S.siteRules('no-such-site'),null);
    assert.throws(()=>{'use strict';defense.reductions.jiange=0;},TypeError,'the table is registered in source, not at runtime');
    assert.throws(()=>{'use strict';defense.extraReductions[0].extra=0.5;},TypeError);
    assert.equal(S.combatDamageFactor('siege','attacker',{from:'jiameng',to:'jiange'}),S.combatDamageFactor('siege','attacker',{from:'jiameng',to:'jiange'}),'repeated lookups stay stable');
    assert(S.combatRules.note.includes('守城方造成伤害'),'the note keeps dealt damage separate');
    assert(S.combatRules.note.includes('最终伤害额外降低20%'),'the note states the general reduction');
    assert(S.combatRules.note.includes('剑阁共降低30%'),'the note states Jiange total');
    assert(S.combatRules.note.includes('永久生效')&&S.combatRules.note.includes('已接入九伐战局结算'),'the note keeps scope and live-battle status');
  });

  test('siege attackers lose damage against pass garrisons following the road direction',()=>{
    for(const road of S.roads){
      const key=[road.from,road.to].sort().join('|');
      const roadFactor=key==='hanzhong|shangyong'?.8:key==='fushui|yinping'?.75:key==='wudu|yinping'?.6:key==='chencang|yangping'?.9:key==='hanzhong|ziwugu'?.8:key==='changan|ziwugu'?.8:1;
      close(S.combatDamageFactor('siege','attacker',{from:road.from,to:road.to}),0.9*roadFactor*(1-(S.siteRules(road.to).siegeDamageReduction??0)),1e-9,`${road.from}>${road.to} forward`);
      close(S.combatDamageFactor('siege','attacker',{from:road.to,to:road.from}),0.9*roadFactor*(1-(S.siteRules(road.from).siegeDamageReduction??0)),1e-9,`${road.to}>${road.from} reverse`);
      close(S.combatDamageFactor('field','attacker',{from:road.from,to:road.to}),0.9*roadFactor,1e-9,`${road.to} field damage stays on the road rule`);
      assert.equal(S.combatDamageFactor('siege','defender',{from:road.from,to:road.to}),1,`${road.to} garrison damage output is untouched`);
    }
    close(S.combatDamageFactor('siege','attacker',{from:'jiameng',to:'jiange'}),0.9*0.7,1e-9,'剑阁合计减免30%');
    close(S.combatDamageFactor('siege','attacker',{from:'zitong',to:'jiange'}),0.9*0.7,1e-9,'从南侧进攻剑阁同样按 road.to 判定');
    close(S.combatDamageFactor('siege','attacker',{from:'jiange',to:'jiameng'}),0.9*0.8,1e-9,'反向攻城改用新的 road.to');
    close(S.combatDamageFactor('siege','attacker',{from:'changan',to:'tongguan'}),0.9*0.8,1e-9,'普通关口减免20%');
    close(S.combatDamageFactor('siege','attacker',{from:'chencang',to:'yangping'}),0.9*0.9*0.8,1e-9,'陈仓谷道倍率与关口免伤相乘');
    close(S.combatDamageFactor('siege','attacker',{from:'yinping',to:'fushui'}),0.9*0.75*0.8,1e-9,'阴平道攻城相乘');
    close(S.combatDamageFactor('siege','attacker',{from:'hanzhong',to:'yangping'}),0.9*0.8,1e-9,'金牛道出关仍按目标关口减免');
    close(S.combatDamageFactor('siege','attacker',{from:'yangping',to:'hanzhong'}),0.9,1e-9,'城池目标不减免');
    close(S.combatDamageFactor('siege','attacker',{from:'mianzhu',to:'chengdu'}),0.9,1e-9,'都城目标不减免');
    close(S.combatDamageFactor('siege','attacker',{from:'luoyang',to:'wei-rear'}),0.9,1e-9,'后方目标不减免');
    close(S.combatDamageFactor('siege','attacker',{from:'shanggui',to:'jieting'}),0.9,1e-9,'小据点目标不减免');
    close(S.combatDamageFactor('siege','attacker'),0.9,1e-9,'不传 road 的老调用保持原值');
    assert.equal(S.combatDamageFactor('siege','defender'),1);
    close(S.combatDamageFactor('field','attacker',{from:'zitong',to:'mianzhu'}),0.9,1e-9,'野战不吃关口免伤');
    close(S.combatDamageFactor('field','defender',{from:'jiameng',to:'jiange'}),0.9,1e-9,'野战守方也不吃关口免伤');
    close(S.combatDamageFactor('siege','attacker',{from:'baishui',to:'jiameng'}),S.combatDamageFactor('siege','attacker',{from:'jiange',to:'jiameng'}),1e-9,'同一目标无论来自哪条道路减免相同');
  });
  test('an illegal pass immunity configuration fails at module load',()=>{
    const source=fs.readFileSync(path.join(__dirname,'../src/scenario-jiufa.js'),'utf8');
    const load=text=>{const context={HeroAppearances:require('../src/hero-appearances.js')};vm.createContext(context);vm.runInContext(text,context);return context.ScenarioJiufa;};
    assert.equal(load(source).siteRules('jiange').siegeDamageReduction,0.3,'the shipped module still loads');
    const general=`generalReduction:0.2,`;
    const extra=`Object.freeze({siteId:'jiange',label:'剑门天险',extra:0.1})`;
    const tamper=(from,to)=>source.split(from).join(to);
    for(const [name,tampered] of [
      ['通用免伤达到 1',tamper(general,`generalReduction:1,`)],
      ['通用免伤为负',tamper(general,`generalReduction:-0.1,`)],
      ['通用免伤非有限',tamper(general,`generalReduction:Infinity,`)],
      ['额外项指向非关口',tamper(extra,`Object.freeze({siteId:'chencang',label:'设计',extra:0.1})`)],
      ['额外项登记未知据点',tamper(extra,`Object.freeze({siteId:'jiange2',label:'设计',extra:0.1})`)],
      ['额外项重复登记',tamper(extra,extra+`,${extra}`)],
      ['额外项为 0',tamper(extra,`Object.freeze({siteId:'jiange',label:'设计',extra:0})`)],
      ['额外项非有限',tamper(extra,`Object.freeze({siteId:'jiange',label:'设计',extra:NaN})`)],
      ['合计免伤达到 1',tamper(extra,`Object.freeze({siteId:'jiange',label:'设计',extra:0.9})`)],
      ['额外项不是对象',tamper(extra,`0.1`)]
    ]){
      assert(tampered!==source,`${name} tampering found its anchor`);
      let rejected=false;
      try{load(tampered);}catch(error){rejected=/关口/.test(error.message);}
      assert(rejected,`${name} must not load`);
    }
  });
  test('the rule card and legend show the permanent pass immunity without id checks',()=>{
    const {get}=createHarness();
    get('open-jiufa').onclick();
    const locate=id=>get('jiufa-screen').events.click({target:{closest:selector=>selector==='[data-jiufa-locate]'?{dataset:{jiufaLocate:id}}:null}});
    const detail=id=>{locate(id);return get('jiufa-detail').innerHTML;};
    for(const site of S.sites){
      const reduction=S.siteRules(site.id).siegeDamageReduction,html=detail(site.id);
      if(reduction===null){assert(!html.includes('守城免伤'),`${site.name} shows no empty immunity item`);continue;}
      assert(html.includes(`<span>守城免伤<b>${Math.round(reduction*100)}% · 常驻</b></span>`),`${site.name} shows the resident immunity`);
    }
    assert(detail('jiange').includes(`守城免伤<b>30% · 常驻</b>`),'剑阁显示合计30%');
    assert(detail('tongguan').includes(`守城免伤<b>20% · 常驻</b>`)&&detail('mianzhu').includes(`守城免伤<b>20% · 常驻</b>`),'普通关口显示20%');
    assert(detail('yangping').includes(`减伤35%`)&&detail('yangping').includes(`守城免伤<b>20% · 常驻</b>`),'城防减伤与常驻免伤分列，不互相覆盖');
    const legend=get('jiufa-legend').innerHTML;
    assert(legend.includes(S.combatRules.passDefense.summary),'the legend reuses the single wording');
    assert(legend.includes('守城方造成伤害不变')&&!legend.includes('守城不变'),'the legend separates garrison damage from damage taken');
    assert(legend.includes('最终伤害额外减少25%')&&legend.includes('战斗规则已接入战局结算'),'road penalties and the live-battle status survive');
    const mapSource=fs.readFileSync(path.join(__dirname,'../src/scenario-jiufa-map.js'),'utf8');
    const helperStart=mapSource.indexOf('function siegeReductionLabel'),cardStart=mapSource.indexOf('function rulesCard'),detailStart=mapSource.indexOf('function renderDetail');
    assert(helperStart>=0&&helperStart<cardStart&&cardStart<detailStart,'the immunity item renders through one shared helper');
    const blocks=mapSource.slice(helperStart,detailStart);
    for(const id of Object.keys(S.combatRules.passDefense.reductions))assert(!blocks.includes(id),'the immunity UI must not branch on '+id);
    assert(cardStart===mapSource.lastIndexOf('function rulesCard'),'one rule card helper renders every site');
    assert((mapSource.match(/\$\{siegeReductionLabel\(rules\)\}/g)||[]).length===1,'the rule card reads the shared helper exactly once');
    assert((mapSource.match(/rules\.siegeDamageReduction/g)||[]).length===1,'the reduction value is read in exactly one place');
    assert(!/siteBonuses|siteBonusCards|bonusFields/.test(mapSource),'the map UI still reads only siteRules output');
  });
  console.log(`\n${passed} checks passed`);
}

run();
