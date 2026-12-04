(function(root){
  'use strict';
  // 名称目录：ID 由槽位和名称组成，已发布的名称与 ID 应保持稳定。
  // 四维及已设计的普通兵器、坐骑和宝物效果已接入；获取途径和初始归属尚未实装。
  const names={
    weapon:[
      '青龙偃月刀','丈八蛇矛','方天画戟','双铁戟','铁脊蛇矛','三尖刀','凤嘴刀','眉尖刀','大杆刀','大刀',
      '倚天剑','青釭剑','雌雄双股剑','七星宝刀','古锭刀','斩蛇剑','干将','莫邪','百辟刀','吴钩',
      '环首刀','锯齿刀','神刀','太阿剑','龙渊剑','湛卢剑','鱼肠剑','巨阙剑','纯钧剑',
      '胜邪剑','工布剑','承影剑','含光剑','宵练剑','辘轳剑','定秦剑','思召剑','飞景剑','流采剑','华铤剑',
      '青冥剑','白虹剑','紫电剑','辟邪剑','流星剑','百里剑','步光剑','七星剑','圣者宝剑','铜雀剑',
      '枣木槊','金马槊','三丈矛','虎头湛金枪','龙胆亮银枪','钩镰枪','梨花枪','铁枪','长矛','短矛',
      '大戟','短戟','手戟','画戟','双戟','蚩尤斧','开山斧','大斧','宣花斧','铁斧',
      '铁鞭','双鞭','铁锁','铁蒺藜骨朵','蒺藜棒','流星锤','铁瓜锤','铁锤','铜锤','飞锤',
      '飞刀','袖箭','梅花袖箭','没羽箭','养由基弓','李广弓','宝雕弓','东胡飞弓','貊弓','檀弓',
      '吕布之弓','麒麟弓','强弩','连弩','诸葛连弩','羽扇','白羽扇','芭蕉扇','五火神焰扇','金火罐炮','飞戟','狼牙棒'
    ],
    mount:[
      '赤兔马','的卢','绝影','爪黄飞电','白龙','大宛马','果下马','白马','凉州马','四轮车',
      '乌骓','骅骝','骐骥','赤骥','盗骊','白义','逾轮','山子','渠黄',
      '绿耳','青骓','黄骠马','乌云踏雪','照夜玉狮子','汗血宝马','西凉马','幽州马','青海骢','白鹄','紫骍',
      '惊帆','黄耳','豹月乌','白鹘','快航','青骢马','花鬃马','白象'
    ],
    treasure:[
      '传国玉玺','铜雀','白羽扇','羽扇','诸葛巾','鹤氅','青囊书','太平清领道','太平要术','遁甲天书',
      '孙子兵法','六韬','三略','司马法','吴子','孙膑兵法','尉缭子','魏公子兵法','孟德新书','兵法二十四篇',
      '韩非子','管子','商君书','晏子春秋','周书阴符','四民月令','盐铁论','春秋左氏传','史记','汉书',
      '战国策','吕氏春秋','吴越春秋','列女传','淮南子','老子','庄子','论语','诗经','尚书',
      '易经','礼记','论语集解','典论','博弈论','时要论','治论','辨道论','乾象历注','孝经传',
      '仇国论','伤寒杂病论','山海经','西蜀地形图','平蛮指掌图','大克鼎','毛公鼎','大盂鼎','饕餮纹鼎','涂漆鼎',
      '鎏金博山炉','加彩博山炉','青铜博山炉','神兽砚','长信宫灯','牛灯','青釉谷仓罐','青龙宝玉','朱雀宝玉','白虎宝玉',
      '玄武宝玉','风神盾','白银盾','镜铠','黄金铠','连环铠','白银铠','皮甲','札甲','鳞甲','筒袖铠','铁甲','铜甲','龙鳞铠','飞龙道袍','漆黑道袍',
      '凤凰羽衣','铁盔','风车轮','豆袋','古琴','焦尾琴','玉笛','铜镜','玉佩','兵符',
      '虎符','节钺','将印','金印紫绶','和氏璧','夜明珠','珊瑚树','翡翠屏风','琉璃盏','七星灯',
      '洛神赋','出师表','隆中对','黄帝内经','神农本草经','周易参同契','春秋','墨子','荀子',
      '孟子','孝经','周礼','仪礼','国语','九章算术','周髀算经','司南','浑天仪',
      '黑光铠','明光铠','两当铠','环锁铠','八阵图','木牛流马','行商白衣','红锦战袍','白银狮子盔','八宝夜明铠','吞天麒麟甲'
    ]
  };
  // 偏神话、法宝与夸张幻想的名称独立展示；不改变装备槽位和既有 ID。
  const fantasyIds=Object.freeze([
    'weapon_干将','weapon_莫邪','weapon_承影剑','weapon_含光剑','weapon_宵练剑','weapon_圣者宝剑','weapon_蚩尤斧',
    'weapon_麒麟弓','weapon_芭蕉扇','weapon_五火神焰扇','weapon_金火罐炮',
    'mount_赤骥','mount_盗骊','mount_白义','mount_逾轮','mount_山子','mount_渠黄','mount_绿耳','mount_照夜玉狮子',
    'treasure_遁甲天书','treasure_青龙宝玉','treasure_朱雀宝玉','treasure_白虎宝玉','treasure_玄武宝玉',
    'treasure_风神盾','treasure_龙鳞铠','treasure_飞龙道袍','treasure_凤凰羽衣','treasure_风车轮','treasure_七星灯','treasure_八宝夜明铠','treasure_吞天麒麟甲'
  ]);
  const fantasySet=new Set(fantasyIds);
  const implementedFantasy=new Set(['weapon_承影剑','weapon_圣者宝剑','weapon_蚩尤斧','weapon_麒麟弓','treasure_青龙宝玉',
    'weapon_干将','weapon_莫邪','weapon_含光剑','weapon_芭蕉扇','weapon_宵练剑','weapon_五火神焰扇','weapon_金火罐炮','treasure_朱雀宝玉','treasure_七星灯','treasure_风车轮','treasure_凤凰羽衣','treasure_飞龙道袍','treasure_风神盾','treasure_龙鳞铠','treasure_遁甲天书','treasure_白虎宝玉','treasure_玄武宝玉',
    'mount_赤骥','mount_盗骊','mount_白义','mount_逾轮','mount_山子','mount_渠黄','mount_绿耳','mount_照夜玉狮子','treasure_八宝夜明铠','treasure_吞天麒麟甲']);
  // 兵器以武力为主，多数坐骑无四维加成，少数名马提供少量加成。
  const bonuses=Object.create(null);
  function assign(slot,list,attributes){for(const name of list.split(' ')){const id=slot+'_'+name;if(bonuses[id])throw Error('装备属性重复：'+id);bonuses[id]=Object.freeze({...attributes});}}
  assign('weapon','方天画戟',{might:10});
  assign('weapon','青龙偃月刀 倚天剑',{might:7,command:1});
  assign('weapon','丈八蛇矛 青釭剑',{might:7});
  assign('weapon','雌雄双股剑 古锭刀 虎头湛金枪',{might:6,command:1});
  assign('weapon','七星宝刀',{might:6,intelligence:1});
  assign('weapon','斩蛇剑 龙胆亮银枪',{might:6,command:1});
  assign('weapon','双铁戟',{might:6});
  assign('weapon','枣木槊 铁脊蛇矛',{might:5,command:1});
  assign('weapon','诸葛连弩',{might:5,intelligence:2});
  assign('weapon','太阿剑 李广弓',{might:5,command:1});
  assign('weapon','龙渊剑 湛卢剑 巨阙剑 纯钧剑 养由基弓 吕布之弓',{might:5});
  assign('weapon','定秦剑 三尖刀 金马槊',{might:4,command:1});
  assign('weapon','七星剑',{might:4,intelligence:1});
  assign('weapon','鱼肠剑 胜邪剑 工布剑 思召剑 青冥剑 白虹剑 紫电剑 辟邪剑 流星剑 钩镰枪 梨花枪 画戟 双戟 开山斧 双鞭 流星锤 宝雕弓',{might:4});
  assign('weapon','铁蒺藜骨朵',{might:4});
  assign('weapon','百辟刀',{might:3,politics:1});
  assign('weapon','神刀',{might:3,intelligence:1});
  assign('weapon','辘轳剑 飞景剑 流采剑 华铤剑 百里剑 步光剑 铜雀剑 凤嘴刀 眉尖刀 三丈矛 大戟 宣花斧 铁鞭 蒺藜棒 铁瓜锤 梅花袖箭 没羽箭 东胡飞弓 连弩',{might:3});
  assign('weapon','吴钩 锯齿刀 大杆刀 铁枪 短戟 手戟 大斧 铁锁 飞锤 飞刀 袖箭 貊弓 檀弓 强弩 飞戟 狼牙棒',{might:2});
  assign('weapon','环首刀 大刀 长矛 短矛 铁斧 铁锤 铜锤',{might:1});
  assign('weapon','羽扇 白羽扇',{intelligence:4});
  assign('mount','赤兔马',{might:2,command:1});
  assign('mount','白龙',{might:1,command:1});
  assign('mount','绝影 乌骓',{might:1});
  assign('mount','的卢 爪黄飞电 骅骝 惊帆 紫骍',{command:1});
  assign('mount','四轮车',{command:1,intelligence:1});
  assign('mount','汗血宝马',{might:1});
  assign('mount','骐骥',{command:1});
  assign('mount','大宛马 果下马 白马 凉州马 青骓 黄骠马 乌云踏雪 西凉马 幽州马 青海骢 白鹄 黄耳 豹月乌 白鹘 快航 青骢马 花鬃马',{});
  assign('mount','白象',{command:1});
  assign('treasure','传国玉玺',{command:5,politics:10});
  assign('treasure','孙子兵法',{command:4,intelligence:4});
  assign('treasure','六韬 三略 兵法二十四篇 八阵图',{command:3,intelligence:3});
  assign('treasure','孙膑兵法',{command:4,intelligence:3});
  assign('treasure','孟德新书 魏公子兵法',{command:3,intelligence:1});
  assign('treasure','司马法 吴子',{command:2,intelligence:2});
  assign('treasure','尉缭子',{command:3,intelligence:2});
  assign('treasure','西蜀地形图 平蛮指掌图',{command:2,intelligence:2});
  assign('treasure','兵符 虎符',{command:2});
  assign('treasure','节钺 将印',{command:2,politics:1});
  assign('treasure','白羽扇',{intelligence:4,command:1});
  assign('treasure','诸葛巾',{intelligence:4,politics:1});
  assign('treasure','隆中对',{intelligence:4,politics:1});
  assign('treasure','墨子',{intelligence:3,command:1});
  assign('treasure','荀子 老子',{intelligence:3,politics:1});
  assign('treasure','青囊书 伤寒杂病论 黄帝内经 神农本草经 易经 庄子',{intelligence:3});
  assign('treasure','羽扇 鹤氅 太平清领道 淮南子 论语集解 博弈论 辨道论 乾象历注 山海经 周易参同契 九章算术 周髀算经 司南 浑天仪',{intelligence:2});
  assign('treasure','神兽砚 古琴 焦尾琴 玉笛 豆袋 漆黑道袍',{intelligence:1});
  assign('treasure','韩非子 管子 商君书',{politics:6,intelligence:1});
  assign('treasure','周礼',{politics:6});
  assign('treasure','尚书',{politics:5});
  assign('treasure','战国策',{politics:3,intelligence:2});
  assign('treasure','出师表',{politics:3,command:1});
  assign('treasure','春秋左氏传 史记 汉书',{politics:3,intelligence:1});
  assign('treasure','晏子春秋 论语 礼记 孟子',{politics:3});
  assign('treasure','四民月令 盐铁论 吕氏春秋 典论',{politics:2,intelligence:1});
  assign('treasure','周书阴符 吴越春秋 列女传 诗经 时要论 治论 孝经传 仇国论 春秋 孝经 仪礼 国语 金印紫绶',{politics:2});
  assign('treasure','铜雀 大克鼎 毛公鼎 大盂鼎 饕餮纹鼎 涂漆鼎 鎏金博山炉 加彩博山炉 青铜博山炉 长信宫灯 牛灯 青釉谷仓罐 铜镜 玉佩 和氏璧 夜明珠 珊瑚树 翡翠屏风 琉璃盏 洛神赋',{politics:1});
  assign('treasure','黄金铠 连环铠 黑光铠 明光铠',{might:1,command:1});
  assign('treasure','白银盾 镜铠 白银铠 铁盔 两当铠 环锁铠',{might:1});
  assign('treasure','皮甲 札甲 鳞甲 铁甲 铜甲',{might:1});
  assign('treasure','筒袖铠',{might:1,command:1});
  assign('treasure','行商白衣',{politics:2});
  assign('treasure','红锦战袍',{might:1});
  assign('treasure','白银狮子盔',{might:1,command:1});
  assign('treasure','太平要术',{command:2,intelligence:4,politics:2});
  assign('treasure','木牛流马',{});
  // 神话与幻想：四维生效；已接入的技能列于 implementedFantasy 和对应规则表。
  assign('weapon','干将 莫邪',{might:9});
  assign('weapon','承影剑',{might:10,command:3});
  assign('weapon','含光剑',{might:9,intelligence:3});
  assign('weapon','宵练剑',{might:9,command:2});
  assign('weapon','圣者宝剑',{might:8,intelligence:3,politics:2});
  assign('weapon','蚩尤斧',{might:10,command:2});
  assign('weapon','麒麟弓',{might:9,command:2});
  assign('weapon','芭蕉扇',{might:3,intelligence:6,command:2});
  assign('weapon','五火神焰扇',{might:4,intelligence:7,command:2});
  assign('weapon','金火罐炮',{command:3,intelligence:2});
  assign('mount','赤骥',{command:5});
  assign('mount','盗骊',{might:3,command:1});
  assign('mount','白义',{command:3,might:1});
  assign('mount','逾轮',{command:3,intelligence:1});
  assign('mount','山子',{might:2,command:2});
  assign('mount','渠黄',{command:3,politics:1});
  assign('mount','绿耳',{command:2,intelligence:2});
  assign('mount','照夜玉狮子',{might:3,command:2});
  assign('treasure','遁甲天书',{politics:10,command:3,intelligence:3});
  assign('treasure','青龙宝玉',{command:5,might:3});
  assign('treasure','朱雀宝玉',{intelligence:6,politics:2});
  assign('treasure','白虎宝玉',{might:7,command:1});
  assign('treasure','玄武宝玉',{command:5,politics:3});
  assign('treasure','风神盾',{command:4,might:2});
  assign('treasure','龙鳞铠',{might:4,command:3});
  assign('treasure','飞龙道袍',{intelligence:4,command:2});
  assign('treasure','凤凰羽衣',{intelligence:4,politics:2});
  assign('treasure','风车轮',{command:3,intelligence:2});
  assign('treasure','七星灯',{intelligence:5,politics:3});
  assign('treasure','八宝夜明铠',{command:3,intelligence:1});
  assign('treasure','吞天麒麟甲',{might:4,command:3});
  // 神话装备统一使用设计文本，未实装条目会在展示时标注。
  const hanguangDamageBonus=.15;
  const qilinChargePeriod=3,qilinChargeDamagePerStack=.6;
  const fantasyDescriptions=Object.freeze({
    "weapon_干将":"双剑共鸣：普攻命中留下阳印，冷却8秒；目标同时拥有阴阳印时消耗两印，造成25点真实伤害。印记持续至目标入城或覆灭。",
    "weapon_莫邪":"双剑共鸣：普攻命中留下阴印，冷却8秒；目标同时拥有阴阳印时消耗两印，造成25点真实伤害。印记持续至目标入城或覆灭。",
    "weapon_承影剑":"影：普攻命中敌军有20%概率施加剑影8秒，最多三层。攻击已有剑影的敌军时额外造成本次普攻伤害15%；叠满三层时消耗剑影，造成10加目标当前兵力10%的伤害。",
    "weapon_含光剑":`攻击处于混乱、恐慌、断粮、虚弱或威慑状态的敌军时，普攻伤害+${Math.round(hanguangDamageBonus*100)}个百分点，多个状态不叠加。破绽：攻击上述目标时记录一次破绽；累计3次后，下一次普攻清除破绽并使目标上述状态剩余时间翻倍。同一目标每10秒最多触发一次。`,
    "weapon_宵练剑":"夜袭：出征时本队获得隐匿；首次进入野战后的8秒内，第一次普攻造成300%伤害，命中使目标恐慌10秒。每次出征一次。",
    "weapon_圣者宝剑":"仁心护众：野战中同战场友军溃散时，本队接收其伤兵并恢复5点士气。每次出征一次，接收时立即将本次接收伤兵的30%转为可战兵，封疗阻止转化且不消耗次数；本队首次低于出征兵力50%时获得20个百分点普攻减伤，持续10秒。",
    "weapon_蚩尤斧":"浴血狂战：本场野战每损失出征兵力10%获得一层战意，最多4层；每层普攻伤害+6%，受到普攻伤害+2%。离开野战后清除，恢复兵力不倒扣战意。",
    "weapon_麒麟弓":`蓄势贯阵：持续野战每${qilinChargePeriod}秒积累1层蓄势，最多3层。蓄势是麒麟弓独立累计的层数。普攻暴击命中时消耗全部层数，每层额外造成该次暴击伤害的${Math.round(qilinChargeDamagePerStack*100)}%。离开野战后清空层数和计时。`,
    "weapon_芭蕉扇":"借风改势：攻击陷入燃烧的敌军后，将本次燃烧延长5秒，每场战斗触发一次。",
    "weapon_五火神焰扇":"五火连营：普攻或主动技能直接命中同场燃烧中的敌军时，对同场其他敌军中兵力最低的一队施加燃烧3秒；若已燃烧则延长3秒。冷却5秒。",
    "weapon_金火罐炮":"轰城震军：本队攻城时城防耐久贡献+30%、增伤+15个百分点；进入攻城时使城内守军「虚弱」和「易伤」各15秒。",
    "mount_赤骥":"千里奔袭：行军速度+14%；连续行军满15秒获得「奔袭」；下一次战斗开始时，前6秒普攻伤害+15%。进入战斗或到达目的地后消耗，每次出征最多一次。",
    "mount_盗骊":"夺隙：随军行军速度+12%；首次进入野战时，若本队当前兵力少于对方，普攻暴击率提高15个百分点，持续8秒。每次出征一次。",
    "mount_白义":"护主归阵：随军行军速度+10%；本队野战首次受到足以覆灭的伤害时，保留1名可战士兵，立刻撤退到最近的己方城市。每次出征一次（若无可达己方城市则覆灭）",
    "mount_逾轮":"翻山越岭：随军行军速度+13%；山地行军满10秒后，首次进入野战时获得「山行」，前6秒普攻减伤20%；离开山地或本次出征结束后清除准备状态。",
    "mount_山子":"本队在山地行军速度+12%；本队在山地野战时普攻减伤10%。",
    "mount_渠黄":"随军行军速度+9%；驻守己方普通城市时，本城征粮+10%。",
    "mount_绿耳":"随军行军速度+10%；本队新受到的混乱、怯战和恐慌持续时间减少25%。",
    "mount_照夜玉狮子":"夜照归途：随军行军速度+15%；本队首次因野战失败而撤退时，撤退阶段行军速度+25%，装备者本次常规受伤概率额外降低20%。每次出征一次。",
    "treasure_遁甲天书":"移祸：每场野战首次受到敌方施加的怯战、易伤、虚弱、混乱、恐慌或缴械时，取消该次状态，并对施加者施加同种状态与时间；来源不明时只取消状态。反弹状态不能再次触发移祸",
    "treasure_青龙宝玉":"龙行接援：进入野战时，该战场所有己军（包括自身）各获得「龙威」10秒：普攻伤害+25%，攻击的目标获得怯战10s。单队进入野战也触发，每次出征一次。",
    "treasure_朱雀宝玉":"燎原：接战时立即使当前目标燃烧3秒，此后每持续作战6秒再次施加3秒燃烧。野战中若还有其他未燃烧的敌军，使其中兵力最高的一支额外燃烧3秒，扩散冷却6秒。",
    "treasure_白虎宝玉":"虎视：野战或攻城时，每3秒给目标施加一层虎视，最多5层。每层使目标暴击率和暴击伤害减少5个百分点（暴击伤害最低100%）。自身普攻带有虎视的目标时，每层提高4个百分点暴击率、6个百分点暴击伤害及3%普攻伤害。目标脱战后清除。",
    "treasure_玄武宝玉":"固守不移：装备者驻守城市或关口时，城防耐久下降速度减少50%，守军普攻减伤20%；野战时本队普攻减伤增加15个百分点。",
    "treasure_风神盾":"本队普攻减伤10%，兵力每次低于80%，50%，30%分别获得10%当前兵力+10/15/25的护盾",
    "treasure_龙鳞铠":"本队普攻减伤15%；装备者常规受伤概率降低60%，移动速度下降10%，兵力低于20%时，立刻恢复40%的伤兵",
    "treasure_飞龙道袍":"夺气化势：随军时，本队普攻暴击率提高10个百分点。每次普攻暴击获得一层龙势，最多3层；满层消耗全部层数，本队恢复5点士气，对方降低7点士气，下一次普攻额外造成120%的伤害。",
    "treasure_凤凰羽衣":"涅槃：每次大于200人的出征部队溃灭时，清除自身所有状态与部队伤兵，立即获得150名可战兵，并在接下来的10秒内获得100%的增伤和50%的普攻闪避，每次出征限一次",
    "treasure_风车轮":"本队行军速度+10%，出征不受任何地形减益",
    "treasure_七星灯":"随军时，本队伤兵转化率提高10个百分点。续命：野战首次受到足以覆灭的伤害时保留1名可战士兵，进入7秒的无敌（完全免疫伤害），期间若其他己方部队加入同场战斗，则解除无敌并恢复本队70%的伤兵。成功恢复后获得60%的普攻格挡，持续10秒；若援军未到，时间结束后正常覆灭。每次出征一次",
    "treasure_八宝夜明铠":"八光轮转：受到普攻或主动技能伤害时获得一层宝光，每2秒最多一层，最多8层；满层后消耗全部宝光，获得相当于当前兵力10%的护盾（最多吸收60点伤害），并获得持续8秒的15个百分点免伤。脱战清零。",
    "treasure_吞天麒麟甲":"吞噬：造成伤害时，将其20%记录为吞噬，累计上限100；每累计作战10秒，消耗记录值的50%转化为护盾。入城或覆灭时吞噬清零。"
  });
  // 玩家提供的武器技能文本，具体生效规则见下方 weaponRules。
  const weaponDescriptions=Object.freeze({
  "羽扇": "暴击率+5个百分点；诸葛亮装备时，暴击伤害+10个百分点，智力额外+1（替换通用效果）。",
  "白羽扇": "暴击率+5个百分点；诸葛亮装备时，暴击伤害+10个百分点，智力额外+1（替换通用效果）。",
  "青龙偃月刀": "普攻伤害+7%；关羽装备时替换为「武圣」的武力攻击贡献由1.8倍提高至2.5倍。",
  "丈八蛇矛": "本队首次接战获得5秒「激昂」，每次出征一次；张飞装备时改为首次接战获得「激昂」8秒（替换通用效果）",
  "方天画戟": "本队野战普攻伤害+5%，免疫「缴械」，对有护盾的目标造成额外的15%伤害；吕布装备时，「飞将」普攻伤害加成提高10个百分点，武力值额外+2（替换通用效果）",
  "双铁戟": "主将或副将随军时暴击率+8%；典韦装备时，血战的15s内普攻命中的直接兵损加两个百分点（替换通用效果）",
  "铁脊蛇矛": "本队普攻减伤4%；程普装备时，「三朝宿将」保护的部队普攻减伤提高5个百分点（替换通用效果）。",
  "三尖刀": "本队野战时普攻减伤3%；纪灵装备时提高至7%（替换通用效果）。",
  "凤嘴刀": "弓兵占比至少20%时，本队野战普攻伤害+4%；黄忠装备时，提高「神弓」直接兵损比例5个百分点（替换通用效果）。",
  "眉尖刀": "本队攻城时，对城防耐久贡献+5%。",
  "倚天剑": "君主装备时，本势力普通城市税收+3%，曹操装备时，主将出征时获得5%的免伤",
  "青釭剑": "普通攻击忽略目标盾兵提供减伤的50%，若目标有护盾，则造成1.5倍伤害",
  "雌雄双股剑": "主将随军时，普攻减伤+5%；刘备装备时提高至15%（替换通用效果）。",
  "七星宝刀": "本队野战中普攻伤害+3%；若目标已受缴械或混乱或恐慌，改为+6%，不叠加",
  "古锭刀": "野战普通攻击伤害+5%；孙坚装备时，江东猛虎可触发两次，伤将判定概率提高5个百分点",
  "斩蛇剑": "君主装备时，本势力普通城市民心自然恢复速度+10%，",
  "百辟刀": "驻守己方普通城市时，税收+5%。",
  "吴钩": "本队在水路行军，行军速度+10%。",
  "神刀": "本队攻击城池时，额外造成6%的伤害",
  "太阿剑": "主将随军时，普通攻击暴击概率增加5个百分点。",
  "龙渊剑": "主将随军时，本队受到普通攻击伤害减少3%。",
  "湛卢剑": "驻守己方普通城市时，民心自然恢复速度+5%。",
  "鱼肠剑": "野战时普通攻击伤害+5%。",
  "巨阙剑": "本队攻城时，城防耐久贡献+5%。",
  "纯钧剑": "本队普通攻击暴击概率+2个百分点。",
  "胜邪剑": "本队受混乱和恐慌状态的持续时间减少30%，已有状态不追溯。",
  "工布剑": "本队在平原野战时，普攻减伤4%。",
  "辘轳剑": "受到普通攻击伤害减少3%。",
  "定秦剑": "担任君主时，本势力普通城市征兵速度+4%。",
  "思召剑": "随军时，本队行军速度+4%。",
  "飞景剑": "本队行军速度+4%；曹丕装备时，行军速度+7%（替换通用效果）。",
  "青冥剑": "本队在山地野战时，普攻减伤4%。",
  "白虹剑": "本队行军速度+4%。",
  "紫电剑": "本队普通攻击暴击概率+5个百分点。",
  "辟邪剑": "本队新受到的混乱和恐慌和威慑持续时间减少20%。",
  "流星剑": "本队行军速度+5%。",
  "百里剑": "本队行军速度+3%。",
  "步光剑": "担任内政官时，本城税收+4%。",
  "七星剑": "本队受到普通攻击伤害减少5%。",
  "铜雀剑": "担任内政官时，本城税收+3%。",
  "枣木槊": "骑兵占比至少20%时，本队平原行军速度+5%，普攻伤害+3个百分点。",
  "金马槊": "骑兵占比至少20%时，本队首次骑兵冲撞的额外伤害+20%。",
  "三丈矛": "本队首次进入野战获得5秒「迎击」；每次出征一次。",
  "虎头湛金枪": "骑兵占比至少20%时，本队首次骑兵冲撞的额外伤害+20%；马超装备时提高至40%（替换通用效果）。",
  "龙胆亮银枪": "本队普攻减伤4%；赵云装备时，「龙胆」可战兵力首次低于出征人数的50%时额外获得20个百分点的免伤，持续10s（替换通用效果）。",
  "钩镰枪": "本队盾兵占比至少15%时，受到骑兵冲撞额外伤害减少30%",
  "梨花枪": "本队首次进入野战获得5秒「迎击」；每次出征一次",
  "大戟": "本队攻城时，城防耐久贡献+3%",
  "画戟": "主将随军时，本队普攻减伤3%。",
  "双戟": "本队普攻减伤3%",
  "开山斧": "本队攻城时，获得5%增伤；徐晃装备时提高至10%（替换通用效果）。",
  "宣花斧": "本队攻城时，城防耐久贡献+3%。",
  "铁鞭": "本队普攻减伤3%；黄盖装备时，「火舟突阵」的冷却减少20s（替换通用效果）",
  "双鞭": "本队普攻减伤3%",
  "铁蒺藜骨朵": "本队野战普攻增伤5%。",
  "蒺藜棒": "本队野战普攻减伤3%",
  "流星锤": "本队首次进入野战获得5秒「奋战」；每次出征一次",
  "铁瓜锤": "本队攻城时城防耐久贡献+3%",
  "飞刀": "本队首次进入野战时对当前目标施加「虚弱」3秒；每次出征一次。祝融装备时，本队首次进入野战时对当前目标造成自身武力30%的伤害，每次出征一次，（替换通用效果）",
  "梅花袖箭": "本队首次进入野战时对当前目标施加「缴械」2秒；每次出征一次。",
  "没羽箭": "弓兵占比至少20%时，本队普通攻击暴击概率+3个百分点。",
  "养由基弓": "本队普通攻击暴击概率+6个百分点。",
  "李广弓": "本队普通攻击暴击伤害+10个百分点，若弓兵占比至少20%时，本队普通攻击暴击概率+3个百分点",
  "宝雕弓": "弓兵占比至少20%时，本队普通攻击暴击概率+5个百分点。",
  "吕布之弓": "本队野战普通攻击暴击概率+5个百分点，普攻伤害+2个百分点",
  "诸葛连弩": "弓兵占比至少20%时，本队普通攻击伤害+6%，暴击概率+5个百分点"
});
  const mountDescriptions=Object.freeze({
    '青骢马':'随军行军速度+5%。',
    '花鬃马':'随军行军速度+4%；装备者常规受伤概率降低10%。',
    '白象':'行军速度-5%；担任主将时，本队首次进入野战获得20点护盾，每次出征一次。',
    '赤兔马':'随军行军速度+10%；关羽装备时，「武圣」普攻对目标的武力差增伤上限提高5个百分点。吕布装备时，受伤概率-50%',
    '的卢':'随军行军速度+7%；刘备装备时，本队获得普攻减伤6%',
    '绝影':'随军行军速度+7%；曹操装备时，本队普攻减伤5%',
    '爪黄飞电':'随军行军速度+8%；曹操装备时，本队行军速度再+五个百分点',
    '白龙':'随军行军速度+6%',
    '大宛马':'随军行军速度+5%。',
    '果下马':'随军行军速度+3%。',
    '凉州马':'本队在平原行军速度+4%',
    '四轮车':'担任内政官时，本城征粮+5%，诸葛亮装备时，统帅提供的减伤额外获得5个百分点',
    '乌骓':'随军行军速度+7%',
    '骅骝':'随军行军速度+6%。',
    '骐骥':'随军行军速度+5%。',
    '青骓':'随军行军速度+3%。',
    '乌云踏雪':'随军行军速度+4%。',
    '汗血宝马':'随军行军速度+5%。',
    '西凉马':'骑兵占比至少20%时，平原行军速度+3%。',
    '幽州马':'骑兵占比至少20%时，平原行军速度+3%。',
    '青海骢':'随军行军速度+2%。',
    '白鹄':'随军行军速度+5%；曹洪装备时，本队普攻减伤4%',
    '惊帆':'本队行军速度+6%；曹真装备时行军速度再+2%',
    '黄耳':'本队行军速度+5%。',
    '豹月乌':'本队行军速度+5%；张飞装备时，本队普攻伤害+5%',
    '白鹘':'本队行军速度+5%。',
    '快航':'本队行军速度+3%。孙权装备时，获得5个百分点的免伤',
    '紫骍':'本队行军速度+5%；曹丕装备时，本队行军速度再加两个百分点'
  });
  // 普通宝物技能说明；神话与幻想的技能文本另行登记。
  const treasureDescriptions=Object.freeze({
  "行商白衣": "担任内政官时，本城税收+4%；吕蒙装备且担任主将时，每场野战开始时本队暴击伤害额外提高15个百分点，持续10秒。",
  "红锦战袍": "本队首次进入野战时获得3秒「激昂」，每次出征一次。",
  "白银狮子盔": "装备者常规受伤概率降低20%。",
  "传国玉玺": "担任君主时，本势力普通城市民心自然恢复速度+10%，全势力城市征兵速度+5%",
  "铜雀": "担任内政官时，本城税收+3%。",
  "诸葛巾": "担任内政官时，本城征粮+6%；诸葛亮装备时，本城征粮+12%（替换通用效果）",
  "鹤氅": "担任主将时，本队受到技能伤害减少5%，获得两个百分点的免伤",
  "青囊书": "驻守普通城市时，本城伤兵或驻扎时伤兵恢复速度+5%；华佗装备时，本城伤兵或驻扎时伤兵恢复速度+20%（替换通用效果）",
  "太平清领道": "驻守普通城市时，本城民心自然恢复速度+6%，作为主将出征时，伤兵转化率+8个百分点",
  "太平要术": "作为主将出征时，伤兵转化率+10个百分点；张角装备时，额外获得技能：作为主将出征时立即增加30可战斗兵力（不超过领兵上限），每次出征限一次。",
  "孙子兵法": "担任主将时，本队野战普攻伤害+5%。",
  "六韬": "担任主将时，本队普攻减伤5%。",
  "三略": "随军时，本队行军速度+2%；担任主将时，本队普攻减伤2%，普攻伤害+2%。",
  "孙膑兵法": "担任主将时，本队普攻暴击率+5个百分点，出征时获得20点护盾。",
  "尉缭子": "担任主将出征时获得20点护盾。",
  "魏公子兵法": "担任主将出征时获得15点护盾。",
  "孟德新书": "担任主将时，本队普攻伤害+3%；曹操装备时，本队普攻伤害+6%（替换通用效果）",
  "兵法二十四篇": "随军时，本队行军速度+3%，免伤加一个百分点；诸葛亮装备时，本队行军速度+6%（替换通用效果）",
  "韩非子": "担任内政官时，本城税收+5%。",
  "管子": "担任内政官时，本城征粮+5%。",
  "商君书": "担任内政官时，本城征兵速度+10%。",
  "四民月令": "担任内政官时，本城征粮+7%。",
  "盐铁论": "担任内政官时，本城税收+5%。",
  "春秋左氏传": "担任内政官时，本城民心自然恢复速度+8%。",
  "战国策": "担任主将时，本队最终伤害+4%。",
  "论语集解": "担任内政官时，本城民心自然恢复速度+5%；何晏装备时，本城民心自然恢复速度+15%（替换通用效果）。",
  "典论": "担任内政官时，本城税收+5%；曹丕装备时，本城税收+10%（替换通用效果）。",
  "伤寒杂病论": "驻守普通城市时，本城伤兵恢复速度+15%。",
  "西蜀地形图": "本队在山地行军速度+6%。",
  "平蛮指掌图": "本队在山地行军速度+6%。",
  "白银盾": "本队普攻减伤3%。",
  "镜铠": "本队普攻减伤4%；装备者常规受伤概率降低25%。",
  "黄金铠": "本队普攻减伤5%；装备者常规受伤概率降低30%。",
  "连环铠": "本队受到技能伤害减少2%，每战斗8秒获得10点护盾，脱战计时清零；装备者常规受伤概率降低35%。",
  "白银铠": "本队普攻减伤3%；装备者常规受伤概率降低15%。",
  "札甲": "本队普攻减伤2%。",
  "鳞甲": "本队普攻减伤1%。",
  "筒袖铠": "每战斗5秒获得10点护盾，脱战计时清零；装备者常规受伤概率降低15%。",
  "铁盔": "装备者常规受伤概率降低10%。",
  "兵符": "担任主将时，本队行军速度+5%，带兵上限+50",
  "虎符": "担任主将时，本队行军速度+5%，带兵上限+70",
  "节钺": "担任内政官时，本城征兵速度+5%，出征时作为主将时带兵上限+50",
  "将印": "担任主将时，本队普攻减伤3%，带兵上限+100",
  "洛神赋": "担任内政官时，本城民心自然恢复速度+10%；曹植装备时，本城民心自然恢复速度+15%，民心不会降至40以下（替换通用效果）。",
  "出师表": "作为主将出征时，士气+5，获得30点护盾；诸葛亮装备时，士气改为+10（替换通用效果）。",
  "隆中对": "担任内政官时，本城税收+5%；诸葛亮装备时，本城税收+12%（替换通用效果）。",
  "黄帝内经": "驻守普通城市时，本城伤兵恢复速度+5%，",
  "神农本草经": "驻守普通城市时，本城伤兵恢复速度+2%，作为主将出征时，伤兵转化率+10个百分点",
  "春秋": "关羽装备时，智力+5",
  "墨子": "作为内政官时，本城城防恢复速度+25%",
  "九章算术": "担任内政官时，本城税收+4%。",
  "司南": "随军时，本队行军速度+6%。",
  "黑光铠": "本队普攻减伤2%；每战斗5秒获得8点护盾，脱战计时清零；装备者常规受伤概率降低20%。",
  "明光铠": "本队普攻减伤5%；装备者常规受伤概率降低25%。",
  "两当铠": "装备者常规受伤概率降低15%。",
  "环锁铠": "本队普攻减伤2%；装备者常规受伤概率降低30%。",
  "八阵图": "担任主将时，本队普攻减伤4%",
  "木牛流马": "随军时，本队驻扎粮草消耗减少30%，作为主将出征时，消耗粮草-20%"
});
  // 战局已接入的武器规则；未列出的说明仍仅供展示。
  const numeric=(hook,stat,value,when={},scope='officer',condition,operation='percent')=>({hook,scope,stat,operation,value,...(Object.keys(when).length?{when}:{}),...(condition?{condition}:{})});
  const normal={damageKind:['normal']},field={unitKind:['army'],battle:['field'],damageKind:['normal']},siege={unitKind:['army'],battle:['siege']};
  const army={unitKind:['army']},city={unitKind:['city'],siteKind:['city']};
  const atLeast=(field,value)=>({field,op:'gte',value});
  const firstBattle=(status,duration,when=army)=>({id:'firstBattle',scope:'officer',when,status,duration});
  const firstTarget=(status,duration)=>({...firstBattle(status,duration,{...army,battle:['field']}),target:'target'});
  const firstCharge=chargeBonus=>({id:'firstCharge',hook:'chargeHit',scope:'officer',when:{...army,battle:['field']},condition:atLeast('cavalryRatio',.2),chargeBonus});
  const weaponRules={
    '干将':{events:[{id:'seal',scope:'officer',hook:'afterDamage',when:army,target:'target',bladeSeal:'yang'}]},
    '莫邪':{events:[{id:'seal',scope:'officer',hook:'afterDamage',when:army,target:'target',bladeSeal:'yin'}]},
    '含光剑':{modifiers:[numeric('damage','damageDealt',hanguangDamageBonus,normal,'officer',atLeast('targetHanguangDisrupted',1))],events:[{id:'opening',scope:'officer',hook:'afterDamage',when:army,target:'target',bladeOpening:true}]},
    '芭蕉扇':{events:[{id:'extendBurn',hook:'afterDamage',scope:'officer',when:army,target:'target',burnExtension:5}]},
    '宵练剑':{events:[{id:'stealth',hook:'departure',scope:'officer',when:army,nightStealth:true},{id:'nightRaid',scope:'officer',when:{...army,battle:['field']},nightRaid:true}]},
    '五火神焰扇':{events:[{id:'spread',hook:'afterDamage',scope:'officer',when:army,target:'target',fireSpread:true}]},
    '金火罐炮':{modifiers:[numeric('siege','siegeContribution',.30,siege),numeric('damage','damageDealt',.15,{...siege,...normal}),numeric('skillDamage','damageDealt',.15,siege)],events:['weakness','vulnerable'].map(s=>({id:'siege_'+s,scope:'officer',when:{...siege,targetKind:['city']},siegeStatus:s,duration:15}))},
    '承影剑':{events:[{id:'shadow',scope:'officer',hook:'afterDamage',when:{...army,targetKind:['army']},target:'target',bladeShadow:true}]},
    '圣者宝剑':{modifiers:[numeric('casualty','acceptDefeatedWounded',1,army,'officer',atLeast('fieldCombat',1),'floor')],events:[{id:'rescueRecovery',hook:'casualty',scope:'officer',when:army,woundedTransferHealRatio:.3},{id:'halfGuard',hook:'condition',scope:'officer',when:army,condition:{field:'sortieTroopRatio',op:'lt',value:.5},duration:10,reductionBonus:.2}]},
    '蚩尤斧':{events:[{id:'fury',hook:'combatTime',scope:'officer',when:{...army,battle:['field']},battleFury:true}]},
    '麒麟弓':{events:[{id:'charge',hook:'combatTime',scope:'officer',when:{...army,battle:['field']},battleCharge:true,period:qilinChargePeriod,ratio:qilinChargeDamagePerStack}]},
    '白羽扇':{modifiers:[numeric('damage','criticalChance',.05,normal,'officer',undefined,'add')],exclusive:{heroId:'zhuge',attributes:{intelligence:1},modifiers:[numeric('damage','criticalDamage',.10,normal,'officer',undefined,'add')]}},
    '青龙偃月刀':{modifiers:[numeric('damage','damageDealt',.07,normal)],exclusive:{heroId:'guan',enhancements:[{skillId:'guan.wusheng',ruleId:'might',effectIndex:0,value:.7,optional:true}]}},
    '丈八蛇矛':{events:[firstBattle('inspired',5)],exclusive:{heroId:'zhang',events:[firstBattle('inspired',8)]}},
    '龙胆亮银枪':{modifiers:[numeric('damage','damageTaken',-.04,normal)],exclusive:{heroId:'zhao',events:[{id:'longdanGuard',hook:'condition',scope:'officer',when:army,condition:{field:'sortieTroopRatio',op:'lt',value:.5},duration:10,damageReduction:.20}]}},
    '金马槊':{events:[firstCharge(.20)]},
    '虎头湛金枪':{events:[firstCharge(.20)],exclusive:{heroId:'machao',events:[firstCharge(.40)]}},
    '方天画戟':{modifiers:[numeric('damage','damageDealt',.05,field),numeric('status','negativeImmunity',1,{...army,statusType:['disarm']},'officer',undefined,'add'),numeric('damage','shieldTargetMultiplier',.15,normal,'officer',atLeast('targetHasShield',1)),numeric('skillDamage','shieldTargetMultiplier',.15,army,'officer',atLeast('targetHasShield',1))],exclusive:{heroId:'lvbu',attributes:{might:2},enhancements:[{skillId:'lvbu.feijiang',ruleId:'attack',effectIndex:0,value:.10,optional:true}]}},
    '双铁戟':{modifiers:[numeric('damage','criticalChance',.08,{...army,...normal},'officer',undefined,'add')],exclusive:{heroId:'dianwei',enhancements:[{skillId:'dianwei.xuezhan',ruleId:'lowTroops',effectIndex:0,field:'commanderHitDamageRatio',value:.02,optional:true}]}},
    '铁脊蛇矛':{modifiers:[numeric('damage','damageTaken',-.04,normal)],exclusive:{heroId:'chengpu',enhancements:[{skillId:'chengpu.sanchaosujiang',ruleId:'guard',effectIndex:0,value:-.05,optional:true}]}},
    '三尖刀':{modifiers:[numeric('damage','damageTaken',-.03,field)],exclusive:{heroId:'jiling',modifiers:[numeric('damage','damageTaken',-.07,field)]}},
    '凤嘴刀':{modifiers:[numeric('damage','damageDealt',.04,field,'officer',atLeast('archerRatio',.20))],exclusive:{heroId:'huang',enhancements:[{skillId:'huang.shengong',ruleId:'shoot',effectIndex:0,field:'ratio',value:.05,optional:true}]}},
    '青釭剑':{modifiers:[numeric('damage','shieldReductionIgnore',.50,normal,'officer',undefined,'floor'),numeric('damage','shieldTargetMultiplier',.50,normal,'officer',atLeast('targetHasShield',1))]},
    '眉尖刀':{modifiers:[numeric('siege','siegeContribution',.05,siege)]},
    '倚天剑':{modifiers:[numeric('production','moneyProduction',.03,city,'faction',atLeast('sourceRuler',1))],exclusive:{heroId:'cao',modifiers:[numeric('damage','damageTaken',-.05,{...army,...normal},'commander'),numeric('loss','damageTaken',-.05,army,'commander')]}},
    '雌雄双股剑':{modifiers:[numeric('damage','damageTaken',-.05,{...army,...normal},'commander')],exclusive:{heroId:'liu',modifiers:[numeric('damage','damageTaken',-.15,{...army,...normal},'commander')]}},
    '七星宝刀':{modifiers:[numeric('damage','damageDealt',.03,field),numeric('damage','damageDealt',.03,field,'officer',atLeast('targetWeaponDisrupted',1))]},
    '古锭刀':{modifiers:[numeric('damage','damageDealt',.05,field)],exclusive:{heroId:'sunjian',modifiers:[numeric('attributes','injuryChanceBonus',.05,army,'officer',undefined,'add')]}},
    '百辟刀':{modifiers:[numeric('production','moneyProduction',.05,city,'resident')]},
    '吴钩':{modifiers:[numeric('movement','movementSpeed',.10,{...army,waterType:['river','greatRiver']})]},
    '神刀':{modifiers:[numeric('damage','damageDealt',.06,{...siege,...normal}),numeric('skillDamage','damageDealt',.06,siege)]},
    '太阿剑':{modifiers:[numeric('damage','criticalChance',.05,{...army,...normal},'commander',undefined,'add')]},
    '龙渊剑':{modifiers:[numeric('damage','damageTaken',-.03,{...army,...normal},'commander')]},
    '湛卢剑':{modifiers:[numeric('production','publicSupportRecovery',.05,city,'resident')]},
    '鱼肠剑':{modifiers:[numeric('damage','damageDealt',.05,field)]},
    '巨阙剑':{modifiers:[numeric('siege','siegeContribution',.05,siege)]},
    '纯钧剑':{modifiers:[numeric('damage','criticalChance',.02,normal,'officer',undefined,'add')]},
    '胜邪剑':{modifiers:[numeric('status','statusDurationFactor',-.30,{statusType:['confusion','panic']})]},
    '工布剑':{modifiers:[numeric('damage','damageTaken',-.04,{...field,terrainId:['plain']})]},
    '辘轳剑':{modifiers:[numeric('damage','damageTaken',-.03,normal)]},
    '定秦剑':{modifiers:[numeric('production','recruitment',.04,city,'faction',atLeast('sourceRuler',1))]},
    '斩蛇剑':{modifiers:[numeric('production','publicSupportRecovery',.10,city,'faction',atLeast('sourceRuler',1))]},
    '思召剑':{modifiers:[numeric('movement','movementSpeed',.04,army)]},
    '飞景剑':{modifiers:[numeric('movement','movementSpeed',.04,army)],exclusive:{heroId:'caopi',modifiers:[numeric('movement','movementSpeed',.07,army)]}},
    '青冥剑':{modifiers:[numeric('damage','damageTaken',-.04,{...field,terrainId:['mountain','gorge']})]},
    '白虹剑':{modifiers:[numeric('movement','movementSpeed',.04,army)]},
    '紫电剑':{modifiers:[numeric('damage','criticalChance',.05,normal,'officer',undefined,'add')]},
    '辟邪剑':{modifiers:[numeric('status','statusDurationFactor',-.20,{statusType:['confusion','panic','intimidation']})]},
    '流星剑':{modifiers:[numeric('movement','movementSpeed',.05,army)]},
    '百里剑':{modifiers:[numeric('movement','movementSpeed',.03,army)]},
    '步光剑':{modifiers:[numeric('production','moneyProduction',.04,city,'governor')]},
    '七星剑':{modifiers:[numeric('damage','damageTaken',-.05,normal)]},
    '铜雀剑':{modifiers:[numeric('production','moneyProduction',.03,city,'governor')]},
    '枣木槊':{modifiers:[numeric('movement','movementSpeed',.05,{...army,terrainId:['plain']},'officer',atLeast('cavalryRatio',.20)),numeric('damage','damageDealt',.03,normal,'officer',atLeast('cavalryRatio',.20))]},
    '三丈矛':{events:[firstBattle('intercept',5,{...army,battle:['field']})]},
    '梨花枪':{events:[firstBattle('intercept',5,{...army,battle:['field']})]},
    '钩镰枪':{modifiers:[numeric('damage','chargeDamageTaken',-.30,normal,'officer',atLeast('shieldRatio',.15))]},
    '大戟':{modifiers:[numeric('siege','siegeContribution',.03,siege)]},
    '画戟':{modifiers:[numeric('damage','damageTaken',-.03,{...army,...normal},'commander')]},
    '双戟':{modifiers:[numeric('damage','damageTaken',-.03,normal)]},
    '开山斧':{modifiers:[numeric('damage','damageDealt',.05,{...siege,...normal}),numeric('skillDamage','damageDealt',.05,siege)],exclusive:{heroId:'xuhuang',modifiers:[numeric('damage','damageDealt',.10,{...siege,...normal}),numeric('skillDamage','damageDealt',.10,siege)]}},
    '宣花斧':{modifiers:[numeric('siege','siegeContribution',.03,siege)]},
    '双鞭':{modifiers:[numeric('damage','damageTaken',-.03,normal)]},
    '铁鞭':{modifiers:[numeric('damage','damageTaken',-.03,normal)],exclusive:{heroId:'huanggai',cooldowns:[{skillId:'huanggai.huozhoutuzhen',seconds:20,optional:true}]}},
    '铁蒺藜骨朵':{modifiers:[numeric('damage','damageDealt',.05,field)]},
    '蒺藜棒':{modifiers:[numeric('damage','damageTaken',-.03,field)]},
    '流星锤':{events:[firstBattle('fervor',5,{...army,battle:['field']})]},
    '铁瓜锤':{modifiers:[numeric('siege','siegeContribution',.03,siege)]},
    '飞刀':{events:[firstTarget('weakness',3)],exclusive:{heroId:'zhurong',events:[{id:'firstBattle',scope:'officer',when:{...army,battle:['field']},target:'target',attribute:'might',ratio:.30}]}},
    '梅花袖箭':{events:[firstTarget('disarm',2)]},
    '没羽箭':{modifiers:[numeric('damage','criticalChance',.03,normal,'officer',atLeast('archerRatio',.20),'add')]},
    '养由基弓':{modifiers:[numeric('damage','criticalChance',.06,normal,'officer',undefined,'add')]},
    '李广弓':{modifiers:[numeric('damage','criticalDamage',.10,normal,'officer',undefined,'add'),numeric('damage','criticalChance',.03,normal,'officer',atLeast('archerRatio',.20),'add')]},
    '宝雕弓':{modifiers:[numeric('damage','criticalChance',.05,normal,'officer',atLeast('archerRatio',.20),'add')]},
    '吕布之弓':{modifiers:[numeric('damage','criticalChance',.05,field,'officer',undefined,'add'),numeric('damage','damageDealt',.02,field)]},
    '诸葛连弩':{modifiers:[numeric('damage','damageDealt',.06,normal,'officer',atLeast('archerRatio',.20)),numeric('damage','criticalChance',.05,normal,'officer',atLeast('archerRatio',.20),'add')]}
  };
  const speed=value=>numeric('movement','movementSpeed',value,army);
  const guard=value=>numeric('damage','damageTaken',-value,{...army,...normal});
  const mountRules={
    '青骢马':{modifiers:[speed(.05)]},
    '花鬃马':{modifiers:[speed(.04)],injuryProtection:.10},
    '白象':{modifiers:[speed(-.05)],events:[{id:'firstFieldShield',scope:'commander',when:{...army,battle:['field']},firstFieldShield:20}]},
    '赤骥':{modifiers:[speed(.14)],events:[{id:'marchCharge',scope:'officer',when:army,duration:6,marchPreparation:'road',marchSeconds:15,marchStat:'damageDealt',marchBonus:.15}]},
    '盗骊':{modifiers:[speed(.12)],events:[{id:'firstField',scope:'officer',when:{...army,battle:['field']},condition:{field:'targetTroopRatio',op:'lt',value:1},duration:8,firstFieldCriticalChance:.15}]},
    '白义':{modifiers:[speed(.10)],events:[{id:'fieldEscape',hook:'casualty',scope:'officer',when:{...army,battle:['field']},fieldEscape:true}]},
    '逾轮':{modifiers:[speed(.13)],events:[{id:'mountainMarch',scope:'officer',when:{...army,battle:['field']},duration:6,marchPreparation:'mountain',marchSeconds:10,marchStat:'damageReductionBonus',marchBonus:.20}]},
    '山子':{modifiers:[numeric('movement','movementSpeed',.12,{...army,terrainId:['mountain','gorge']}),numeric('damage','damageTaken',-.10,{...field,terrainId:['mountain','gorge']})]},
    '渠黄':{modifiers:[speed(.09),numeric('production','grainProduction',.10,city,'resident')]},
    '绿耳':{modifiers:[speed(.10),numeric('status','statusDurationFactor',-.25,{...army,statusType:['confusion','cowardice','panic']})]},
    '照夜玉狮子':{modifiers:[speed(.15)],events:[{id:'defeatRetreat',hook:'casualty',scope:'officer',when:{...army,battle:['field']},defeatRetreatSpeed:.25,defeatInjuryProtection:.20}]},
    '赤兔马':{modifiers:[speed(.10)],exclusive:[
      {heroId:'guan',modifiers:[speed(.10)],enhancements:[{skillId:'guan.wusheng',ruleId:'gap',effectIndex:0,field:'scaleMax',value:.05,optional:true}]},
      {heroId:'lvbu',modifiers:[speed(.10)],injuryProtection:.5}]},
    '的卢':{modifiers:[speed(.07)],exclusive:{heroId:'liu',modifiers:[speed(.07),guard(.06)]}},
    '绝影':{modifiers:[speed(.07)],exclusive:{heroId:'cao',modifiers:[speed(.07),guard(.05)]}},
    '爪黄飞电':{modifiers:[speed(.08)],exclusive:{heroId:'cao',modifiers:[speed(.13)]}},
    '白龙':{modifiers:[speed(.06)]},'大宛马':{modifiers:[speed(.05)]},'果下马':{modifiers:[speed(.03)]},
    '凉州马':{modifiers:[numeric('movement','movementSpeed',.04,{...army,terrainId:['plain']})]},
    '四轮车':{modifiers:[numeric('production','grainProduction',.05,city,'governor')],exclusive:{heroId:'zhuge',modifiers:[numeric('production','grainProduction',.05,city,'governor'),numeric('attributes','commandReductionBonus',.05,army,'commander',undefined,'add')]}},
    '乌骓':{modifiers:[speed(.07)]},'骅骝':{modifiers:[speed(.06)]},'骐骥':{modifiers:[speed(.05)]},'青骓':{modifiers:[speed(.03)]},
    '乌云踏雪':{modifiers:[speed(.04)]},'汗血宝马':{modifiers:[speed(.05)]},
    '西凉马':{modifiers:[numeric('movement','movementSpeed',.03,{...army,terrainId:['plain']},'officer',atLeast('cavalryRatio',.2))]},
    '幽州马':{modifiers:[numeric('movement','movementSpeed',.03,{...army,terrainId:['plain']},'officer',atLeast('cavalryRatio',.2))]},
    '青海骢':{modifiers:[speed(.02)]},
    '白鹄':{modifiers:[speed(.05)],exclusive:{heroId:'caohong',modifiers:[speed(.05),guard(.04)]}},
    '惊帆':{modifiers:[speed(.06)],exclusive:{heroId:'caozhen',modifiers:[speed(.08)]}},
    '黄耳':{modifiers:[speed(.05)]},
    '豹月乌':{modifiers:[speed(.05)],exclusive:{heroId:'zhang',modifiers:[speed(.05),numeric('damage','damageDealt',.05,{...army,...normal})]}},
    '白鹘':{modifiers:[speed(.05)]},
    '快航':{modifiers:[speed(.03)],exclusive:{heroId:'sun',modifiers:[speed(.03),numeric('damage','damageReductionBonus',.05,army,'officer',undefined,'add')]}},
    '紫骍':{modifiers:[speed(.05)],exclusive:{heroId:'caopi',modifiers:[speed(.07)]}}
  };
  // 宝物即时数值、出征和交战计时规则。
  const gov=(stat,value)=>numeric('production',stat,value,city,'governor');
  const commanderDamage=(stat,value)=>numeric('damage',stat,value,{...army,...normal},'commander');
  const recovery=value=>numeric('recovery','woundedRecovery',value,city,'resident');
  const capacity=value=>numeric('capacity','troopLimitBonus',value,army,'commander',undefined,'add');
  const treasureRules={
    '八宝夜明铠':{events:[{id:'ward',hook:'afterDamage',scope:'officer',when:army,armorWard:{layers:8,interval:2,shieldRatio:.1,shieldCap:60,reduction:.15,duration:8}}]},
    '吞天麒麟甲':{events:[{id:'devour',hook:'afterDamage',scope:'officer',when:army,armorDevour:{damageRatio:.2,capacity:100,period:10,conversion:.5}}]},
    '行商白衣':{modifiers:[gov('moneyProduction',.04)],exclusive:{heroId:'lumeng',modifiers:[gov('moneyProduction',.04)],events:[{id:'baiyiCritDamage',scope:'commander',when:{...army,battle:['field']},duration:10,battleCriticalDamage:.15}]}},
    '红锦战袍':{events:[firstBattle('inspired',3,{...army,battle:['field']})]},
    '白银狮子盔':{injuryProtection:.20},
    '遁甲天书':{events:[{id:'reflectControl',hook:'afterDamage',scope:'officer',when:army,reflectControl:true}]},
    '风神盾':{modifiers:[guard(.10)],events:[[.8,10],[.5,15],[.3,25]].map(([ratio,bonus],i)=>({id:'threshold'+i,hook:'condition',scope:'officer',when:army,condition:{field:'sortieTroopRatio',op:'lt',value:ratio},thresholdShieldRatio:.10,shieldBonus:bonus}))},
    '龙鳞铠':{modifiers:[guard(.15),speed(-.10)],injuryProtection:.60,events:[{id:'lowHeal',hook:'condition',scope:'officer',when:army,condition:{field:'sortieTroopRatio',op:'lt',value:.2},thresholdHealRatio:.40}]},
    '飞龙道袍':{modifiers:[numeric('damage','criticalChance',.10,{...army,...normal},'officer',undefined,'add')],events:[{id:'dragonRage',hook:'afterDamage',scope:'officer',when:{...army,...normal},dragonRage:{layers:3,moraleGain:5,moraleLoss:7,bonus:1.2}}]},
    '凤凰羽衣':{events:[{id:'phoenix',hook:'casualty',scope:'officer',when:army,phoenixRevive:{minSortie:200,troops:150,duration:10,damageBonus:1,missChance:.50}}]},
    '风车轮':{modifiers:[speed(.10),numeric('movement','terrainFullImmunity',1,army,'officer',undefined,'floor'),numeric('movement','terrainSlowReduction',1,army,'officer',undefined,'add'),numeric('movement','riverSlowReduction',1,army,'officer',undefined,'add'),numeric('movement','roadSlowReduction',1,army,'officer',undefined,'add'),numeric('movement','mountainPenaltyImmunity',1,army,'officer',undefined,'floor'),numeric('damage','roadDamageReduction',1,{...army,...normal},'officer',undefined,'add'),numeric('damage','waterDamageImmunity',1,{...army,...normal},'officer',undefined,'floor')]},
    '朱雀宝玉':{events:[{id:'burn',hook:'combatTime',scope:'officer',when:army,target:'target',status:'burn',duration:3,period:6,onEntry:true},{id:'splash',hook:'combatTime',scope:'officer',when:army,period:6,splashBurn:{cooldown:6,duration:3}}]},
    '七星灯':{modifiers:[numeric('casualty','woundedRatio',.10,army,'officer',undefined,'add')],events:[{id:'rescue',hook:'casualty',scope:'officer',when:{...army,battle:['field']},rescueLamp:{duration:7,recovery:.7,blockChance:.6,blockDuration:10}}]},
    '白虎宝玉':{events:[{id:'tigerWatch',hook:'combatTime',scope:'officer',when:army,tigerWatch:{period:3,layers:5,penalty:.05,chance:.04,damage:.06,normalDamage:.03}}]},
    '玄武宝玉':{modifiers:[numeric('siege','siegeWear',-.50,{unitKind:['city']},'resident'),numeric('damage','damageReductionBonus',.20,{unitKind:['city'],...normal},'resident',undefined,'add'),numeric('damage','damageReductionBonus',.15,field,'officer',undefined,'add')]},
    '青龙宝玉':{events:[{id:'dragonMight',scope:'officer',when:{...army,battle:['field']},dragonMight:{duration:10,damage:.25}}]},
    '传国玉玺':{modifiers:[numeric('production','publicSupportRecovery',.10,city,'faction',atLeast('sourceRuler',1)),numeric('production','recruitment',.05,{unitKind:['city']},'faction',atLeast('sourceRuler',1))]},
    '铜雀':{modifiers:[gov('moneyProduction',.03)]},
    '诸葛巾':{modifiers:[gov('grainProduction',.06)],exclusive:{heroId:'zhuge',modifiers:[gov('grainProduction',.12)]}},
    '鹤氅':{modifiers:[numeric('skillDamage','damageTaken',-.05,army,'commander'),numeric('damage','damageReductionBonus',.02,army,'commander',undefined,'add')]},
    '青囊书':{modifiers:[recovery(.05),numeric('recovery','woundedRecovery',.05,army,'officer',atLeast('camped',1))],exclusive:{heroId:'huatuo',modifiers:[recovery(.20),numeric('recovery','woundedRecovery',.20,army,'officer',atLeast('camped',1))]}},
    '太平清领道':{modifiers:[numeric('production','publicSupportRecovery',.06,city,'resident'),numeric('casualty','woundedRatio',.08,army,'commander',undefined,'add')]},
    '太平要术':{modifiers:[numeric('casualty','woundedRatio',.10,army,'commander',undefined,'add')],exclusive:{heroId:'zhangjiao',modifiers:[numeric('casualty','woundedRatio',.10,army,'commander',undefined,'add')],departure:{troops:30}}},
    '孙子兵法':{modifiers:[numeric('damage','damageDealt',.05,field,'commander')]},
    '六韬':{modifiers:[commanderDamage('damageTaken',-.05)]},
    '三略':{modifiers:[speed(.02),commanderDamage('damageTaken',-.02),commanderDamage('damageDealt',.02)]},
    '孙膑兵法':{modifiers:[numeric('damage','criticalChance',.05,{...army,...normal},'commander',undefined,'add')],departure:{shield:20}},
    '尉缭子':{departure:{shield:20}},'魏公子兵法':{departure:{shield:15}},
    '孟德新书':{modifiers:[commanderDamage('damageDealt',.03)],exclusive:{heroId:'cao',modifiers:[commanderDamage('damageDealt',.06)]}},
    '兵法二十四篇':{modifiers:[speed(.03),numeric('damage','damageReductionBonus',.01,army,'officer',undefined,'add')],exclusive:{heroId:'zhuge',modifiers:[speed(.06)]}},
    '韩非子':{modifiers:[gov('moneyProduction',.05)]},'管子':{modifiers:[gov('grainProduction',.05)]},'商君书':{modifiers:[gov('recruitment',.10)]},
    '四民月令':{modifiers:[gov('grainProduction',.07)]},'盐铁论':{modifiers:[gov('moneyProduction',.05)]},'春秋左氏传':{modifiers:[gov('publicSupportRecovery',.08)]},
    '战国策':{modifiers:[numeric('damage','damageDealt',.04,{...army,...normal},'commander'),numeric('skillDamage','damageDealt',.04,army,'commander')]},
    '论语集解':{modifiers:[gov('publicSupportRecovery',.05)],exclusive:{heroId:'heyan',modifiers:[gov('publicSupportRecovery',.15)]}},
    '典论':{modifiers:[gov('moneyProduction',.05)],exclusive:{heroId:'caopi',modifiers:[gov('moneyProduction',.10)]}},
    '伤寒杂病论':{modifiers:[recovery(.15)]},
    '西蜀地形图':{modifiers:[numeric('movement','movementSpeed',.06,{...army,terrainId:['mountain','gorge']})]},
    '平蛮指掌图':{modifiers:[numeric('movement','movementSpeed',.06,{...army,terrainId:['mountain','gorge']})]},
    '白银盾':{modifiers:[guard(.03)]},'镜铠':{modifiers:[guard(.04)],injuryProtection:.25},'黄金铠':{modifiers:[guard(.05)],injuryProtection:.30},
    '连环铠':{modifiers:[numeric('skillDamage','damageTaken',-.02,army)],injuryProtection:.35,events:[{id:'shield',hook:'combatTime',scope:'officer',when:army,period:8,shield:10}]},
    '白银铠':{modifiers:[guard(.03)],injuryProtection:.15},'札甲':{modifiers:[guard(.02)]},'鳞甲':{modifiers:[guard(.01)]},
    '筒袖铠':{injuryProtection:.15,events:[{id:'shield',hook:'combatTime',scope:'officer',when:army,period:5,shield:10}]},'铁盔':{injuryProtection:.10},
    '兵符':{modifiers:[numeric('movement','movementSpeed',.05,army,'commander'),capacity(50)]},
    '虎符':{modifiers:[numeric('movement','movementSpeed',.05,army,'commander'),capacity(70)]},
    '节钺':{modifiers:[gov('recruitment',.05),capacity(50)]},'将印':{modifiers:[commanderDamage('damageTaken',-.03),capacity(100)]},
    '洛神赋':{modifiers:[gov('publicSupportRecovery',.10)],exclusive:{heroId:'caozhi',modifiers:[gov('publicSupportRecovery',.15),numeric('production','publicSupportFloor',40,city,'governor',undefined,'floor')]}},
    '出师表':{departure:{morale:5,shield:30},exclusive:{heroId:'zhuge',departure:{morale:10,shield:30}}},
    '隆中对':{modifiers:[gov('moneyProduction',.05)],exclusive:{heroId:'zhuge',modifiers:[gov('moneyProduction',.12)]}},
    '黄帝内经':{modifiers:[recovery(.05)]},
    '神农本草经':{modifiers:[recovery(.02),numeric('casualty','woundedRatio',.10,army,'commander',undefined,'add')]},
    '春秋':{exclusive:{heroId:'guan',attributes:{intelligence:5}}},
    '墨子':{modifiers:[numeric('repair','wallRepair',.25,city,'governor')]},'九章算术':{modifiers:[gov('moneyProduction',.04)]},'司南':{modifiers:[speed(.06)]},
    '黑光铠':{modifiers:[guard(.02)],injuryProtection:.20,events:[{id:'shield',hook:'combatTime',scope:'officer',when:army,period:5,shield:8}]},'明光铠':{modifiers:[guard(.05)],injuryProtection:.25},
    '两当铠':{injuryProtection:.15},'环锁铠':{modifiers:[guard(.02)],injuryProtection:.30},
    '八阵图':{modifiers:[commanderDamage('damageTaken',-.04)]},
    '木牛流马':{modifiers:[numeric('campSupply','campGrainCost',-.30,army),numeric('dispatchCost','dispatchGrainCost',-.20,army,'commander')]}
  };
  const all=Object.entries(names).flatMap(([slot,list])=>list.map(name=>{
    const id=slot+'_'+name;
    if(!bonuses[id])throw Error('装备属性未设计：'+id);
    if(fantasySet.has(id)&&!fantasyDescriptions[id])throw Error('神话装备技能描述未设计：'+id);
    const description=fantasySet.has(id)?(implementedFantasy.has(id)?'':'【技能待实装】')+fantasyDescriptions[id]:slot==='weapon'?weaponDescriptions[name]:slot==='mount'?mountDescriptions[name]:slot==='treasure'?treasureDescriptions[name]:null;
    const rules=slot==='weapon'?weaponRules[name]:slot==='mount'?mountRules[name]:slot==='treasure'?treasureRules[name]:null;
    return Object.freeze({id,name,slot,attributes:bonuses[id],...(description?{description}:{}),...(rules??{})});
  }));
  // 从列表撤下的旧物仍供存档识别，保留原有属性。
  const retiredNames=new Set('浑天仪 和氏璧 周书阴符 孝经传 白羽扇 羽扇 豆袋 古琴 焦尾琴 玉笛 铜镜 玉佩 翡翠屏风 琉璃盏 珊瑚树 夜明珠 大克鼎 毛公鼎 大盂鼎 饕餮纹鼎 涂漆鼎 鎏金博山炉 加彩博山炉 青铜博山炉 长信宫灯 牛灯 青釉谷仓罐 神兽砚'.split(' '));
  const legacyItems=Object.freeze(all.filter(item=>item.id==='weapon_羽扇'||item.slot==='treasure'&&retiredNames.has(item.name)));
  const active=all.filter(item=>!legacyItems.includes(item));
  const items=Object.freeze([...active.filter(item=>!fantasySet.has(item.id)),...active.filter(item=>fantasySet.has(item.id))]);
  const api=Object.freeze({items,fantasyIds,legacyItems});
  if(typeof module!=='undefined')module.exports=api;
  root.EquipmentData=api;
})(typeof globalThis!=='undefined'?globalThis:this);
