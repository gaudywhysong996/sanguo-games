const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),C=require('../src/heroes.js'),R=require('../src/relationships.js'),D=require('../src/relationships-data.js');
let count=0;function test(name,fn){fn();count++;console.log('PASS '+name);}
const score=(targetId,leaderId,envoyId=null,activeLeaderIds=[])=>R.evaluate({targetId,leaderId,envoyId,activeLeaderIds});
test('all catalogue officers and configured rulers resolve finite directed coefficients',()=>{
 assert.equal(Object.keys(R.profiles).length,R.identities.length);assert.equal(new Set(R.leaders).size,R.leaders.length);
 for(const h of R.identities)for(const leader of R.leaders){assert(R.byId[leader]);const result=R.lordRelation(h.id,leader);assert(Number.isFinite(result.coefficient)&&result.coefficient>=0);assert(R.sources[result.source]);}
 for(const [id,p] of Object.entries(R.profiles)){assert(R.byId[id]);for(const [lord,edge] of Object.entries(p.lords)){assert(R.byId[lord]);assert(R.sources[edge.source]);}for(const r of p.loyalty){assert(R.byId[r.leader]);assert(r.multiplier>0&&r.multiplier<=1);assert(R.sources[r.source]);}}
 for(const [id,edges] of Object.entries(R.personal)){assert(R.byId[id]);for(const [envoy,edge] of Object.entries(edges)){assert(R.byId[envoy]);assert(R.sources[edge.source]);assert(Number.isFinite(edge.coefficient)&&edge.coefficient>=0);}}
});
test('Guan and Zhang strongly prefer Liu, while Cao and Sun Ce struggle',()=>{assert.equal(R.tiers.dislike,.45);assert(Math.abs(score('guan','cao','zhangliao').coefficient-.675)<1e-12);assert(Math.abs(score('guan','cao','zhangliao',['liu']).coefficient-.135)<1e-12);for(const id of ['xu','gaoshun','jushou','shenpei'])assert.equal(R.lordRelation(id,'cao').coefficient,.45);assert.equal(R.lordRelation('chengong','cao').coefficient,.25);assert.equal(R.lordRelation('dingyuan','dongzhuo').coefficient,.25);for(const id of ['guan','zhang']){assert.equal(score(id,'liu').coefficient,4);assert.equal(score(id,'cao').coefficient,.45);assert(Math.abs(score(id,'sunce',null,['liu']).coefficient-.09)<1e-12);}});
test('Zhang He has simultaneous strong Yuan and Cao preferences',()=>{assert.equal(score('zhanghe','cao',null,['yuanshao']).coefficient,3);assert.equal(score('zhanghe','yuanshao',null,['cao']).coefficient,3);});
test('Zhang Liao has two first choices but no exclusion of unrelated rulers',()=>{assert.equal(score('zhangliao','dongzhuo').coefficient,3);assert.equal(score('zhangliao','cao').coefficient,3);for(const leader of ['yuanshao','gongsunzan'])assert.equal(score('zhangliao',leader,null,['cao','dongzhuo']).coefficient,1.5);});
test('Xiahou loyalty depends on Cao ruling a surviving independent faction',()=>{assert(Math.abs(score('xia','liu',null,['cao']).coefficient-.15)<1e-12);assert.equal(score('xia','liu').coefficient,1.5);assert.equal(score('xia','cao',null,['cao']).coefficient,4);});
test('Cao as an envoy helps Xiahou and removes the old-master restriction',()=>{assert.equal(score('xia','liu','cao',['cao']).coefficient,3);assert(Math.abs(score('xia','liu','xu',['cao']).coefficient-.15)<1e-12);});
test('Ma Chao veto cannot be overridden by envoy friendship or extinct Cao faction',()=>{for(const envoy of [null,'liu','mateng','cao']){const r=score('machao','cao',envoy,[]);assert.equal(r.coefficient,0);assert.equal(r.reason,'hatedLeader');}assert.equal(score('machao','liu','cao').reason,'hatedEnvoy');});
test('personal relationships are directed, non-transitive, and not inherited by a faction',()=>{assert.equal(R.personalRelation('machao','cao').coefficient,0);assert.equal(R.personalRelation('cao','machao').coefficient,1);assert.equal(R.personalRelation('xia','liu').coefficient,1);assert.equal(R.personalRelation('xu','zhuge').coefficient,1.5);});
test('unknown ids fail, and previews never mutate data or game state',()=>{const before=JSON.stringify(R);assert.throws(()=>score('typo','cao'));assert.throws(()=>score('xia','unknown'));assert.throws(()=>score('xia','liu','missing'));assert.throws(()=>score('xia','liu',null,['missing']));R.matrix();score('xia','liu','cao',['cao']);assert.equal(JSON.stringify(R),before);assert(Object.isFrozen(R.profiles.xia.lords));});
test('no invented personal allegiance to earlier rulers or automatic successors',()=>{
 for(const id of ['dianwei','guojia','xunyu','xiahouyuan','pangde','chengyu'])assert.equal(R.lordRelation(id,'caopi').coefficient,1.5);
 for(const id of ['dengai','zhonghui','simashi','simazhao'])assert.equal(R.lordRelation(id,'cao').coefficient,1.5);
 assert.equal(R.lordRelation('jiangwei','liu').coefficient,1.5);assert.equal(R.personalRelation('jiangwei','zhuge').coefficient,2);
});
test('novel loyalists are restricted but Zhang He and Zhang Liao remain flexible',()=>{
 for(const [id,lord] of [['zhangren','liuzhang'],['jushou','yuanshao'],['gaoshun','lvbu']])assert(score(id,'cao',null,[lord]).coefficient<score(id,'cao').coefficient);
 assert(score('zhangren','liu',null,['liuzhang']).coefficient<score('yanyan','liu','zhang',['liuzhang']).coefficient);
 assert.equal(score('zhangliao','gongsunzan',null,['cao']).coefficient,1.5);
});
test('accepted succession does not trigger loyalty penalties against the same family',()=>{
 assert.equal(score('zhou','sun',null,['sunce']).loyalty,1);assert.equal(score('xia','caopi',null,['cao']).loyalty,1);
 assert.equal(score('zhou','cao',null,['sunce']).loyalty,.2);
});
test('feud and reconciliation are explicit mutually exclusive directed stages',()=>{
 const args={targetId:'lingtong',leaderId:'sun',envoyId:'ganning'};
 assert.equal(R.evaluate(args).envoy,1);assert.equal(R.evaluate({...args,phaseIds:['lingtong-feud']}).envoy,.25);
 assert.equal(R.evaluate({...args,phaseIds:['lingtong-reconciled']}).envoy,1.5);
 assert.equal(R.personalRelation('ganning','lingtong',['lingtong-feud']).coefficient,1);
 assert.throws(()=>R.evaluate({...args,phaseIds:['lingtong-feud','lingtong-reconciled']}));
 assert.throws(()=>R.evaluate({...args,phaseIds:['typo']}));
 for(const e of R.phases){assert(R.byId[e.target]&&R.byId[e.other]);assert(R.sources[e.source]);}
});
test('self recruitment is invalid and matrix diagonals are not invented affinities',()=>{
 assert.throws(()=>score('cao','cao'));assert.throws(()=>score('xia','liu','xia'));
 assert.equal(R.matrix().find(row=>row.hero==='cao').lords.cao,null);
});
test('Taishi Ci distinguishes patronage, gratitude, and brief service',()=>{
 assert.equal(score('taishici','sunce',null,['liuyao']).coefficient,4);
 assert.equal(score('taishici','kongrong').coefficient,2.5);
 assert.equal(score('taishici','liuyao').coefficient,1.5);
 assert.equal(score('taishici','liu').coefficient,1.25);
 assert.equal(score('taishici','sun',null,['sunce']).loyalty,1);
 assert.equal(score('taishici','cao',null,['sunce']).loyalty,.2);
 assert.equal(score('taishici','liu','kongrong').envoy,2);
 assert.equal(score('taishici','liu','sunce',['sunce']).loyalty,1);
 assert.equal(R.personalRelation('taishici','sunce').coefficient,2);
 assert.equal(R.personalRelation('taishici','wuanguo').coefficient,1);
});
test('expanded relationships resolve to the global hero catalogue',()=>{
 assert(C.byId.liuyao);assert.equal(R.byId.liuyao.relationshipOnly,false);assert.equal(R.identities.length,C.heroes.length);
 assert.equal(new Set(R.identities.map(h=>h.id)).size,R.identities.length);
 for(const h of C.heroes){assert.equal(R.byId[h.id].name,h.name);assert.equal(R.byId[h.id].relationshipOnly,false);}
 for(const h of R.identities.filter(h=>h.relationshipOnly)){assert(!C.byId[h.id]);assert.deepEqual(Object.keys(h).sort(),['id','name','relationshipOnly']);}
 assert.equal(R.matrix().length,R.identities.length);
 assert.throws(()=>score('constructor','cao'));
});
test('new multi-lord preferences and loyalist restrictions remain distinct',()=>{
 for(const lord of ['cao','yuanshao'])assert.equal(score('gaolan',lord,null,['cao','yuanshao']).loyalty,1);
 assert(Math.abs(score('shenpei','cao',null,['yuanshao']).coefficient-.0675)<1e-12);
 assert(score('quyi','yuanshao').coefficient<score('shenpei','yuanshao').coefficient);
 for(const h of C.heroes.slice(121,147))assert(Object.keys(R.profiles[h.id].lords).length>0,h.id);
 for(const id of ['hejin','liudai','hanxuan','caofang']){
  assert(R.leaders.includes(id));assert.equal(R.profiles[id].defaultLord,1.5);
  assert.equal(score(id,'liu').coefficient,1.5);assert.equal(score('huatuo',id).coefficient,1.5);
  assert.deepEqual(R.profiles[id].loyalty,[]);
 }
});
test('regional roster has explicit preferences without faction-wide friendship',()=>{
 for(const id of ['yuantan','yuanshang','yuanxi'])assert(R.leaders.includes(id));
 assert.equal(score('guantong','yuantan').lord,3.5);
 assert.equal(score('shenpei','yuanshang',null,['yuanshao']).loyalty,1);
 assert.equal(score('liuba','liushan').lord,1.5);
 for(const id of ['zhangni','luoxian','fuqian']){
  assert.equal(score(id,'liushan').lord,3);assert.equal(score(id,'liu').lord,1.5);
 }
 assert.equal(score('chentai','caofang').lord,2.5);
 assert.equal(score('chentai','cao').lord,1.5);
 for(const h of C.heroes.slice(151)){if(['s_jiangwei','s_lvbu','s_chengong','s_cao','s_yuanshao','s_zhang','s_lumeng'].includes(h.id))continue;/* 特殊武将未配置君主倾向 */assert(Object.keys(R.profiles[h.id].lords).length>0,h.id);}
 assert.equal(R.lordRelation('s_jiangwei','liu').coefficient,1.5);assert.equal(Object.keys(R.profiles.s_jiangwei.lords).length,0);
 for(const id of ['zhangbao_huangjin','zhangliang']){
  assert.equal(score(id,'zhangjiao').lord,4);
  assert.equal(score(id,'cao',null,['zhangjiao']).loyalty,.2);
  assert.equal(score(id,'cao','zhangjiao',['zhangjiao']).loyalty,1);
 }
 assert.equal(score('chenggongying','hansui').lord,4);
 assert.equal(score('chenggongying','cao',null,['hansui']).loyalty,.15);
 assert.equal(score('chenggongying','cao').coefficient,2.5);
 assert.equal(score('chenggongying','cao','hansui',['hansui']).loyalty,1);
 for(const [id,leaders] of [['sunshao',['kongrong','liuyao','sun']],['zangba',['taoqian','lvbu','cao']],['houxuan',['hansui','zhanglu','cao']],['liupi',['liu','yuanshao']]]){
  for(const leader of leaders)assert(score(id,leader,null,leaders).lord>=2);
  assert.equal(R.profiles[id].loyalty.length,0);
 }
 for(const id of ['songxian','weixu'])assert.equal(score(id,'cao',null,['lvbu']).loyalty,1);
 assert.equal(score('guantong','kongrong').lord,1.5);
 assert.equal(R.profiles.guantong.loyalty.length,0);
 assert(score('zhangsong','liu').lord>score('zhangsong','liuzhang').lord);
 assert.equal(R.personalRelation('zhangbao_huangjin','zhangliang').coefficient,1);
 assert.equal(score('zhangbao','zhangjiao').lord,1.5);
});
test('family envoy bonuses cannot wash away allegiance or spread hatred',()=>{
 const r=score('zhugejin','liu','zhuge',['sun']);assert.equal(r.envoy,2);assert.equal(r.loyalty,.25);assert.equal(r.coefficient,.75);
 assert.equal(score('zhuge','liushan',null,['liu']).loyalty,1);
 assert.equal(score('zhao','liushan',null,['liu']).loyalty,1);
 assert.equal(score('guanxing','liushan',null,['liu']).loyalty,1);
 assert.equal(R.personalRelation('liuzhang','jianyong').coefficient,2);
 assert.equal(R.personalRelation('jianyong','liuzhang').coefficient,1);
 assert.equal(R.personalRelation('guanxing','cao').coefficient,1);
 assert.equal(R.personalRelation('xusheng','jiangqin').coefficient,1.5);
});
test('Li Jue and Guo Si cooperation and feud are optional directional phases',()=>{
 for(const [a,b] of [['lijue','guosi'],['guosi','lijue']]){
  assert.equal(R.personalRelation(a,b).coefficient,1);
  assert.equal(R.personalRelation(a,b,[a+'-liang-allied']).coefficient,1.5);
  assert.equal(R.personalRelation(a,b,[a+'-liang-feud']).coefficient,.25);
  assert.throws(()=>R.personalRelation(a,b,[a+'-liang-allied',a+'-liang-feud']));
 }
});
test('recruitment probability uses 20 percent base, neutral 1.5, a 95 percent cap and hard veto',()=>{
 const chance=(targetId,leaderId,envoyId=null,activeLeaderIds=[])=>R.recruitmentChance({targetId,leaderId,envoyId,activeLeaderIds});
 const near=(a,b)=>assert(Math.abs(a-b)<1e-12);
 near(chance('zhangliao','yuanshao'),.3);
 near(chance('jiangwei','liu','zhuge'),.6);
 near(chance('guan','cao','zhangliao'),.135);
 near(chance('guan','cao','zhangliao',['liu']),.027);
 near(chance('guan','liu'),.8);near(chance('guan','liu','zhang'),.95);
 near(chance('machao','cao','mateng'),0);near(chance('machao','liu','cao'),0);
 near(chance('liuzhang','liu'),.2); // Explicit coefficient 1 stays distinct from the fallback.
 const options={targetId:'jiangwei',leaderId:'liu',envoyId:'zhuge'};
 near(R.recruitmentChance({...options,intelligence:0}),R.recruitmentChance({...options,intelligence:110}));
});

