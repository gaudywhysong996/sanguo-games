// 关系数据单一归属：名单、君主、来源、招募常量、君主偏好、个人关系与阶段全在本文件构建。
// 评分与查询 API 见 src/relationships.js；修改招募评分不需要读取这里的配置。
(function(root){
  'use strict';
  // 双入口数据工厂：浏览器挂 globalThis.HeroRelationshipData，CommonJS 导出同一个函数。
  // 工厂显式接收武将目录（HeroCatalogue），自身不 require，依赖方向保持单一。
  function build(C){
    // Coefficients are editable game design, not historical measurements.
    // The playable recruitment quote consumes these directed coefficients; entries remain editable game design.
    // Relationship-only identities have no combat ratings and never enter game saves.
    const supplemental=[];
    const identities=[...C.heroes.map(({id,name})=>({id,name,relationshipOnly:false})),...supplemental];
    const byId=Object.fromEntries(identities.map(h=>[h.id,h]));
    const leaders=['liu','cao','sun','sunce','sunjian','yuanshao','yuanshu','dongzhuo','lvbu','zhangjiao','mateng','machao','hansui','liuzhang','liuyan','liubiao','liuqi','liucong','gongsunzan','gongsunxu','yanbaihu','kongrong','taoqian','zhanglu','zhangxiu','hanfu','caopi','sima','simashi','simazhao'];
    leaders.push('liuyao','shixie','wanglang','liushan','caorui','lijue','guosi','dingyuan');
    leaders.push('hejin','liudai','hanxuan','caofang');
    leaders.push('yuantan','yuanshang','yuanxi');
    const sources={
      sgz49:{label:'三国志·卷49：刘繇太史慈士燮传',url:'https://zh.wikisource.org/wiki/三國志/卷49'},
      user:{label:'用户明确设定（2026-10-03）',url:null},
      draft:{label:'待逐条核史的游戏初稿；非史实断言',url:null},
      sgz18:{label:'三国志·卷18：典韦、许褚等传',url:'https://zh.wikisource.org/wiki/三國志/卷18'},
      sgz17:{label:'三国志·卷17：张辽、张郃等传',url:'https://zh.wikisource.org/wiki/三國志/卷17'},
      sgz36:{label:'三国志·卷36：关张马黄赵传',url:'https://zh.wikisource.org/wiki/三國志/卷36'},
      sgz09:{label:'三国志·卷09：诸夏侯曹传',url:'https://zh.wikisource.org/wiki/三國志/卷09'},
      sgz35:{label:'三国志·卷35：诸葛亮传',url:'https://zh.wikisource.org/wiki/三國志/卷35'},
      sgz54:{label:'三国志·卷54：周瑜鲁肃吕蒙传',url:'https://zh.wikisource.org/wiki/三國志/卷54'}
    };
    for(const [volume,label] of [[3,'明帝纪'],[6,'董二袁刘传'],[7,'吕布传'],[13,'王朗传'],[33,'后主传'],[38,'孙乾简雍伊籍传'],[52,'张纮诸葛瑾传'],[55,'蒋钦徐盛丁奉凌统传']])sources['sgz'+String(volume).padStart(2,'0')]={label:'三国志·卷'+volume+'：'+label,url:'https://zh.wikisource.org/wiki/三國志/卷'+String(volume).padStart(2,'0')};
    for(const chapter of [3,5,8,9,19,30,31,37,63,64,67,68,81,93])sources['novel'+chapter]={label:'三国演义·第'+chapter+'回（小说依据，倍率为设计）',url:'https://zh.wikisource.org/wiki/三國演義/第'+String(chapter).padStart(3,'0')+'回'};
    sources.design={label:'关系模型校正，非已核实私人交往',url:null};
    sources.sgz15={label:'三国志·卷15：张既传裴注（成公英）',url:'https://zh.wikisource.org/wiki/三國志/卷15'};
    sources.sgz47={label:'三国志·卷47：吴主传裴注（孙邵）',url:'https://zh.wikisource.org/wiki/三國志/卷47'};
    sources.novel1={label:'三国演义·第1回（小说依据，倍率为设计）',url:'https://zh.wikisource.org/wiki/三國演義/第001回'};
    const recruitmentConfig={baseChance:.2,maxChance:.95,defaultLord:1.5};
    const profiles=Object.fromEntries(identities.map(h=>[h.id,{defaultLord:recruitmentConfig.defaultLord,lords:{},loyalty:[],note:'未特别配置的君主使用默认系数；忠诚限制见独立列。'}]));
    function prefer(ids,lords,note){for(const id of ids.split(' ')){if(!profiles[id])throw Error('未知武将 '+id);for(const lord of lords.split(' '))profiles[id].lords[lord]={coefficient:2.5,source:'draft',note};}}
    // Service/family-inspired starter values. These are explicitly provisional.
    prefer('liu zhao xu zhuge guan zhang huang weiyan jiangwei pangtong fazheng jiangwan feiyi masu maliang wangping zhangyi liaohua guanyinping guanping zhangbao huangyueying mizhu mifang','liu','蜀系任职/亲族倾向初稿；不自动附加忠诚锁。');
    prefer('cao xia sima zhangliao xuhuang zhanghe dianwei xuchu guojia xunyu jiaxu chenqun dengai zhonghui caoren caohong xiahouyuan yujin yuejin pangde xunyou chengyu manchong guohuai caozhi caopi simashi simazhao lidian wenzhen','cao caopi','曹魏任职/亲族倾向初稿；不能据此推定终身忠于曹操。');
    prefer('sun zhou luxun lumeng lusu ganning taishici sunce sunjian sunshangxiang huanggai chengpu handang zhoutai lingtong zhuran zhangzhao guyong','sun','孙吴任职/亲族倾向初稿。');
    prefer('zhou sun sunce sunjian huanggai chengpu handang zhoutai taishici zhangzhao lumeng','sunce','孙策系任职/亲族倾向初稿。');
    prefer('sun sunce sunjian huanggai chengpu handang','sunjian','孙坚系任职/亲族倾向初稿。');
    prefer('yuanshao tianfeng jushou yanliang zhanghe','yuanshao','袁绍系任职倾向初稿。');
    prefer('dongzhuo lvbu zhangliao jiaxu','dongzhuo','董卓系经历倾向初稿，不代表永远忠诚。');
    prefer('lvbu zhangliao chengong gaoshun','lvbu','吕布系任职倾向初稿。');
    prefer('mateng machao madai matie maxiu','mateng machao','马氏亲族/阵营倾向初稿。');
    prefer('hansui yanxing','hansui','韩遂系任职倾向初稿。');
    prefer('liuzhang liuyan zhangren yanyan huangquan wanglei donghe','liuzhang liuyan','益州刘氏任职/亲族倾向初稿。');
    prefer('huangquan donghe','liu','后来效力经历初稿；与原主偏好并存。');
    prefer('liubiao liuqi liucong huangzu caimao zhangyun kuailiang kuaiyue hansong wenzhen','liubiao','荆州刘氏任职/亲族倾向初稿。');
    prefer('liucong caimao zhangyun kuaiyue hansong','cao','荆州降曹/任职倾向初稿；不等同个人深交。');
    prefer('gongsunzan gongsunyue gongsunxu tianyu zhao','gongsunzan','公孙瓒系经历/亲族倾向初稿。');
    prefer('tianyu','liu cao','多势力经历初稿，不互相排斥。');
    prefer('yanbaihu yanyu','yanbaihu','严氏亲族倾向初稿。');
    prefer('kongrong wuanguo','kongrong','人物包含演义/游戏形象，须另行核定。');
    prefer('taoqian mizhu mifang chendeng','taoqian','徐州陶谦系任职倾向初稿。');
    prefer('chendeng','cao','后续任职经历初稿。');
    prefer('yuanshu jiling','yuanshu','袁术系任职倾向初稿。');
    prefer('zhanglu pangde','zhanglu','汉中任职经历初稿。');
    prefer('zhangxiu jiaxu','zhangxiu','张绣系任职经历初稿。');
    prefer('hanfu','hanfu','本人作为君主的占位配置。');
    prefer('zhangjiao guanhai','zhangjiao','黄巾阵营游戏初稿，非已核实私人关系。');
    prefer('simashi simazhao','sima simashi simazhao','司马氏亲族倾向初稿。');
    profiles.huatuo.note='暂按中立处理；不把行医经历当作对任何君主的忠诚。';
    function lord(id,leader,coefficient,source,note){profiles[id].lords[leader]={coefficient,source,note};}
    function loyal(id,leader,multiplier,source,note){profiles[id].loyalty.push({leader,multiplier,source,note});}
    lord('taishici','sunce',4,'sgz49','孙策解缚礼遇、托付军事；以知遇后的典型形象取强关系。');
    lord('taishici','sun',2.5,'sgz49','孙权继事后继续委任，保留明确归属倾向。');
    lord('taishici','kongrong',2.5,'sgz49','孔融照顾其母，太史慈赴难报恩；有恩义但不等于终身君臣锁。');
    lord('taishici','liuyao',1.5,'sgz49','同郡与短期从属经历，未获充分重用；不设置阻止归孙的刘繇忠诚锁。');
    lord('taishici','liu',1.25,'sgz49','曾向刘备求援救孔融，给予轻微倾向，不推定长期亲密。');
    loyal('taishici','sunce',.2,'sgz49','仅代表归孙并受知遇后的典型形象；早期剧本须另配阶段，不能倒推为生来效忠。');
    profiles.taishici.loyalty[0].acceptedLeaders=['sunce','sun'];
    profiles.taishici.note='基础表采用归孙后的形象：孙策知遇最强，孔融报恩、刘繇旧部、刘备求援分别配置；早期阶段尚未实现。';
    profiles.liuyao.note='已补入全局目录；区域君主间外交可能性不直接等于私人亲密，不设强忠诚锁。';
    for(const id of ['guan','zhang']){
      profiles[id].defaultLord=.45;
      lord(id,'liu',4,'user','刘备非常容易招募，其他君主明显困难。');
      loyal(id,'liu',.2,'user','刘备仍为独立势力君主时，其他势力再受忠诚限制。');
    }
    lord('zhanghe','yuanshao',3,'user','袁绍、曹操均为高偏好；多主偏好并存。');
    lord('zhanghe','cao',3,'user','按用户要求，与袁绍同档，不设单一故主锁。');
    for(const leader of ['dongzhuo','cao'])lord('zhangliao',leader,3,'user','按用户要求作为第一档偏好；不设强忠诚锁。');
    lord('zhangliao','lvbu',2.5,'sgz17','有从属经历；数值为游戏设计，不据此加忠诚锁。');
    profiles.zhangliao.note='按用户玩法设定：无强忠诚锁，袁绍、公孙瓒等未特别配置者为默认1.5；不是“不忠诚”的历史定论。';
    lord('xia','cao',4,'user','曹操为强关系对象。');
    loyal('xia','cao',.1,'user','曹操势力仍存在时，其他君主招募受强压制；曹操亲自出使可解除此项。');
    lord('machao','cao',0,'user','硬拒绝曹操势力；任何使者/加成都不能抵消。为用户指定的跨剧本规则。');
    lord('machao','liu',2.5,'sgz36','归刘备经历；偏好数值为设计。');
    // Review pass: distinguish service to a polity from attachment to its ruler.
    for(const id of ['dianwei','guojia','xunyu','xiahouyuan','pangde','chengyu'])delete profiles[id].lords.caopi;
    for(const id of ['dengai','zhonghui','simashi','simazhao']){delete profiles[id].lords.cao;delete profiles[id].lords.caopi;}
    delete profiles.jiangwei.lords.liu;
    profiles.jiangwei.note='不把蜀汉归属直接等同于亲近刘备；补入对诸葛亮的个人关系。';
    profiles.xunyu.note='拥汉立场与支持曹操不是同一件事；不设曹氏无条件忠诚，不按曹魏标签偏好曹丕。';
    for(const id of ['dengai','zhonghui','simashi','simazhao'])profiles[id].note='后期曹魏/司马人物；对早期曹操、曹丕不再自动给高偏好。';
    for(const id of ['dianwei','guojia','xiahouyuan','pangde','chengyu'])profiles[id].note='曹操关系与曹丕关系分别配置；不自动继承同势力所有君主偏好。';
    lord('zhao','liu',3.5,'sgz36','与刘备长期关系优于早期公孙瓒经历；不作永久硬锁。');
    lord('zhuge','liu',4,'sgz35','刘备知遇关系，补足原阵营初稿过于平淡的区分。');
    for(const id of ['dianwei','xuchu']){lord(id,'cao',3.5,'sgz18','曹操亲近宿卫，不仅是普通任职关系。');loyal(id,'cao',.15,'sgz18','曹操势力尚存时的强忠诚限制，倍率为设计。');}
    profiles.xuchu.loyalty.forEach(r=>r.acceptedLeaders=['cao','caopi']);
    lord('lvbu','dongzhuo',1.25,'design','依附可能受利益驱动，不能因曾认义父就推定稳定高忠诚；不加故主锁。');
    lord('liuzhang','liu',1,'design','被迫交出政权不等于高主动归附意愿。');
    lord('liucong','cao',1.25,'design','投降动机复杂，降低原先按降曹经历直接赋予的高偏好。');
    lord('mifang','liu',1.5,'design','与糜竺区分；后来背离经历不适合照搬兄长的高忠诚。');
    lord('mifang','sun',2,'design','降吴经历提供选择倾向，不据此宣称与孙权深交。');
    lord('pangde','mateng',2.5,'design','补回早期马氏经历；不只保留曹操、张鲁。');
    lord('pangde','machao',2.5,'design','补回早期马超麾下经历；不设跨时期单主锁。');
    lord('yanyan','liu',2,'novel63','与张飞交往后可归附，区别于张任死拒。');
    lord('xu','liu',3.5,'novel37','演义中亲刘形象，不把入曹营视为主动亲曹。');
    lord('xu','cao',.45,'novel37','采用演义向低意愿；不设0，区分不愿效力与曾被迫入营。');
    lord('chengong','lvbu',3,'novel19','以辅佐吕布的形象作为无年份初始倾向。');
    lord('chengong','cao',.25,'novel19','决裂后的典型形象取低意愿；早期相救另有阶段覆盖。');
    lord('gaoshun','lvbu',3.5,'novel19','临败仍守吕布，补充强依附倾向。');
    lord('gaoshun','cao',.45,'novel19','被擒不答不等于私人血仇，因此低意愿但不永久硬拒绝。');
    lord('jushou','yuanshao',3.5,'novel30','被曹操厚待仍试图归袁，补充忠诚限制。');
    lord('jushou','cao',.45,'novel30','拒降不自动扩展为对所有曹氏后人的憎恨。');
    lord('zhangren','liuzhang',4,'novel64','小说明确写出拒事二主。');
    lord('zhangren','liu',.1,'novel64','极低归附意愿；本轮不擅自增加跨剧本永久0。');
    for(const [id,leader,multiplier,source] of [
      ['zhao','liu',.2,'sgz36'],['zhuge','liu',.15,'sgz35'],
      ['xu','liu',.25,'novel37'],['gaoshun','lvbu',.15,'novel19'],
      ['chengong','lvbu',.25,'novel19'],['jushou','yuanshao',.15,'novel30'],
      ['zhangren','liuzhang',.1,'novel64'],['xiahouyuan','cao',.2,'sgz09'],
      ['caoren','cao',.2,'sgz09'],['caohong','cao',.2,'sgz09'],['zhou','sunce',.2,'sgz54']
    ])loyal(id,leader,multiplier,source,'关系校正：故主势力尚存时限制外部招募，不等于永久禁止转投。');
    // Accepted successors are explicit: a Sun-family loyalist should not resist Sun Quan just because Sun Ce exists in a sandbox.
    for(const id of ['zhou'])profiles[id].loyalty.forEach(r=>r.acceptedLeaders=['sunce','sun']);
    for(const id of ['xia','xiahouyuan','caoren','caohong'])profiles[id].loyalty.forEach(r=>r.acceptedLeaders=['cao','caopi']);
    lord('tianfeng','yuanshao',3,'novel31','进谏受害不直接推定背主；仍保留偏好，不赋予对所有敌人的硬拒绝。');
    loyal('tianfeng','yuanshao',.3,'novel31','忠于袁氏形象的平衡推导，弱于沮授明确拒降。');
    // Roster expansion: explicit target/ruler edges, never a blanket faction friendship.
    const expansionLords=[
      ['liuyao','liubiao',1.5,'design','参考卷49所述联络荆州方案的游戏推导，不等于实际归附。'],
      ['shixie','sun',2,'sgz49','纳贡与归附经历，区域自主性较强，不设孙氏忠诚锁。'],
      ['shixie','cao',1.5,'sgz49','通使朝廷、接受曹操所表官职；不等同曹操私人亲信。'],
      ['wanglang','cao',2.5,'sgz13','入曹操政权任职。'],['wanglang','caopi',2.5,'sgz13','曹丕时期任职，单独确认。'],['wanglang','caorui',2.5,'sgz13','曹叡时期任职，单独确认。'],
      ['liushan','liu',4,'sgz33','父子继承关系。'],['caorui','caopi',4,'sgz03','父子继承关系。'],['caorui','cao',2.5,'sgz03','曹氏祖孙关系，非所有后期魏将都亲近曹操。'],
      ['wenchou','yuanshao',3,'sgz06','袁绍麾下主要将领。'],
      ['gaolan','yuanshao',2.5,'sgz17','袁绍麾下经历。'],['gaolan','cao',2.5,'sgz17','与张郃归曹经历，保留双主倾向。'],
      ['quyi','yuanshao',2,'sgz06','有战功但后来被袁绍诛杀，不设强忠诚锁。'],['quyi','hanfu',1.25,'sgz06','早期从属后反叛，旧主加成较弱。'],
      ['shenpei','yuanshao',3.5,'sgz06','守袁氏政权，忠诚倾向较强。'],['shenpei','cao',.45,'sgz06','守邺拒曹，低归附倾向，不作永久硬拒绝。'],
      ['xuyou','yuanshao',2,'sgz06','有长期任职但后来决裂，不作强绑定。'],['xuyou','cao',2.5,'sgz06','奔曹并献乌巢之计；不推定始终亲密。'],
      ['jiangqin','sunce',3,'sgz55','随孙策渡江征战。'],['jiangqin','sun',3,'sgz55','孙权时期继续受任。'],
      ['xusheng','sun',3,'sgz55','孙权招募与任用。'],['dingfeng','sun',3,'sgz55','孙权时期长期任职；不自动继承其他孙氏君主偏好。'],
      ['zhugejin','sun',3.5,'sgz52','孙权信任与长期君臣关系；亲弟在蜀不等于本人亲刘。'],
      ['zhanghong','sunce',3,'sgz52','孙策延揽、参与谋议。'],['zhanghong','sun',2.5,'sgz52','孙权继事后继续任用。'],
      ['lingcao','sunce',3,'sgz55','从孙策征伐。'],['lingcao','sun',2.5,'sgz55','继续随孙权征战。'],
      ['sunqian','liu',3.5,'sgz38','长期随从与出使。'],['jianyong','liu',3.5,'sgz38','早年旧交与长期随从。'],
      ['yiji','liu',3,'sgz38','荆州相交、南渡入蜀。'],['yiji','liubiao',2,'sgz38','早年依刘表，与后续亲刘备并存。'],
      ['guanxing','liu',3,'novel81','演义青年将领形象。'],['guanxing','liushan',3,'sgz36','蜀汉后期任职，单独确认。'],
      ['liru','dongzhuo',3.5,'novel3','采用演义谋主、姻亲形象，不冒充正史亲属定论。'],['huaxiong','dongzhuo',3,'novel5','采用演义麾下战将形象。'],
      ['lijue','dongzhuo',2.5,'sgz06','董卓旧部，不由旧部身份推定终身死忠。'],['guosi','dongzhuo',2.5,'sgz06','董卓旧部，与李傕的合作和冲突使用阶段关系。'],
      ['dingyuan','dongzhuo',.25,'novel3','采用争执后的典型敌对形象。'],
      ['wangyun','dongzhuo',.1,'novel9','谋诛董卓的典型形象。'],['wangyun','lvbu',1.5,'sgz07','合作诛董关系，不等于拥戴吕布为终身君主。'],
      ['zhuge','liushan',3.5,'sgz35','受托辅佐后主，不能因刘备仍在假想剧本中受继承惩罚。'],
      ['zhao','liushan',3,'sgz36','继续任职的明确继承关系。'],
      ['jiangwei','liushan',3,'novel93','姜维归蜀时的君主为刘禅。'],
      ['jiangwan','liushan',3,'draft','后主时期重臣倾向，个别关系待核。'],['feiyi','liushan',3,'draft','后主时期重臣倾向，个别关系待核。'],
      ['sima','caorui',2.5,'sgz03','曹叡时期受任，不等于对所有曹氏君主无条件忠诚。'],
      ['lvbu','dingyuan',1.25,'sgz07','曾受信任而后杀主，保持低旧主倾向，不设忠诚锁。']
    ];
    for(const edge of expansionLords)lord(...edge);
    // 2026-10-09 regional roster: specific preferences are separate from selection groups.
    // Draft edges are reviewable game assumptions, not verified lifelong allegiances.
    const regionalLords=[
      ['zhangbao_huangjin','zhangjiao',4,'novel1','张角之弟、共同起事，按兄弟核心关系设强倾向。'],
      ['zhangliang','zhangjiao',4,'novel1','张角之弟、共同起事，按兄弟核心关系设强倾向。'],
      ['bocai','zhangjiao',3,'draft','黄巾渠帅的阵营倾向；不推定与张角有私人亲密关系。'],
      ['liupi','zhangjiao',2,'draft','黄巾背景的弱倾向，不掩盖后来与刘备、袁绍合作的经历。'],
      ['liupi','liu',3,'draft','汝南联合刘备及演义护主形象；待逐章核对，不设张角忠诚锁。'],
      ['liupi','yuanshao',2.5,'draft','官渡期间响应袁绍的经历初稿。'],
      ['liupi','cao',.75,'draft','采用叛曹后的形象，低意愿但不是永久硬拒绝。'],
      ['zhangmancheng','zhangjiao',3,'draft','南阳黄巾渠帅的阵营倾向，不将地方领导关系等同私人死忠。'],
      ['hanzhong_huangjin','zhangjiao',2.5,'draft','南阳黄巾背景；不是公孙康属下的同名韩忠。'],
      ['zhaohong','zhangjiao',2.5,'draft','南阳黄巾背景，直接私人关系未核。'],
      ['sunzhong','zhangjiao',2.5,'draft','采用演义黄巾孙仲形象，不与其他同姓人物混同。'],
      ['chenggongying','hansui',4,'sgz15','韩遂腹心，败后仍独随；故主尚存限制单列。'],
      ['chenggongying','cao',2.5,'sgz15','韩遂死后降曹且受亲敬；偏好与故主尚存限制分开。'],
      ['chengyi','hansui',2.5,'draft','演义韩遂部将形象；正史联军不能证明永久从属。'],
      ['chengyi','machao',2,'draft','关中联军合作的弱倾向，不设马氏亲族关系。'],
      ['houxuan','hansui',2.5,'draft','演义韩遂部将形象，保留多方选择。'],
      ['houxuan','machao',2,'draft','关中联军合作的弱倾向。'],
      ['houxuan','zhanglu',2.5,'draft','兵败后依张鲁的经历初稿。'],
      ['houxuan','cao',2,'draft','随张鲁归曹、恢复官爵的经历；不等同曹操亲信。'],
      ['liangxing','hansui',2.5,'draft','演义韩遂部将形象；不设无依据的强忠诚锁。'],
      ['liangxing','machao',2,'draft','关中联军合作的弱倾向。'],
      ['yangang','gongsunzan',3,'draft','公孙瓒委任将领的明确选人方向，具体强度待核。'],
      ['tiankai','gongsunzan',3,'draft','公孙瓒所置青州刺史的任职倾向。'],
      ['guantong','yuanshao',2,'design','管统后期忠于袁谭；袁谭尚未入库，袁绍仅作袁氏阵营弱近似，不冒充本人忠诚对象。'],
      ['sunshao','kongrong',2.5,'sgz47','早年为孔融功曹并受赏识。'],
      ['sunshao','liuyao',2.5,'sgz47','随后从刘繇于江东。'],
      ['sunshao','sun',3,'sgz47','孙权采用其建议，任为丞相；与早年两主倾向并存。'],
      ['caobao','taoqian',2.5,'draft','陶谦部将经历；不额外推定死忠。'],
      ['caobao','lvbu',2,'draft','采用迎吕布入徐州的小说形象；亲属细节另待核。'],
      ['caobao','liu',.75,'draft','采用与刘备留守方冲突后的形象；不设永久拒绝。'],
      ['chengui','taoqian',2,'draft','徐州士族与陶谦时期背景，弱于明确推重曹操的选择。'],
      ['chengui','cao',3,'draft','劝绝袁术、遣陈登联曹的政治选择初稿。'],
      ['chengui','lvbu',1.25,'draft','在吕布治下周旋不等同私人拥戴，不套普通部将高偏好。'],
      ['chengui','yuanshu',.75,'draft','拒绝袁术招揽的低倾向，不是永久血仇。'],
      ['liupan','liubiao',3,'draft','刘表亲族与属将背景；不自动复制对所有刘氏的偏好。'],
      ['wangwei','liubiao',2.5,'draft','荆州旧属倾向。'],
      ['wangwei','liucong',3,'draft','刘琮部将、劝拒曹的典型形象。'],
      ['wangwei','cao',.45,'draft','劝刘琮袭曹的低归附倾向，不以战场敌对设硬拒绝。'],
      ['sufei','liubiao',2.5,'draft','黄祖部下经历，对上级君主刘表给普通任职倾向。'],
      ['sufei','sun',2,'draft','甘宁求情获赦后的吴方归附空间；不据此直接增设私人深交。'],
      ['liugui','liuzhang',3,'draft','受命抵抗入蜀刘备的任职倾向，不照搬张任死拒规则。'],
      ['lengbao','liuzhang',3,'draft','刘璋麾下守将形象，不照搬张任的永久低归附值。'],
      ['zhangsong','liuzhang',1.25,'draft','虽为刘璋臣属但谋迎刘备，不设刘璋忠诚锁。'],
      ['zhangsong','liu',3.5,'draft','迎刘备入蜀的强选择倾向。'],
      ['zhangsong','cao',.75,'draft','采用受冷遇后的演义形象；早期出使不等于永久仇恨。'],
      ['niufu','dongzhuo',3.5,'draft','董卓女婿及部将背景，强于普通旧部。'],
      ['fanchou','dongzhuo',2.5,'draft','董卓旧部经历。'],
      ['fanchou','lijue',1.25,'draft','合作后遭李傕杀害，不把合作经历设为稳定高偏好。'],
      ['huzhen','dongzhuo',2.5,'draft','董卓部将经历，不由此自动继承对吕布的态度。'],
      ['zangba','taoqian',2.5,'sgz18','早年从陶谦破黄巾。'],
      ['zangba','lvbu',2.5,'sgz18','以兵助吕布的经历，保持地方自主性，不设死忠。'],
      ['zangba','cao',3,'sgz18','曹操招用、委任青徐事务并尊重其守义。'],
      ['songxian','lvbu',2,'sgz07','曾为部将但临败转降，低于高顺强忠诚形象。'],
      ['songxian','cao',2.5,'sgz07','下邳领众归降经历，不设吕布尚存惩罚。'],
      ['weixu','lvbu',2.5,'sgz07','有内外亲属关系及受任经历，但后来转降，不作死忠。'],
      ['weixu','cao',2.5,'sgz07','下邳转降经历，与吕布倾向并存。']
    ];
    for(const edge of regionalLords)lord(...edge);
    for(const id of ['zhangbao_huangjin','zhangliang'])loyal(id,'zhangjiao',.2,'novel1','张角仍为独立君主时的核心兄弟限制；具体倍率为设计。');
    loyal('chenggongying','hansui',.15,'sgz15','韩遂尚存时难转投；故主灭亡或本人出使时解除，归曹倾向保留。');
    profiles.guantong.note='上一批按北海方向选入；不据此给孔融强偏好。主要忠诚对象袁谭尚未入库，袁绍×2仅是阵营近似，不设袁绍忠诚锁。';
    profiles.chenggongying.note='韩遂×4且尚存时外部招募×0.15；韩遂灭亡后曹操×2.5，区别于可自由转投的多主人物。';
    for(const id of ['sunshao','zangba','houxuan','liupi'])profiles[id].note='多主倾向并存；未按出场年份切换，不因旧势力尚存额外限制。';
    for(const id of ['songxian','weixu'])profiles[id].note='保留吕布与曹操的选择空间；不套高顺忠诚锁，不新增永久死敌。';
    for(const [id,leader,multiplier,source,accepted] of [
      ['shenpei','yuanshao',.15,'sgz06',[]],['zhugejin','sun',.25,'sgz52',[]],
      ['sunqian','liu',.25,'sgz38',[]],['jianyong','liu',.2,'sgz38',[]],
      ['guanxing','liu',.25,'novel81',['liu','liushan']],['liru','dongzhuo',.3,'novel3',[]]
    ]){loyal(id,leader,multiplier,source,'故主仍独立存续时的限制，具体倍率为游戏设计。');if(accepted.length)profiles[id].loyalty.at(-1).acceptedLeaders=accepted;}
    for(const id of ['zhuge','zhao'])profiles[id].loyalty.filter(r=>r.leader==='liu').forEach(r=>r.acceptedLeaders=['liu','liushan']);
    profiles.quyi.note='兼顾界桥战功与后来被袁绍诛杀；基础表保留任职倾向，未模拟决裂事件。';
    profiles.shenpei.note='忠于袁氏政权；袁尚尚未入库，暂用袁绍关系近似，不能冒充完整继承关系。';
    profiles.zhugejin.note='兄弟亲情只作用于使者层；诸葛亮出使不能直接消除孙权尚存的忠诚限制。';
    profiles.guanxing.note='四维参考演义武将形象；不把关羽的所有恩怨自动传给儿子。';
    profiles.liru.note='按演义谋主形象配置；姻亲关系采用小说设定。';
    profiles.xuyou.note='基础表采用奔曹献计阶段，后来冲突未设为跨时期永久死敌。';

    // 2026-10-12 regional expansion; no automatic faction friendships.
    for(const edge of [
    [
      "yuantan",
      "yuanshao",
      3.5,
      "draft",
      "袁绍子嗣的亲族倾向；不自动设兄弟相互仇恨。"
    ],
    [
      "yuanshang",
      "yuanshao",
      3.5,
      "draft",
      "袁绍子嗣的亲族倾向；不自动设兄弟相互仇恨。"
    ],
    [
      "yuanxi",
      "yuanshao",
      3.5,
      "draft",
      "袁绍子嗣的亲族倾向；不自动设兄弟相互仇恨。"
    ],
    [
      "gaogan",
      "yuanshao",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "guotu",
      "yuanshao",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "guotu",
      "yuantan",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "fengji",
      "yuanshao",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "fengji",
      "yuanshang",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "xunchen",
      "yuanshao",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "xinping",
      "yuanshao",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "xinping",
      "yuantan",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "xinpi",
      "yuantan",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "xinpi",
      "cao",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "xinpi",
      "caopi",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "xinpi",
      "caorui",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "chunyuqiong",
      "yuanshao",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "shanjing",
      "gongsunzan",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "gongsunfan",
      "gongsunzan",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "tianchou",
      "cao",
      2,
      "draft",
      "助曹操北征的选择倾向；拒爵与刘虞旧恩不等于曹氏死忠，刘虞尚未入库。"
    ],
    [
      "gongdu",
      "zhangjiao",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "gongdu",
      "liu",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "heyi",
      "zhangjiao",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "zhoucang",
      "liu",
      3,
      "draft",
      "采用演义随关羽事刘备的形象，非正史可考武将。"
    ],
    [
      "chengyin",
      "hansui",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "chengyin",
      "zhanglu",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "chengyin",
      "cao",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "mawan",
      "hansui",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "mawan",
      "machao",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "zhangheng",
      "hansui",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "zhangheng",
      "machao",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "yanpu",
      "zhanglu",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "yanpu",
      "cao",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "yangang_hanzhong",
      "zhanglu",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "zhangwei",
      "zhanglu",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "wuyi",
      "liuzhang",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "wuyi",
      "liu",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "wuyi",
      "liushan",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "liyan",
      "liuzhang",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "liyan",
      "liu",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "liyan",
      "liushan",
      2.5,
      "draft",
      "任职、亲族或演义形象的倾向初稿；具体倍率为设计，不自动附加私人关系或忠诚锁。"
    ],
    [
      "liuba",
      "cao",
      2.5,
      "draft",
      "早年北投曹操，后来入蜀任职；对刘备取归附后温和倾向，不能倒推终身亲刘，不配置其去世后的刘禅任职。"
    ],
    [
      "liuba",
      "liuzhang",
      1.5,
      "draft",
      "早年北投曹操，后来入蜀任职；对刘备取归附后温和倾向，不能倒推终身亲刘，不配置其去世后的刘禅任职。"
    ],
    [
      "liuba",
      "liu",
      2,
      "draft",
      "早年北投曹操，后来入蜀任职；对刘备取归附后温和倾向，不能倒推终身亲刘，不配置其去世后的刘禅任职。"
    ],
    [
      "guantong",
      "yuantan",
      3.5,
      "design",
      "补齐袁谭身份后的直接偏好；袁绍弱倾向保留，不自动添加跨时期忠诚锁。"
    ],
    [
      "shenpei",
      "yuanshang",
      3.5,
      "design",
      "补齐袁尚身份后的直接偏好；认可其继承袁绍，避免旧主尚存时错误受罚。"
    ]
  ])lord(...edge);
    profiles.shenpei.loyalty.filter(r=>r.leader==='yuanshao').forEach(r=>r.acceptedLeaders=['yuanshao','yuanshang']);
    profiles.shenpei.note='袁尚已入库，补直接偏好及认可继承；仍保留袁绍时期倾向。';
    profiles.guantong.note='袁谭已入库，补直接偏好；袁绍弱倾向保留，不把袁谭忠诚错误移给袁绍。';
    // Additional Wei, Shu and Wu officers: separate rulers by service period.
    for(const edge of [
    [
      "caozhen",
      "cao",
      3,
      "draft",
      "曹氏亲族、受任经历的高倾向初稿，曹操、曹丕、曹叡分别配置。"
    ],
    [
      "caozhen",
      "caopi",
      3,
      "draft",
      "曹氏亲族、受任经历的高倾向初稿，曹操、曹丕、曹叡分别配置。"
    ],
    [
      "caozhen",
      "caorui",
      3,
      "draft",
      "曹氏亲族、受任经历的高倾向初稿，曹操、曹丕、曹叡分别配置。"
    ],
    [
      "caoxiu",
      "cao",
      3,
      "draft",
      "曹氏亲族、受任经历的高倾向初稿，曹操、曹丕、曹叡分别配置。"
    ],
    [
      "caoxiu",
      "caopi",
      3,
      "draft",
      "曹氏亲族、受任经历的高倾向初稿，曹操、曹丕、曹叡分别配置。"
    ],
    [
      "caoxiu",
      "caorui",
      3,
      "draft",
      "曹氏亲族、受任经历的高倾向初稿，曹操、曹丕、曹叡分别配置。"
    ],
    [
      "chentai",
      "caofang",
      2.5,
      "draft",
      "曹芳时期典型任职形象；曹髦未入库，不把所有后期魏将默认绑定曹操或司马氏。"
    ],
    [
      "haozhao",
      "cao",
      2.5,
      "draft",
      "按任职时期分别配置的君主倾向初稿；倍率为游戏设计，不自动附加私人关系或死忠锁。"
    ],
    [
      "haozhao",
      "caorui",
      2.5,
      "draft",
      "按任职时期分别配置的君主倾向初稿；倍率为游戏设计，不自动附加私人关系或死忠锁。"
    ],
    [
      "zhangni",
      "liushan",
      3,
      "draft",
      "按任职时期分别配置的君主倾向初稿；倍率为游戏设计，不自动附加私人关系或死忠锁。"
    ],
    [
      "luoxian",
      "liushan",
      3,
      "draft",
      "按任职时期分别配置的君主倾向初稿；倍率为游戏设计，不自动附加私人关系或死忠锁。"
    ],
    [
      "fuqian",
      "liushan",
      3,
      "draft",
      "按任职时期分别配置的君主倾向初稿；倍率为游戏设计，不自动附加私人关系或死忠锁。"
    ],
    [
      "lukang",
      "sun",
      2.5,
      "draft",
      "孙权时期已领父兵并受任，取普通偏好；孙休、孙皓尚未入库，不把后期功绩全转成孙权私人死忠。"
    ],
    [
      "zhuhuan",
      "sun",
      3,
      "draft",
      "按任职时期分别配置的君主倾向初稿；倍率为游戏设计，不自动附加私人关系或死忠锁。"
    ],
    [
      "heqi",
      "sunce",
      2.5,
      "draft",
      "按任职时期分别配置的君主倾向初稿；倍率为游戏设计，不自动附加私人关系或死忠锁。"
    ],
    [
      "heqi",
      "sun",
      2.5,
      "draft",
      "按任职时期分别配置的君主倾向初稿；倍率为游戏设计，不自动附加私人关系或死忠锁。"
    ]
  ])lord(...edge);
    // 2026-10-22 roster expansion: provisional directed ruler preferences, no automatic faction friendship.
    for(const edge of [
      ['huangfusong','hejin',3,'draft','汉廷将领的任职倾向；不据此推定对何进个人的终身忠诚。'],
      ['huangfusong','dongzhuo',2.5,'draft','后来受董卓任用的经历初稿。'],
      ['zhujun','hejin',3,'draft','汉廷将领的任职倾向。'],
      ['zhujun','dongzhuo',2.5,'draft','后来受董卓任用的经历初稿。'],
      ['luzhi','hejin',3,'draft','汉廷名臣兼将领的任职倾向。'],
      ['zumao','sunjian',4,'draft','孙坚亲信部将的强倾向。'],
      ['zumao','sunce',3,'draft','孙氏旧部的继承倾向。'],
      ['zumao','sun',3,'draft','孙氏旧部的继承倾向。'],
      ['zhangyan','zhangjiao',3.5,'draft','黑山军与黄巾的阵营渊源初稿，不推定私人亲密。'],
      ['zhangyan','cao',2.5,'draft','后来归附曹操的经历初稿。'],
      ['baoxin','hejin',2.5,'draft','早期汉廷任职倾向。'],
      ['baoxin','liudai',2.5,'draft','何进死后依附刘岱的经历初稿。'],
      ['baoxin','cao',3,'draft','与曹操共同起兵的倾向初稿；不设排他关系。'],
      ['caochun','cao',3.5,'draft','曹氏亲族与虎豹骑统领的强任职倾向。'],
      ['caochun','caopi',2.5,'draft','曹丕时期的继承倾向。'],
      ['chendao','liu',3.5,'draft','刘备麾下精锐统领的任职倾向初稿。'],
      ['chendao','liushan',2.5,'draft','蜀汉后期的继承倾向。'],
      ['huojun','liubiao',2.5,'draft','刘表时期的荆州任职倾向。'],
      ['huojun','liu',3.5,'draft','归刘备后受任的倾向初稿。'],
      ['dengzhi','liu',3.5,'draft','蜀汉重臣的任职倾向初稿。'],
      ['dengzhi','liushan',3,'draft','后主时期任职倾向。'],
      ['caozhang','cao',3.5,'draft','父子与曹氏亲族的强倾向。'],
      ['caozhang','caopi',3,'draft','兄弟与君臣关系并存；不据演义冲突设永久敌意。'],
      ['liufeng','liu',4,'draft','养父子关系的强倾向。'],
      ['mengda','liuzhang',2.5,'draft','益州任职经历初稿。'],
      ['mengda','liu',2.5,'draft','归蜀经历初稿。'],
      ['mengda','cao',2.5,'draft','降魏经历初稿；多主倾向并存。'],
      ['mengda','caopi',2.5,'draft','曹丕时期的任职倾向。'],
      ['menghuo','liu',2.5,'draft','南中归附后的阵营倾向初稿。'],
      ['menghuo','liushan',2.5,'draft','南中归附后的继承倾向。'],
      ['zhurong','liu',2.5,'draft','南中归附后的阵营倾向初稿。'],
      ['zhurong','liushan',2.5,'draft','南中归附后的继承倾向。'],
      ['gongsundu','dongzhuo',3,'draft','受董卓表为辽东太守的任职倾向初稿。'],
      ['gongsundu','cao',2,'draft','名义通使朝廷的弱倾向，不否定其地方自主。'],
      ['gongsunkang','cao',2.5,'draft','继任辽东后通使朝廷的倾向初稿。'],
      ['gongsunkang','caopi',2.5,'draft','曹丕时期的继承倾向。'],
      ['diaochan','lvbu',3.5,'draft','演义中与吕布关系紧密的强倾向；数值为设计。'],
      ['diaochan','dongzhuo',1.25,'draft','被迫依附的演义形象，不设为主动高偏好。'],
      ['xiahouba','cao',3.5,'draft','曹氏亲族与魏将的强任职倾向。'],
      ['xiahouba','caopi',3,'draft','曹丕时期的继承倾向。'],
      ['xiahouba','caorui',3,'draft','曹叡时期的任职倾向。'],
      ['xiahouba','liu',2.5,'draft','后来投蜀的任职倾向初稿；与魏方偏好并存。'],
      ['xiahouba','liushan',2.5,'draft','投蜀后的继承倾向。'],
      ['zhugeke','sun',3.5,'draft','孙吴重臣的任职倾向初稿。'],
      ['yanghu','sima',3.5,'draft','司马氏阵营的任职倾向初稿。'],
      ['yanghu','simashi',3,'draft','司马师时期的任职倾向。'],
      ['yanghu','simazhao',3,'draft','司马昭时期的任职倾向。']
    ])lord(...edge);
    // 2026-10-31 late-period Wei/Shu expansion: provisional directed ruler preferences only.
    for(const edge of [
      ['caoshuang','caorui',3.5,'draft','宗室顾命大臣在曹叡时期的强任职倾向。'],
      ['caoshuang','caofang',3,'draft','辅政时期的任职倾向，不推定对曹芳个人的终身忠诚。'],
      ['xiahouxuan','caorui',2.5,'draft','曹氏姻亲与正始名士的任职倾向初稿。'],
      ['xiahouxuan','caofang',2.5,'draft','曹爽辅政时期同朝受任的倾向。'],
      ['wangji','caopi',2.5,'draft','曹丕时期的荆州任职倾向。'],
      ['wangji','caorui',2.5,'draft','曹叡时期的边郡统帅任职倾向。'],
      ['wangji','caofang',3,'draft','正始至嘉平年间受任较深，讨毌丘俭时奉命统军。'],
      ['guanqiujian','caorui',3,'draft','曹叡时期赐爵领郡、征辽东的任职倾向。'],
      ['guanqiujian','caofang',3.5,'draft','正始以后镇守淮南，起兵以魏室为名。'],
      ['zhugedan','caorui',2.5,'draft','曹叡时期的任职倾向初稿。'],
      ['zhugedan','caofang',3.5,'draft','淮南起兵保魏室，倾向指向曹芳而非司马氏。'],
      ['heyan','cao',2.5,'draft','曹操抚养、尚主形成的亲近经历，不等同曹氏血脉。'],
      ['heyan','caorui',2,'draft','曹叡恶其浮虚、不授实任的弱倾向。'],
      ['heyan','caofang',2.5,'draft','曹爽辅政时期被引揽的任职倾向。'],
      ['huanfan','caorui',2.5,'draft','曹叡时期的任职倾向初稿。'],
      ['huanfan','caofang',3,'draft','曹爽辅政时掌中兵、号智囊的任职倾向。'],
      ['wangchang','caopi',2.5,'draft','曹丕时期察举入仕的任职倾向。'],
      ['wangchang','caorui',2.5,'draft','曹叡时期荆豫刺史的任职倾向。'],
      ['wangchang','caofang',2.5,'draft','正始时期进号征南将军的任职倾向。'],
      ['xumiao','cao',2.5,'draft','曹操时期仕魏的任职倾向初稿。'],
      ['xumiao','caorui',2.5,'draft','曹叡时期守凉的任职倾向。'],
      ['xumiao','caofang',2.5,'draft','正始时期的任职倾向。'],
      ['xinxianying','caorui',2,'draft','曹叡时期的家族经历初稿，不据史实评断设强倾向。'],
      ['xinxianying','caofang',2.5,'draft','正始年间为弟辛敞析曹爽成败的任职背景。'],
      ['xinxianying','sima',2,'draft','识司马氏必得势但诫以尽人臣之分的弱倾向。'],
      ['simafu','caopi',3,'draft','五官将文学旧臣的任职倾向。'],
      ['simafu','caorui',2.5,'draft','曹叡时期的任职倾向。'],
      ['simafu','caofang',2.5,'draft','正始时期的任职倾向。'],
      ['simafu','sima',2,'draft','兄弟之亲而自守魏臣分际，取低于魏方的倾向。'],
      ['huoyi','liushan',3.5,'draft','蜀汉边郡守将，守节不先降的任职倾向。'],
      ['qiaozhou','liushan',3,'draft','以经学仕蜀、劝刘禅降魏的任职倾向初稿。'],
      ['zongyu','liu',2.5,'draft','入蜀后先主时期的任职倾向。'],
      ['zongyu','liushan',3.5,'draft','后主时期使吴不辱使命的重臣倾向。'],
      ['dongjue','liushan',3,'draft','丞相府旧吏、后为尚书令的任职倾向。'],
      ['fanjian','liushan',3,'draft','侍中、尚书令数次使吴的任职倾向。'],
      ['huangchong','liushan',3,'draft','诸葛瞻副将、劝据险而守的任职倾向。'],
      ['zhangshao','liu',2,'draft','随张飞入蜀的早期经历，不推定亲疏。'],
      ['zhangshao','liushan',2.5,'draft','嗣侯任职的倾向初稿；奉使赴曹不转为对魏方偏好。'],
      ['liuyin','liu',2.5,'draft','先主时期入蜀任职的倾向。'],
      ['liuyin','liushan',3,'draft','蜀汉后期统兵的任职倾向。'],
      ['mazhong','liu',3,'draft','先主时期受任、诸葛亮称其能的任职倾向。'],
      ['mazhong','liushan',3.5,'draft','庲降都督、蜀中称良将的后主时期倾向。']
    ])lord(...edge);
    // Directed personal relations: target -> recruiter. No implied reciprocity or transitivity.
    const personal={};
    function relation(target,envoy,coefficient,source,note){(personal[target]??={})[envoy]={coefficient,source,note};}
    function mutual(a,b,coefficient,source,note){relation(a,b,coefficient,source,note);relation(b,a,coefficient,source,note);}
    mutual('taishici','sunce',2,'sgz49','知遇与守信关系；只采用礼遇之后的形象，不因早期交战设置永久仇恨。');
    mutual('taishici','kongrong',2,'sgz49','赡母、赴难、赏识形成恩义；双向显式配置，不能传递到孔融全体部属。');
    mutual('liu','guan',2,'sgz36','关系亲厚；数值为设计，正史不等同演义桃园结义细节。');
    mutual('liu','zhang',2,'sgz36','长期亲厚；数值为游戏设计。');
    mutual('guan','zhang',2,'sgz36','亲密伙伴；两方向均显式配置。');
    mutual('cao','xia',2,'sgz09','关系亲近；用于使者加成，不等于势力归属。');
    mutual('sunce','zhou',2,'sgz54','早年友善、情谊深厚；数值为设计。');
    mutual('zhuge','xu',1.5,'sgz35','相识与举荐关系，作为推荐使者的加成。');
    mutual('guan','zhangliao',1.5,'sgz36','交往及劝说记载；无法跳过对君主的硬拒绝。');
    relation('machao','cao',0,'user','马超拒绝曹操本人劝说；不自动反向生成曹操厌恶马超。');
    relation('jiangwei','zhuge',2,'novel93','诸葛亮招纳姜维的关键关系；不转嫁成刘备私人关系。');
    relation('yanyan','zhang',2,'novel63','张飞礼遇是转变关键；使者加成不代表所有蜀将都与严颜亲近。');
    relation('xu','cao',.5,'novel37','演义形象下曹操亲自劝说亦有障碍，但不等于硬拒绝。');
    relation('chengong','cao',.25,'novel19','决裂后对曹操本人低接受度。');
    mutual('zhuge','huangyueying',2,'sgz35','依据诸葛亮与黄氏婚姻；黄月英沿用游戏人物名，不将该名字冒充正史记载。');
    mutual('guan','guanping',2,'design','父子关系的游戏加成；正史亲子与演义义子表达不同，关系档一致。');
    mutual('zhang','zhangbao',2,'design','父子亲族关系加成，数值待平衡。');
    mutual('machao','mateng',2,'design','父子亲族关系加成，不能冲破目标对新君主的硬拒绝。');
    mutual('liu','liushan',2,'sgz33','父子关系，两个方向显式配置。');
    mutual('caopi','caorui',2,'sgz03','父子关系，两个方向显式配置。');
    mutual('zhuge','zhugejin',2,'sgz52','兄弟亲情不自动转移到各自所属势力。');
    mutual('lingcao','lingtong',2,'sgz55','父子关系；不向其他亲族传递仇恨。');
    mutual('guan','guanxing',2,'sgz36','父子关系。');
    mutual('guanxing','zhangbao',1.5,'novel81','演义结义关系，不冒充正史。');
    mutual('liu','jianyong',2,'sgz38','少有旧交，长期随从。');
    relation('liuzhang','jianyong',2,'sgz38','刘璋喜爱简雍且由其劝降；方向指向被招者刘璋。');
    relation('liubiao','sunqian',1.5,'sgz38','刘表对孙乾有所看重，作为出使加成。');
    relation('xusheng','jiangqin',1.5,'sgz55','蒋钦不记前嫌推荐徐盛，采用感服后的关系。');
    relation('jiangqin','xusheng',1.25,'sgz55','推荐其才，弱于徐盛感服方向。');
    relation('xuyou','shenpei',.5,'sgz06','家属被收治后的不满，采用奔曹阶段，不扩展到袁氏全员。');
    relation('xuyou','cao',1.5,'sgz06','采用奔曹献计、获得礼遇的阶段。');
    mutual('liru','dongzhuo',2,'novel3','演义谋主与姻亲关系。');
    relation('wangyun','dongzhuo',.1,'novel9','谋诛董卓的典型形象；低意愿而非用户指定的永久0。');
    mutual('wangyun','lvbu',1.5,'sgz07','合作诛董的阶段关系，不代表终身忠诚。');
    // Explicit phase choices, only for pure previews. Nothing advances these phases in the game.
    const phases=[
      ...['lijue','guosi'].flatMap(target=>[
        {id:target+'-liang-allied',kind:'personal',target,other:target==='lijue'?'guosi':'lijue',coefficient:1.5,source:'sgz06',note:'合兵攻长安阶段；与同方向反目阶段互斥。'},
        {id:target+'-liang-feud',kind:'personal',target,other:target==='lijue'?'guosi':'lijue',coefficient:.25,source:'sgz06',note:'反目交战阶段；默认不指定时中立，不永久固定为死敌。'}
      ]),
      {id:'lingtong-feud',kind:'personal',target:'lingtong',other:'ganning',coefficient:.25,source:'novel68',note:'和解前的杀父之仇；不推定甘宁也同等厌恶凌统。'},
      {id:'lingtong-reconciled',kind:'personal',target:'lingtong',other:'ganning',coefficient:1.5,source:'novel68',note:'甘宁相救后和解；与仇怨阶段互斥。'},
    ];
    return {identities,byId,leaders,sources,recruitmentConfig,profiles,personal,phases};
  }
  if(typeof module!=='undefined')module.exports=build;root.HeroRelationshipData=build;
})(typeof globalThis!=='undefined'?globalThis:this);