// ---- 模块边界与双入口回归：关系数据构建（src/relationships-data.js）与关系查询（src/relationships.js）职责分离 ----
const {readSource}=require('./browser-source.cjs');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const DATA_KEYS=['identities','byId','leaders','sources','recruitmentConfig','profiles','personal','phases'];
function occurrences(text,needle){let n=0,i=0;for(;;){i=text.indexOf(needle,i);if(i<0)return n;n++;i+=needle.length;}}
function loadInBrowser(files){const ctx=vm.createContext({console});for(const f of files)vm.runInContext(readSource(f),ctx,{filename:f});return ctx;}
test('index.html loads the relationship data factory between the hero catalogue and the query layer',()=>{
 for(const f of ['heroes.js','relationships-data.js','relationships.js'])assert.equal(occurrences(html,'src/'+f),1,f+' 必须且只能加载一次');
 const at=f=>html.indexOf('src/'+f);
 assert(at('heroes.js')<at('relationships-data.js')&&at('relationships-data.js')<at('relationships.js'),'加载顺序必须是 heroes → relationships-data → relationships');
 assert(at('relationships.js')<html.indexOf('src/engine.js'),'关系模块整体仍排在 engine.js 之前');
 assert.equal(html.slice(at('heroes.js'),at('world-map.js')),'src/heroes.js"></script><script src="src/relationships-data.js"></script><script src="src/relationships.js"></script><script src="','除新增的数据脚本外 index.html 相对顺序不变');
});
test('relationship data factory is reachable from both entry points',()=>{
 assert.equal(typeof D,'function','CommonJS 未导出关系数据工厂');
 assert.equal(D.length,1,'数据工厂必须显式接收武将目录');
 assert.equal(occurrences(readSource('relationships-data.js'),'require('),0,'数据模块不自行读取依赖');
 const nodeData=D(C);
 assert.deepEqual(Object.keys(nodeData),DATA_KEYS,'数据工厂返回查询层需要的全部数据集合');
 assert(!Object.hasOwn(nodeData,'evaluate')&&!Object.hasOwn(nodeData,'lordRelation'),'数据工厂不提供查询与评分 API');
 const dataOnly=loadInBrowser(['heroes.js','relationships-data.js']);
 assert.equal(typeof dataOnly.HeroRelationshipData,'function','浏览器未挂载关系数据工厂');
 assert.equal(dataOnly.HeroRelationships,undefined,'数据模块不得暴露查询层 API');
 assert.equal(typeof dataOnly.HeroCatalogue,'object');
 const browserData=dataOnly.HeroRelationshipData(dataOnly.HeroCatalogue);
 assert.deepEqual(Object.keys(browserData),DATA_KEYS);
 assert.equal(JSON.stringify(browserData),JSON.stringify(nodeData),'浏览器与 CommonJS 构建的关系数据必须一致');
 const bareGlobals=Object.keys(loadInBrowser(['heroes.js'])),dataGlobals=Object.keys(dataOnly);
 assert.deepEqual(dataGlobals.filter(k=>!bareGlobals.includes(k)),['HeroRelationshipData'],'数据脚本只新增工厂全局，不暴露可变原始数据');
});
test('concrete relationship configuration lives only in the data module',()=>{
 const data=readSource('relationships-data.js'),query=readSource('relationships.js');
 const edges=text=>occurrences(text,'lord(')+occurrences(text,'loyal(')+occurrences(text,'prefer(')+occurrences(text,'mutual(')+occurrences(text,'relation(');
 assert.equal(edges(query),0,'查询层不得再内联任何具体关系条目');
 assert(edges(data)>=90,'君主偏好、忠诚限制与个人关系条目全部留在数据模块');
 assert(occurrences(query,'draft')<=3,'查询层只剩默认兜底所需的来源标签');
 assert(occurrences(data,'draft')>=150,'来源标签与配置一起归数据模块');
 assert(query.length<6000&&data.length>30000,'关系配置的体量已从查询层迁出');
 assert.equal(occurrences(query,'buildRelationshipData(C)'),1,'查询层只装配一次数据');
 assert.equal(occurrences(query,'function build('),0,'查询层不再定义数据工厂');
});
test('browser-assembled HeroRelationships matches the CommonJS api',()=>{
 const ctx=loadInBrowser(['heroes.js','relationships-data.js','relationships.js']);
 const B=ctx.HeroRelationships;
 assert.equal(typeof ctx.HeroRelationshipData,'function','浏览器新增全局是数据工厂');
 assert.deepEqual(Object.keys(B),Object.keys(R),'公开键名与顺序必须一致');
 for(const k of Object.keys(R)){assert.equal(typeof B[k],typeof R[k],k+' 的类型不一致');if(typeof R[k]==='function')assert.equal(B[k].length,R[k].length,k+' 的函数 arity 不一致');}
 assert.equal(JSON.stringify(B),JSON.stringify(R),'浏览器装配的 API JSON 数据必须与 CommonJS 相同');
 assert.equal(JSON.stringify(B.matrix()),JSON.stringify(R.matrix()),'matrix() 输出必须与 CommonJS 相同');
 for(const probe of [['guan','cao','zhangliao',['liu']],['machao','cao',null,[]],['taishici','sunce','kongrong',['liuyao']],['chenggongying','cao','hansui',['hansui']]]){
  const opts={targetId:probe[0],leaderId:probe[1],envoyId:probe[2],activeLeaderIds:probe[3]};
  assert.equal(JSON.stringify(B.evaluate(opts)),JSON.stringify(R.evaluate(opts)),probe.join('/'));
  assert.equal(B.recruitmentChance(opts),R.recruitmentChance(opts),probe.join('/'));
  assert.equal(B.lordRelation(probe[0],probe[1]).coefficient,R.lordRelation(probe[0],probe[1]).coefficient,probe.join('/'));
 }
 assert.equal(B.version,5);assert.equal(B.status,'integrated');
 assert(Object.isFrozen(B)&&Object.isFrozen(B.profiles.xia.lords)&&Object.isFrozen(B.identities)&&Object.isFrozen(B.sources.sgz49),'最终 HeroRelationships 仍按原逻辑深冻结');
});
console.log(`${count} relationship tests passed; ${R.identities.length} officers × ${R.leaders.length} rulers`);
