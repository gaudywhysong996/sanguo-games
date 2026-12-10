# 武将技能接口

## 装备底层原型

白义随军速度+10%，野战致命兵损前检查装备来源与出征次数：存在可从当前道路端点沿己方或盟方路线抵达的己方据点时，保留1兵并沿最近路线撤退；无可达据点仍按覆灭结算。撤退途中对触发时同场敌方势力使用现有撤离通行保护，避免原地立刻再次接战；其他敌军仍可拦截。照夜玉狮子随军速度+15%，野战溃败时装备者本次常规受伤保护额外+20个百分点，同类保护相加并封顶100%；若有白义使部队存活，其撤离速度再+25个百分点，否则沿现有规则由随军武将单独败退并将归途速度提高25%。防护仅用于该次败退当轮常规伤病判定，不追溯既有伤势。败退装备来源、时间与撤离命令随存档校验；旧档未记录的触发历史不猜测。

赤骥随军速度+14%，连续实际行军15秒准备奔袭，下一次野战或攻城获得6秒普攻伤害+15%，每次出征一次；逾轮随军速度+13%，在山地或峡谷实际行军10秒后准备山行，下一次野战获得6秒、20个百分点普攻减伤，离开山地清除准备。未完成准备时行军中断重置计时；准备与使用状态保存在装备事件，旧档不推测过去行军。

盗骊随军行军速度+12%；每次出征首次进入野战时，若本队当前可战兵力少于当前目标，获得8秒、15个百分点普攻暴击率。首次野战条件不满足也消费机会，攻城不消费；事件及装备来源状态随存档保存。

宵练剑出征授予装备来源的隐匿，首次野战开启8秒首击窗口；窗口内第一次普攻出手消耗机会，命中造成三倍伤害并施加10秒恐慌。圣者宝剑野战复用同场溃散伤兵转移，支持本势力及盟军，实际接收时恢复5点士气。每次出征一次，立即将本次接收量的30%按原兵种转为可战兵，剩余伤兵正常入队。封疗阻止转换且不消费次数。出征共用事件行的sortieUsed记录次数，旧档缺失记录按既有迁移规则处理，重复读档不补发。每次出征首次低于出征兵力50%时获得10秒、20个百分点普攻减伤。五火神焰扇普攻或主动技能直接命中同场燃烧目标时，在同战场其他敌军中按当前可战兵力及ID稳定选取最低者，施加或延长燃烧3秒，每次触发冷却5秒；延长沿用燃烧时间链存档校验。读取旧档时严格识别并清理宵练剑、五火神焰扇及此前调整的金火罐炮旧事件和限时状态，当前出征不补发新首战效果，重复读档幂等。

含光剑攻击混乱、恐慌、断粮、虚弱或威慑的目标时，普攻伤害增加15个百分点（多个状态不重复叠加），同时累计破绽；三层后的下一次命中清零并将上述有限状态的剩余时间翻倍，同一目标共享10秒冷却。目标保存破绽来源、层数和冷却，入城或覆灭时清理；被延长状态记录时间链，以校验装备来源状态的原始持续时间与读档结果。

承影剑仅在普攻命中敌军时使用战局随机数判定20%剑影；剑影存在8秒，前两层以装备来源记录在目标上，第三层立即消耗并造成10加目标当前兵力10%的兵损。攻击已有剑影的目标，普攻伤害额外增加15%；存档校验层数、来源与到期时间。

干将与莫邪通过装备命中事件分别施加阳印和阴印；独立冷却在装备事件记录中保存。印记带装备来源，持续至目标入城、覆灭或消耗；双印同时存在时移除两印并沿用真实兵损入口造成25点伤害。

麒麟弓持续野战每3秒获得一层独立蓄势，最多3层；下一次命中的普攻暴击按该次暴击伤害每层追加60%，并消耗全部层数。蓄势不增加暴击率。连击分别识别暴击，蓄势只由第一下暴击消耗；脱离野战清零。蓄势层数和秒数通过装备事件保存并校验。旧档中不足5秒的累计时间保留，下次实际野战推进时按3秒结算。

蚩尤斧野战记录入场兵力及本场最低兵力，每降低出征兵力10%获得一层战意，上限4层；每层普攻增伤6%、普攻承伤增加2%。离开野战清除记录，恢复兵力不能重复刷层；缺少旧档出征基准时不猜测层数。

金火罐炮在进入攻城时对守军施加15秒「虚弱」和「易伤」，装备来源单独记录并校验，旧档已经施加的效果保留原到期时间。连续脱战5秒后再次进入攻城可重新施加。新规则不再提供首次破城与奋战。

芭蕉扇已改为命中燃烧目标时延长当前燃烧5秒，每场战斗一次；通过装备事件的 `battleUsed` 记录，连续脱战5秒后重置。原有技能伤害和负面状态持续时间修正已移除。带装备或技能来源的燃烧也可延长，存档记录延长时间链并校验原始到期时间。

`src/equipment-data.js` 是装备目录（普通武器、有说明的普通坐骑和宝物效果已接入，获取方式尚未实装）；`src/equipment.js` 提供装备基础逻辑。战局武将可选字段 `equipment:{weapon,mount,treasure}` 的各槽为目录 ID 或 null，缺失字段按空槽读取，存档校验拒绝未知槽、未知物品和槽位不符。四维加成在 `heroEffectiveStats` 派生，不改写原始值；武将统率快捷查询采用相同聚合口径。建局不预置字段，旧档不猜测装备，存档仍为 v22。`createCatalogue(items,skillRegistry)` 校验配置；`equip` 替换指定槽；`aggregateAttributes` 从属性快照派生四维。战局可查看装备槽，获取、归属和穿脱操作尚未开放。

技能数值增强按技能 ID、规则 ID 和效果下标精确定位，多件装备的增强增量相加，每条技能效果只应用一次。装备授予的技能在效果行标记 `source:'equipment'` 和 `equipmentId`：不同装备授予同技能时各自生效，同一武将本有该技能时仍只按本有技能结算。装备提供的同类即时数值在同一属性与运算类型内相加，不进入武将技能减伤或非内政官内政收益的衰减排序；装备加成与其他修正进入现有公共公式，cap/floor 仍按既有上下限约束，基础百分比与普通百分比仍属不同通道。装备直接数值规则另支持 attributes 和 status；指定技能的即时增强、光环减伤、主动技直接兵损比例、战斗包命中兵损及冷却缩减均严格按目标技能配置，未支持的类型拒绝配置。卸下即时停止对应贡献，已经开始的技能冷却不回滚。

装备授予技能可复用受限的 `battleEnter` 正面状态；装备自身还可配置首次接战的正面或敌方负面状态、野战目标直接兵损、首次达到条件后的限时免伤、骑兵冲撞加成，连续交战周期护盾或对当前敌方目标施加燃烧，进入驻扎时恢复伤兵、兵力阈值护盾与治疗、暴击扣士气、每场野战开始时的限时暴击伤害和首次攻城城防损伤。周期燃烧以普通燃烧状态施加、按现有同名状态刷新规则处理，脱战计时清零。事件记录和装备来源状态携带 `source:'equipment'` 与 `equipmentId`，同技能的不同装备分别记录；状态随来源失效移除，入城或覆灭释放出征记录，旧档进行中战斗不补发首次效果，重复读档幂等。装备授予任意主动或其他未明确支持的事件仍被拒绝。专项见 `tests/test-equipment-events.cjs`、`tests/test-equipment-weapons.cjs`、`tests/test-equipment-treasures.cjs`。

装备可配置 `exclusive:{heroId,skills,enhancements,attributes,injuryProtection,modifiers,events,cooldowns,departure}` 或同结构的多个武将分支数组；同一武将不得重复。指定武将的规则替换通用分支，未配置的类别为空；专属 `attributes` 是额外四维，叠加装备基础四维。英雄 ID、技能和增强引用在目录创建时校验；分支随持有者、穿脱和读取实时派生，不写入存档。青龙偃月刀将「武圣」的额外武力攻击贡献从 0.8 增至 1.5，不乘算整队伤害。

主将装备的 `departure` 在成功出征时结算固定护盾、士气及增兵；增兵不超过当前领兵上限，且不改变原城市兵力。出征护盾使用普通同名护盾刷新规则，保留至耗尽或出征结束。周期护盾复用装备事件计时和来源校验；连续脱战即清零未满周期，护盾按已有同来源护盾取较高剩余量，不累加，保留至耗尽或出征结束。旧档缺失事件记录从零计时，不补发；周期余数和护盾随现有状态存档。专项见 `tests/test-equipment-treasures.cjs`。

承影剑、圣者宝剑、蚩尤斧与麒麟弓的现行规则见本节对应条目；新部队出征增兵完成后记录 `sortieTroops`，旧档缺失不推测。干将、莫邪、含光剑、芭蕉扇、白虎宝玉、玄武宝玉和八件神话坐骑已接入；含光剑按本节破绽规则处理混乱、恐慌、断粮、虚弱与威慑，相关状态可同时延长。宵练剑、五火神焰扇、朱雀宝玉和七星灯已接入；宵练剑和五火神焰扇按本节夜袭及燃烧传播规则结算；朱雀接战立即对当前目标施加3秒燃烧，此后每持续作战6秒再次施加；脱战满5秒后再接战可重新触发。野战扩散仍按6秒周期与冷却，对同场其他未燃烧敌军中兵力最高者额外施加3秒燃烧。已处于交战中的旧档不补发开场燃烧，已开始的扩散冷却沿用原到期时间。其余金火罐炮、遁甲天书、风神盾、龙鳞铠、飞龙道袍、凤凰羽衣和风车轮已接入。风神盾每次出征分别在低于80%／50%／30%时获得基于当时兵力的护盾，`equipmentGrant.shieldBasis` 保留计算快照供校验；同名盾仍按公共规则取最高值。龙鳞铠低于20%时治疗伤兵，实际治疗后每次出征不再触发。旧档没有出征基准不猜测。飞龙道袍随军时增加10个百分点普攻暴击率，每次普攻暴击积累龙势，三层清零并令己方士气+5、目标士气-7，下一次普攻固定额外造成120%伤害，连击逐次计算；凤凰羽衣出征兵力大于200时，首次致命兵损清空状态和伤兵，立即获得150名可战士兵，随后获得10秒涅槃，普攻和技能伤害增加100%，同时增加50个百分点的普攻闪避，与兵种未命中概率相加，最高100%。涅槃沿用装备来源与状态到期时间，每次出征一次；旧档缺失出征基准不推测，已生效的旧版涅槃按原效果到期。遁甲天书每场野战首次抵消指定控制状态，并把同种状态和原始时长反弹给明确的敌方施加者；来源不明时只抵消，反弹不再触发反弹。脱战5秒按战斗会话重置。风车轮免除道路、水域、兵种和地图地形的相应减益，其他状态与科技仍按原规则。专项 `tests/test-equipment-fantasy.cjs`、`tests/test-equipment-fantasy-events.cjs`。

青龙宝玉首次进入野战时，当前同场己军包括自身获得10秒龙威，普攻增伤25%，普攻命中令目标怯战10秒；单队也触发，每次出征一次。龙威与怯战记录装备来源；卸下装备时清除相关效果。

七星灯随军时使本队伤兵转化率提高10个百分点。野战首次致命兵损时保留1兵并无敌7秒，完全免疫兵损；随后有新的同场己军加入时解除无敌并按现有治疗规则恢复70%伤兵，实际恢复后获得10秒60个百分点的普攻格挡，和兵种格挡相加，最高100%。援军未到则在无敌到期时覆灭。状态显示和倒计时复用装备事件，支持存档及旧驻扎事件迁移，旧档已完成的救援不补发格挡。多种致命保护同时存在时，按凤凰羽衣、七星灯、白义的顺序结算。

白虎宝玉每持续交战3秒给目标叠一层虎视，最多5层：目标每层暴击率和暴击伤害降低5个百分点，暴击伤害不低于100%；持有者普攻带有虎视的目标时，每层提高4个百分点暴击率、6个百分点暴击伤害和3%普攻伤害。虎视显示层数，在目标脱战时清除。玄武宝玉由驻守城市或关口的装备者持续提供50%城防耐久减损及20个百分点守军普攻减伤；随军野战提供15个百分点普攻减伤。

八宝夜明铠受到普攻或主动技能伤害时，每2秒最多累积一层宝光；八层清零并授予当前可战兵力10%、上限60的护盾，以及持续8秒的15个百分点伤害减免，脱战清空层数。吞天麒麟甲按可归属来源的实际兵损累计20%，上限100；累计作战10秒消耗一半储量产生同数值护盾，离战保留储量与未满10秒的作战计时，入城或覆灭清除。护盾沿用同名取最大值的规则；存档记录装备事件层数、冷却、吞噬值和战斗计时，旧档缺失不推测。已施加的旧版龙威和八光轮转免伤在读档后沿用原数值与到期时刻。专项见 `tests/test-equipment-fantasy-events.cjs`。

装备 `injuryProtection` 为 0～1 的常规受伤概率降低比例；同一武将不同装备的比例相加、最高 1。先算并限制原有受伤概率，再乘以剩余比例，沿用原有唯一随机判定；只作用于判定对象本人，不影响主动技能、强化攻击伤将或代受伤者。武将无装备时不改变现有概率与随机消耗。

普通坐骑的通用与专属加成通过装备数值规则和专属替换分支实现；青骢马、花鬃马使用普通行军及常规受伤规则，白象限主将首次野战获得20护盾，每次出征一次，先攻城不消费次数；其来源记录与旧档迁移沿用装备首次接战事件。专属分支保留应叠加的通用行军效果。赤兔马为关羽将武圣的武力差增伤上限提高 5 个百分点，`scaleMax` 在技能缩放计算前增加上限，不改变每点武力差的增幅；吕布的受伤保护沿用常规受伤判定。四轮车为诸葛亮的主将统率减伤系数额外加 0.05。专项见 `tests/test-equipment-mounts.cjs`。

装备可直接配置 `modifiers` 数值规则，沿用技能 scope、when 和 condition，统一由 `skillEffects` 收集并标记装备来源；专属分支替换通用数值规则。目标护盾和特定负面状态作为战斗事实派生，青釭剑对护盾的额外倍率单独乘入普通攻击，不改变技能伤害。孙坚「江东猛虎」原本对新交战目标逐个施加卸甲，古锭刀沿用该规则并增加伤将概率；当前没有额外的两次触发上限。

装备变更入口为 `Equipment.equip(hero,slot,id,catalogue,state)`，`state` 必须为包含该武将的实际战局；武将必须驻守本人所属势力的城市或关口，不能在军中、调遣、败退或流亡途中，目标据点不能是后方节点，结束的战局不可操作。穿戴、替换和卸下（`id=null`）使用同一校验，失败抛错且不修改状态。该限制只约束新的变更动作，不拒绝已在途中或战斗中的带装备存档；装备在己方城池或关口卸下、替换时回到所属势力装备库，装备新物品从库存扣除；装备获取和界面尚未开放。

默认目录264名武将绑定369个逻辑技能。九伐孤忠｜姜维在九伐中原替换普通姜维，184／190未配置登场；天下无双｜吕布、白门死节｜陈宫、魏武挥鞭｜曹操、本初统军｜袁绍、瞋目横矛｜张飞及业火焚舟｜吕蒙可在斗蛐蛐选择，未配置战局登场。目录不扩充11将试玩，也不自动导入XLSX。运行加载顺序以 `index.html` 为准；核心规则链为 heroes → world-map → skills → effects → units → technologies → engine → app → atlas → hero-library-data → hero-library。

神吕布「飞将无双」在主将出征时提供行军、普攻和纳降；野战及攻城共用首次接战和累计交战破军、亲自击溃恢复、出征兵力首次低于50%的120点出征护盾及12秒普攻减伤。「辕门天威」野战按双方普攻命中给敌军施加辕门，逐目标2秒冷却；横扫每6秒选有效统率最低两队，主动选定主目标后消耗印记并按印记数选择至多两队次要目标。连续脱战5秒重置战斗时钟，短暂脱战暂停。主动冷却40秒，印记及其防疗护盾规则见 STATUS_EFFECTS.md。AI 与玩家共用主动施技入口。

神陈宫「白门死节」野战首次接战给本队及有效武力最高的至多两支同场友军（含盟军）死节、画策；每累计交战8秒给兵力比例最低的友军死节，主动选一支友军给死节、画策，冷却30秒。「守正不回」每累计野战15秒给本队及带死节的同场友军当前兵力10%的护盾10秒；其他带死节的友军将溃败时，陈宫部队牺牲当前兵力20%且保留至少1人，令目标保留1人并获得50加实际牺牲兵力1.5倍的护盾10秒，每次出征一次。同步结算中陈宫部队也将溃败则不能救援。计时短暂脱战暂停、满5秒重置。具体状态见 STATUS_EFFECTS.md，AI 与玩家共用主动施技入口。

神曹操主将野战「魏武挥鞭」入场及每累计交战8秒对按ID选出的最多3支敌军施加断粮10秒；主动对选定及其他最多两队各造成有效智力50%的直接兵损，再施加断粮15秒，冷却25秒。每次周期或主动成功施负面状态至多加一层魏武，刷新成功亦计，被免疫、抵挡或反计不计。本次新层不提高本次伤害。「对酒当歌」先尝试窃取单个敌军有效统率与智力各15%给本队10秒，再根据双方有效武力差、智力差分别计算两次直接兵损：每段最低15%，每领先1点提高1个百分点，最高50%，基数分别为曹操有效武力、智力。冷却40秒；只保留最近一次成功窃取，失败仍造成伤害。短暂脱战暂停周期，连续5秒清零。AI 与玩家共用主动施技入口。

本初统军｜袁绍主将野战可用「调兵遣将」切换进攻／调兵形态，冷却10秒，出征默认进攻。进攻形态普攻命中追加有效武力50%直接兵损及6秒普攻削弱10%，间隔8秒；调兵形态主动治疗实际成功后，按本队当时可战兵力20%生成独立临时骑兵，不扣本队兵力，同时最多一队，持续12秒；骑兵统率、武力、智力取召唤时袁绍部队有效属性的60%并保存为快照；自疗触发的本队属性加成先结算。骑兵尝试对一支同场敌军施加挑衅，优先选择正攻击袁绍的敌军，否则优先袁绍当前目标；道路及城外援军野战均适用，遵守挑衅的免疫、抵挡、反计及目标失效规则。「韬晦待时」主动治疗同场友军，其基础治疗为当前伤兵40%加本队有效智力40%，冷却30秒；袁绍本队实际获得主动治疗时武力、智力各+8并获得80护盾10秒，触发冷却10秒。临时骑兵到期、袁绍脱战且仍同路时存活兵与伤兵归队；袁绍已溃败或离场则依当前退场规则处理。AI与玩家共用技能入口。

瞋目横矛｜张飞主将野战普攻减伤15%；主动获得现有「掩护」12秒，冷却35秒。同场己方受普攻或主动技能实际兵损时，针对同一攻击者每2秒最多一次掷骰，50%概率施加1层「虎威」并获得1层「瞋目」；虎威被免疫或抵挡不影响瞋目。虎威最多4层、持续12秒、每3秒按张飞有效武力每层4%造成持续兵损；瞋目5层消耗后以有效武力60%反击，眩晕2秒的概率为20%加每层虎威10个百分点，同目标每10秒最多判定一次，连续脱战5秒清空瞋目。反击、虎威周期伤害及掩护转移不再触发威慑。「仁心虎济」主动治疗同场最多3支低兵力比例且有伤兵的友军，每支治疗其当前伤兵15%加有效武力30%，同场敌军虎威每层使武力部分增加5个百分点、最高70%，不消耗虎威，冷却30秒。治疗与负面状态遵守现有规则。

业火焚舟｜吕蒙主将野战首次接战向当前敌军施加1层业火，脱战5秒重置。敌军有效普攻机会或成功主动施法后，每4秒最多判定一次，50%概率反制，分别造成有效武力10%与智力15%的直接兵损并尝试施加业火；施加成功后50%概率将1层转移至同场业火层数最低的其他敌军，并列按ID，目标不接受则原层不减。反制与周期兵损不能递归。业火每目标最多4层、持续12秒，刷新不重置周期，每3秒每层按有效智力4%基础值结算，可被护盾吸收；来源离场采用上次施加时智力快照。「溃敌养锐」使业火周期伤害提高20%，受错令时暂停增伤、反制和主动施加负面后的被动护盾；主动选择至多2个同场敌军各造成智力30%直接兵损并施加1层业火，冷却30秒。吕蒙本人主动施加负面状态成功时本队获得60护盾8秒，一次施法至多一次，冷却10秒。免疫、抵挡、反计及护盾规则照常生效。

本文件描述已实现接口；[框架设计](SKILL_FRAMEWORK_DESIGN.md) 索引后续方案与历史稿；旧稿拟定的 schema 和提案不能作为可调用接口，具体支持范围以本页和源码为准。多来源持续状态、通用主动包、战场光环、占领成长和内政生命周期现已接入，全部复用v20可选运行记录。

败退中的武将保留owner，但city/army/transfer均为null，并带有retreat字段。skillAvailability对所有主动施放技能返回away（包括势力范围技能）；不提供驻城或随军属性。归队计时不应用技能移动加速。

## 廖化的整

九伐中原中，廖化为主将时复用同战场溃散伤兵接收。野战选定首要目标后，锁定廖化的敌军可改打尚未被敌军锁定的本方队伍，同一支友军只承接一次改目标。强制嘲讽和混乱照常结算。

`hero.jiufaZheng` 为 0～5 的整数，旧档缺记录时从 0 层开始。「元俭督军」在 236 年 10 月起、廖化仍属蜀时自动达成，授予时额外增加 1 层，沿用同一上限。廖化发动「归军」并实际抵达所选己方据点时，按归军治疗前的伤兵人数，每满 40 人先得 1 层。额外入仓粮草为该人数乘此时的层数，受粮仓容量约束，随后扣 1 层。普通入城、改道停在中途据点、占领以及撤退均不结算「整」。

## 邓艾的储

九伐魏国完成「邓艾督屯」后，邓艾实际驻守的魏国城池最终征粮速度乘 1.25，粮仓容量乘 1.2。调离后超出新上限的库存可正常消耗，降回上限以下才继续入仓。只有自动征粮实际入仓的增量记入 `hero.jiufaReserveGrain`，每 300 粮一层，最多五层，满层不再积进度。带兵出征时移走全部整层，未满一层的进度保留。出征校验通过后才扣层。

`army.jiufaReserve` 保存出征所用层数和首击消费状态。每层抵消道路移速与攻击伤害减益的 15%，后者仅作用于道路倍率。出征首次对敌方据点守军打出普攻时，首击额外乘 `1+0.8×层数`，命中、未命中与格挡均消费。连击附带的一击单独结算。回城、溃散或失去邓艾主将时结束。旧档缺少可选字段时从零积累，在途部队无本次出征加成。

## 王平的守

仅九伐中原使用王平的 `hero.jiufaGuard`（0～5）。「王平督汉中」实际授予时，仍属蜀国的王平获得首层。达成后，他在蜀属汉中、阳平关、白水关或葭萌关驻守，且据点正受敌军围攻时，入城部队实际补入至少 100 名可战兵即可加一层。只计算本方单支援军实收兵力，出征回城、撤退、溢出返程与运输卸兵不记为援军。每场围城的去重标记保存在 `city.jiufaGuardReinforced`，围城解除或据点易主时清除。旧档缺少记录时从零层和未登记该场增援开始。

`siegeGarrisonDamageTaken` 是攻城方普通攻击对驻军伤害的独立乘区，每层乘区修正 −2 个百分点。每次结算按王平当前归属与驻地读取，五层时乘 0.9。

## 本次已确认规则对应的公共接口

- `troopLimit(state,heroId)`：正常基础上限加`capacity/troopLimitBonus`，不硬编码最终400；仅当前主将，副将不叠加。张角/何进共用。
- `departure`：成功send后调用一次。`departureMorale`只改变这次新队士气，可用`max`限制上限；`grantSortieStatus`调用`applySortieStatus`，可选`bonusDamage:(0,1]`只随该次出征状态条目落盘（当前仅冒进），在`damage`钩子且`damageKind=normal`时按`damageDealt`百分比实时折算，不占`modifiers`数组；validate对非法值、负向或错类型条目拒绝，旧档缺字段视为无加成；玩家、AI、技能派兵共用，不在tick或validate补发。
- `applySortieStatus(state,army,type,source,options)`：保存`until:'sortieEnd'`与兼容既有查询的有限期限哨兵；真实release负责结束，经过城市不结束，容量返程也不继承。只允许军队；焚仓/背水已有明确最长时间，不接受此无秒数接口。字段沿用v20可选状态，伪造寿命或把它放城市拒绝导入。
- `siegeArmyWear(state,army,city)`：每队的基础损耗×自身属性，再读`siege/siegeContribution`。合计后交给`siegeWear`第五参数base，叠乘多队及守方修正。旧四参数调用仍表示一份基准的查询；实际攻城已逐队合计。
- `preparedStrike`：afterDamage规则声明damageBonus，并选择injuryBonus或lossStatus/lossDuration，必须on:'hit'且有cooldown。普通攻击计算前读准备状态，实际出手时消费CD（未命中/格挡也消费，缴械导致未出手不消费）；实际兵损>0才独立判伤或附加状态。缺省injuryBonus不额外抽伤将签。不产生递归攻击，冷却复用hero.skillCooldowns，副将代伤/免疫取攻击前快照。
- 无冷却主动技仍走完整quote/cast；同名状态刷新，失败不消费。军议已授予效果不随施法者离城或失城失效，原定期限继续；实际入城/覆灭解除名额，满城返程不保留军议效果。

专项：`test-skill-departure.cjs`、`test-skill-strike.cjs`。共享规则、关键边界与实现状态见[决策清单](SKILL_PENDING_DECISIONS.md)。

## 关口征兵与地形减速

capacity/recruitmentBase以原始rate为基数，技能floor开启关口征兵基数1；capacity/recruitmentLimit对关口同样查询，结果不超过CONFIG.passCapacity。recruitmentRate使用派生基数，继续应用统一生产修正；cityRecruitLimit(c)无state仍返回原始规模基数，粮仓/驻军容量不受影响。关口离城即失效，无写回、无迁移。UI以实际自动征兵上限判断“不能征兵”，不能只看isPass。durabilityRatio补到siege钩子，严格小于50%才减耐久损耗。山地城市没有标签时不匹配重门之策。

terrainSlowReduction取(0..1)，与轻装的50%减速减免取最大值，只补地形速度的损失；不免地理绕行或渡河，不与轻装重复放大。recruitmentLimitRatio=可战驻军/cityRecruitLimit(c,s)，不包含grain/2临时门槛。专项：`node tests/test-skill-pass-recruitment.cjs`。

## 驻扎事件、伤兵转化与协同条件

campEnter仅在合法主动驻扎false→true时派发，复用skillEvents规则记录。trigger.once=sortie、consume=applied仅允许单个healWounded(self, ratio)动作，ratio为(0,1]；`unitDefeated`规则也允许单个healWounded(self, ratio)，要求trigger为空对象且effects长度为1，与campEnter共用同一校验但不写入出征事件记录。实际恢复为0不消费、不启动冷却，成功才设置sortieUsed，禁止混合部分成功动作。重复设置true、被动集结、读档和保持驻扎不派发；正常入城释放旧事件。旧在途档缺失出征事件记录仍沿现有兼容政策不补首次奖励，有合法记录则完整保留。

casualty/woundedRatio以CONFIG.woundedRatio为基础并限制到1，各兵种与总伤兵使用同一比例。applyCasualties统一接收state，只统计真正扣兵、延迟损失在兑现时查询；覆灭仍按原规则清理伤兵。战场coattack/friendlySupport事实供condition、sustain、morale使用，排除自身与盟军；targetIsCurrent保证受到攻击时来源等于本队锁定目标，不能把其他敌队的伤害一并减免。自然士气沿原moraleLoss查询，不影响饥饿状态或直接扣士气。

专项：`node tests/test-skill-medical-cooperation.cjs`。

## 疗养与驻扎恢复

recovery钩子提供woundedRecovery与campMoraleRecovery，同类技能百分比相加后乘恢复钟，已有休整/疲惫状态倍率及有效供粮秒数另乘。woundedRecovery同时供自然疗养和疗伤状态的脉冲速度使用，恢复人数统一走healWounded；驻扎士气仅加快自然驻扎计时，不放大主动加士气。角色和位置即时派生，无新存档字段。专项：`node tests/test-skill-medical-recovery.cjs`。

## 君主、治理网络与报价

`skillSourceFacts`提供sourceRuler、sourceResident、sourceGovernor和sourceCityDistance（同城0、当前存档一跳1，其余未知）；目标侧另有hasGovernor、residentCount、commanderIsRuler和region。远程角色不会被误当成本城驻将，所有来源仍先按同势力过滤。外交查询同时读取使臣与现任君主，envoy规则仍只对真实使臣生效；cityCountGap仅统计普通城市。

modifier新增floor操作，取各下限最大值，最后仍受cap及查询上限约束；受攻生产倍率以0.5为基础，荀彧0.7与满宠0.8不相加，整备另乘。repair/wallRepair只用于自然修复。cityRecruitLimit(c,s)含技能、无s保留规模基数；recruitmentCeiling(c,s)再受grain/2限制。驻军、粮仓、金库继续使用规模基数。

researchGrainCost、researchMoneyCost、researchDuration均由researchQuote返回，玩家/AI实际支付使用相同报价。折扣研究可选保存active.duration，须为有限正数、不大于定义时长，readyAt必须等于startedAt+duration；无字段旧档按定义时长，后续不以当前内政官重算。setFactionRuler在撤换后立即裁切超过新上限的城市耐久；增加上限不补耐久。

专项：`node tests/test-skill-governance-network.cjs`。

## 条件事实与出征配置复用

本批17条技能不增加武将专用引擎分支。`departureRule`、`sortieStatus`、`departureMorale`只组装原有出征动作；许褚沿用`officerContribution`指定might，读取原始武力。其他技能复用sustain、afterDamage、battleEnter与modifier规则。

- `targetMorale`、`moraleGap`读取本次opponent；缺失目标时保持未知，不启用阈值规则。
- `grainFull`只在城市production查询中按grain≥cityGrainCapacity派生，含科技和技能容量、兼容旧档超额库存；capacity查询不反查production，避免递归。
- `adjacentOwnCityCount`使用当前存档roadsFor的一跳集合，统计同势力普通城市，去重、不计盟城/关口/两跳城市。
- 首次接战沿用每次出征once:'sortie'，五秒窗口从接战开始；曹仁仅复用铁壁内置城防减半，郭淮关口奖励需新的接战事件，冷却到期不自行重发。

专项：`node tests/test-skill-confirmed-conditions.cjs`；目录逐条模拟与读档见`test-skill-catalogue.cjs`。

## 来源、主动包与生命周期

新增公共适配器及钩子：

|接口/规则|职责|
|---|---|
|skillFacts / skillContext|派生真实攻城、道路、目标状态、兵种比例、同目标己队、同战场兵力和源将原属性比较；缺失事实不启用规则|
|dispatchCost / campSupply / arrival|粮费、最近供粮城与部队折扣、实际入城人数补粮；combinedSkillValue按来源/技能/规则去重|
|sustain / sustainStatus|条件有效期间按来源维护状态，syncSkillStatuses只增删该来源|
|condition / chargeHit / allyInjured|持续受攻条件、有效首次骑兵冲撞、新受伤通知；仍走eventMemory及英雄冷却|
|castPacket|选择self、incomingEnemy、roadEnemy、siegeCity或currentEnemy，整包预检后提交状态、士气、粮费或限时数值修正|
|aura / battleReduction|真实野战中自身及至多两支兵少己队减伤，实时重选，同skillId不叠|
|civil / peaceWindow、departureBonus、reduceRecovery|和平资格、受攻保留、离任保留、每次占领整备缩短|
|capture / careerGrowth、captureMorale|不同据点的封顶永久有效属性、占领士气回复与邻城波及冷却|

新增modifier项包括dispatchGrainCost、campGrainCost、arrivalGrain、publicSupportDecline、riverSlowReduction、criticalChance、seeThroughAttack。criticalChance的add为概率百分点（.2=20个百分点），上限1；seeThroughAttack只在本次普攻视图与结算中读取，不给攻击者永久看破。状态白名单免疫通过statusType条件过滤；只有无类型negativeImmunity才同时免疫新伤。publicSupportDecline区分siege/damage，只修正自然下降；直接技能扣民心仍走原通道。riverSlowReduction只恢复渡河惩罚的一部分，不免除地形减速。

baseOnly=true的百分比仅计算基础项：总值为(base+add)×(1+普通percent)+base×baseOnlyPercent，然后裁上下限；张昭使用此标记，不放大固定额外技能产出。

普通applyNamedStatus仍在公共槽effect:type同名刷新。持续或需离城撤销的授予另带skillGrant={skillId,ruleId}和绑定来源ID，独立保存层数与护盾，查询合并为一份同名效果；离城只移除本来源。来源条件与孤立实时过滤。普通疗伤与持续疗伤并存只付一次周期；奋战更新各有效来源但只取最高层；盾消耗同步扣各有效来源，不能通过轮换来源叠盾。statusNames同名只显示一次。

限时数值包带skillModifier={skillId,ruleId}，存档校验规则引用及完整modifier清单，只作用于普通攻击；UI显示技能名。延迟状态可带startsAt，定身与后续迟滞使用绝对起止时刻，读档不重新开始。旧状态无这些字段保持原行为。

新增主动定义runtime='lazy'，旧必需键zhao:jiuzhu/cao:xietianzi不变，新键仅首次施放创建；未知键和非法次数拒绝。九条共用主动配置共用listSkillActions/listSkillTargets/quoteSkill/castSkill；未增加新技能AI自动施放策略。

firstAttack=true的afterDamage规则复用sortieUsed，首个正常攻击结算即消费，无实际兵损则不发奖励；chargeHit的once='sortie'独立于每次野战的兵种chargeUsed。battleEnter的consume='eligible'用于张苞：有较早入场的己方队伍才消费，普通首战技能则按首次接战消费。禁言沿用既有定义级冷却过滤；首次接战事件仍在受抑制时消费资格，不延后补发。已授予的持续状态不因禁言被驱散，来源角色和条件仍实时检查。

city.skillCivil={version:1,owner,peace,recovery,retained}按需保存：peace为{heroId,skillId,since,besieged,until}或null，recovery为已消费的技能ID数组，retained为{heroId,skillId,until}数组。易主清空；直接撤职不创建departureBonus。hero.skillCareer按skillId保存已计入的不同城市ID，使用配置max校验上限，原属性不改。city.skillCaptureUntil按skillId保存邻城波及冷却。均严格校验引用、类型、唯一性及截止时刻；无关旧档不添加空对象。

专项：test-skill-resources.cjs、test-skill-contexts.cjs、test-skill-active.cjs、test-skill-lifecycle.cjs。test-skill-catalogue.cjs核对完整规格的唯一绑定，并分别做野战/守城及存档往返。DOM适配器验证部队技能按钮，不能代替真实浏览器验收。

## 使臣与外交报价

`factionAllianceQuote(state, proposer, target, envoy)`是纯计算，返回`{chance,duration,successCooldown,failureCooldown}`；`factionAllianceChance`包装其chance。它不验证能否立即提交交涉（冷却、灭亡、结束等仍由alliance检查），不会消耗随机数或改变存档。只有envoy.id匹配state.heroes中合法己方驻城、无army/transfer/retreat的武将才提供技能；不把其他驻将或该英雄的governor身份加入外交来源。普通兵损状态及城市孤立不扩展为外交禁令。

`envoySkill`/`envoyRule`模板生成envoy范围的diplomacy规则。数值项为allianceChance（0～1，add .1即10个百分点）、allianceDuration（秒）、allianceFailureCooldown（秒）；条件事实siteCountGap=己方据点数−对方据点数、besiegedSiteCount=己方正在受攻据点数。两项每次报价重算，不保存。

新增modifier操作`cap`：所有加法/百分比结算后裁到该上限；多个cap取最小值，不参加减伤或产出排名，不与其他上限相加。定义只接受有限非负cap；调用方提供的max继续作为上限。命名状态的存档modifier仍只允许原add/percent，本批没有扩展状态格式。

alliance先做原有合法性检查，再重新报价、抽签一次、按成功/失败结果写入allianceReadyAt和allianceExpiresAt。不接收UI缓存报价；成功盟期和失败冷却均复用v20原字段，不因换使臣、转移或读档而刷新。此接口支持任意有效势力对的报价；实际外交提交仍为现有荆襄玩家入口，不新增AI交涉或黄巾战局。专项运行`node tests/test-skill-diplomacy.cjs`。

## 容量、研究与攻城减损查询

第五批复用`statRule`，新增`capacity`（grainCapacity/moneyCapacity/maxDurability）、`research`（researchGrainCost）、`siege`（siegeWear）三个查询钩子；新增字符串事实`siteKind=city/pass/army`，由目标即时派生，调用方不能覆写。`unitKind`仍为city/army。

第五批容量先计算科技，再乘技能容量倍率；扩容不补资源。失去内政官或技能受孤立抑制后，粮钱超额保留并暂停新增，耐久超上限即时裁定，恢复技能不补耐久。研究由所选支付城实时报价，保留小数，UI、AI预算与提交扣粮共用；已付款研究不因离任重算。攻城耐久减损先合并同一来源同一技能的规则，再对同一技能的多个来源取最强，不同技能百分比相加，最后与政治、科技、铁壁和攻城方倍率相乘；普通伤害减伤仍用原100%/50%/10%排名。无新增存档字段。

`cityGrainCapacity(c,s)`、`cityMoneyCapacity(c,s)`、`cityMaxDurability(c,s)`必须传入state，才有科技和技能效果。`researchQuote`纯计算，`startResearch`重新报价后扣除；不可缓存折扣写回科技定义。`siegeWear`同技能去重按稳定skillId，不按中文名字，也不影响damageTaken排名。`clampCityDurability`在任免、出征/调遣卸任、城市状态授予与每步结束调用；validate仍严格拒绝超出有效上限的耐久。测试：`node tests/test-skill-capacity.cjs`，包括实际AI预算与DOM报价展示。

## 定义与数值查询

`SkillCatalogue.createRegistry(definitions, bindings)` 校验并深度冻结目录；`bindings` 为武将ID到技能ID数组。正式定义放在skills.js中创建默认registry的位置。一个逻辑技能使用一个ID，以`rules`容纳多个触发点或独立条件，共用次数与冷却。规则ID在同技能内唯一，hook和scope可继承根定义；兼容旧式单hook/effects定义，但不能把根effects/when/condition与rules混写。`registry.byHook[hook][skillId]`为冻结索引；`hasHook(def, hook)`检查技能是否包含该触发点。根`effects`只保留主hook的兼容视图，实际查询必须按rule筛选。

```js
const registry = SkillCatalogue.createRegistry([{
  id: 'example-grain', name: '产粮示例',
  hook: 'production', scope: 'faction',
  effects: [{kind: 'modifier', stat: 'grainProduction', operation: 'percent', value: 0.1}]
}], {liu: ['example-grain']});
const effects = GameEngine.skillEffects(state, city, 'production', {}, registry);
const output = SkillEffects.modify(baseProduction, 'grainProduction', effects);
```

范围：commander仅当前主将；officer包括当前主将、副将或本城驻将；resident仅本城驻将；governor仅本城实际任命且合法在任的内政官；faction为同势力所有未下野武将，出征和调遣不失效。collect对每个来源的同一规则去重，输出保留sourceId、skillId、ruleId；减伤和生产排名按来源＋逻辑技能合并，不按规则重复占位。驻军主将沿用城中统率最高者；无将部队不凭空获得主副将效果。

`when`可按battle、targetKind、terrain、damageKind、unitKind和role筛选，值为允许值数组；不同条件之间为“且”。role检查来源武将角色，其余值由调用方上下文提供，缺少条件值时不生效。

`condition`支持`{all:[...]}`、`{any:[...]}`、`{not:...}`及`{field,op,value}`。数值字段为publicSupport、troops、cavalryRatio、archerRatio、shieldRatio、mightGap、recoveryRemaining；字符串字段为battle、targetKind、terrain、damageKind、unitKind、waterType。unitKind由引擎提供city/army；mightGap仅由普攻造成伤害查询提供，取本队与目标伤势、副将及技能修正后的有效武力之差，不带入守方减伤查询，缺失时条件不生效。数值比较为eq/ne/lt/lte/gt/gte，字符串仅eq/ne。缺失事实为未知，取反也不能使其生效；未知字段、类型错误、函数及任意属性路径被拒绝。引擎自动提供单位民心、兵力及兵种占比，战斗/地形事实由调用点传入。例如刘岱使用`{field:'publicSupport',op:'gte',value:80}`，直接比较未取整民心。

第四批的`statRule(id,hook,values,condition,when)`在目录内部生成同一父技能下的数值规则，governance模板继续用于任职加成。`recoveryRemaining`仅为城市查询提供`max(0,recoveryUntil-state.time)`，不修改原截止时刻；缺失仍按未知事实处理。`waterType`支持when或condition筛选，真实伤害入口从battleTerrain读取river/greatRiver（非水路为null）；仅声明条件不会凭空产生道路事实。当前比例字段沿用cavalryRatio/archerRatio等，以可战兵力实时计算，不将伤兵计入分母。新增条件不保存到存档，统一运行`node tests/test-skill-conditions.cjs`。

`officerContribution`效果的`ratio`为0～1，`attributes`可省略（四维全选）或明确指定command/might/intelligence/politics中的非空不重复数组。它在正常副将最低项补强后，按来源原始属性增加指定维度，不修改原属性、不重新选择最低项。马谡仅贡献智力20%，赵云仍贡献四维10%。孤立等来源过滤统一作用于这些规则。

一般数值为 `(基础值 + 所有add之和) × (1 + 所有percent之和)`。percent用小数（0.1代表10%），可为负；默认下限0，上限由调用者以`{min,max}`指定。政治加成、城防、士气等现有规则的先后顺序由引擎负责，不把不同结算层全部混成一组倍率。征兵基数为rate×0.75（`CONFIG.recruitmentPace=1`×`CONFIG.cityProductionPace=0.75`），产粮为grainRate×0.75、税收为moneyRate×0.72（均不写回存档）；先乘民心倍率和内政官政治，再应用production技能，随后叠乘占领整备0.4、交战0.5及各资源对应科技，关口仍为0。固定技能产出不受基础0.75影响。民心低于20直接返回0，技能加法产出也不能解除停产；publicSupportProductionFactor在民心20～80以下返回0.2＋(民心－20)×0.7÷60，80及以上返回1。

技能百分比减伤按同一目标上当前有效技能排序：最高取100%、第二取50%、第三取10%，第四及以后不计。例如30%、20%、10%、5%合计为41%。同一武将同一技能的减伤条目先合并，不同武将的同名技能各算一项；技能失效、离城或角色变化后重新排序。适用于部队与驻军，不改变技能作用范围；仅处理技能来源的受到伤害百分比降低，统帅、城防、兵种、状态减伤及易伤仍按原规则结算，其他技能增益不受影响。不额外增加50%减伤上限，普通攻击最低1点规则不变。

实现约定：modify对带sourceId、skillId的负值damageTaken/percent按来源与技能分组，再以100%/50%/10%权重汇总；无技能来源的状态modifier不参与排名。输入数组不修改，不新增存档字段。

城市的征兵、产粮、税收与民心自然恢复技能加成分别结算：本城内政官提供的技能加成全额计入，不占排序名额；其他武将的有效正向技能加成从高到低按100%、50%、10%计入，第四项起不计。同一武将同一技能的同类条目先合并，不同武将分别计入；固定数值与百分比分开排序，仍先加固定数值、再乘百分比。更换内政官、离城或技能失效后即时重算；政治属性、科技、负向修正、状态效果及招募令速度不参与此排序。publicSupportRecovery仅修正和平且城防不低于50%时的自然恢复；自然下降技能另走publicSupportDecline，不参加正向恢复排名。税收与民心恢复通过production钩子的moneyProduction、publicSupportRecovery接入；此排序不新增存档字段；新增5条内政技能已使用该接口。 collect根据城市上下文标记rankCityBonus，modify仅对带该标记及sourceId、skillId的正向modifier应用资源排序。

已列出的数值项：movementSpeed、damageDealt、damageTaken、recruitment、grainProduction、moneyProduction、publicSupportRecovery、maxDurability、moraleLoss、recruitTokenRate、cooldown、moraleFloor、negativeImmunity。新增项需扩展白名单和实际消费该项的引擎逻辑，不能只写定义。

## 触发、冷却与非数值效果

已接入diplomacy、capacity、research、siege、production、attributes、morale、status、movement、damage、capture、cast以及battleEnter、combatTime、afterDamage、shieldDepleted、unitDefeated；yearChanged、factionDefeated仍为协议预留。当前年月与四季只是根据state.time换算的界面显示，跨年不触发yearChanged。未来增加触发时统一调用skillEffects，以当次快照构建上下文，不在武将专用分支复制计算公式。

`availability(def, runtime, now)`检查冷却和次数，`activated(def, runtime, now, cooldownReduction)`返回新的运行状态，不直接修改原状态。runtime为`{readyAt, uses}`，时间单位是游戏秒，readyAt时刻即可再次使用；maxUses未填为无限，cooldown未填为0。冷却缩减最高100%。这些是纯接口；engine.castSkill负责校验目标和资源、提交效果，成功后再提交冷却与次数。UI提供救主和挟天子按钮，v9持久化skillRuntime和dispatchBans。collect不会自动检查主动技能冷却，施法调用方必须显式检查。

除modifier外，还预留damage、status、order、resource、attribute六类中的五类效果；每项必须指定handler字符串。`SkillEffects.plan(effects, context, handlers)`先检查所有处理器均已实现，再调用处理器生成计划数组。处理器必须是无状态修改的纯函数；plan本身不等于执行；当前castSkill对已实现的救主/挟天子进行校验并提交。单位状态经applyStatus统一校验与负面免疫检测；同ID替换，到期清除，不把伤害或势力禁令视作部队负面状态。

效果处理器由代码注册，不接受存档函数。普通伤害、百分比伤害、城市资源变化、属性永久成长等共享处理器可被多个技能定义复用。实现新机制时同时补真实触发、UI、旧档迁移与行为测试；接口测试入口为`node tests/test-skills.cjs`。

### 共用主动技能入口（第一批）

- `listSkillActions(state, heroId)`列出主动技能的id、name、description、scope、maxUses、uses和availability。
- `listSkillTargets(state, heroId, skillId)`返回`{id,kind,quote}`候选列表；kind为city或army，不可用目标也可返回失败报价供UI说明。
- `quoteSkill(state, heroId, skillId, targetId)`纯预检来源、规则条件、全部动作、目标、路线、兵粮钱、次数和冷却，不修改状态或随机序列。成功返回`{ok,heroId,skillId,targetId,plans}`；支援还在顶层保留troops/cost/moneyCost等兼容报价。失败返回`{ok:false,reason}`及可用的失败详情。
- `castSkill(state, heroId, skillId, targetId)`重新报价后提交，成功才记录次数和冷却；不接受客户端缓存的报价。`previewSupport`保留为救主报价包装。

engine内部按机制登记supportArmy、dispatchBan、dispatchArmy等quote/commit/targets；UI从目录生成按钮，AI按`ai:'dispatchBan'`选择同一报价与提交入口。未知处理器、重复动作和任一失败预检都会拒绝整包，当前支持的耗资源军令先提交。dispatchArmy必须是驻城、city限定技能的唯一规则及唯一效果，先复核报价再调用普通send，避免跨适配器提交产生部分扣费。其他动作按各自已登记的处理器校验，不是任意效果组合的通用回滚器。

存档继续v22，运行键保持`zhao:jiuzhu`、`cao:xietianzi`；合并救主副将/龙胆免疫片段不重置已有次数。支援当前仅允许speedBonus=1，禁令duration至多120；v20的support/dispatchBans仍严格限制既有技能来源与记录数量，不能仅复制定义就启用其他英雄的主动技。增加主动技、任意速度或多禁令前，须完成新运行schema及旧档迁移。第一批专项为`node tests/test-skill-framework.cjs`，UI提交链为`node tests/test-battle-ui.cjs`。

## 公共战斗事件（第二、三批）

事件规则必须写在`rules`中，附带`trigger`。目前支持五类，复用相同sourceId/skillId/ruleId身份、角色与条件查询：

|hook|trigger示例|实际结算入口|
|---|---|---|
|battleEnter|`{cooldown:true,opensWindow:8}`|单位新战斗会话开始、当步普通伤害计算前；连续脱战5秒才结束旧会话，换目标不重开|
|combatTime|`{every:20,resetAfter:5}`|只加本步真实交战秒数，周期扣除后保留余数；城市取各到场敌军交战时长最大值，不相加|
|afterDamage|`{on:'hit',cooldown:true}`或`{on:'loss',window:'enter'}`|本轮统一扣兵和状态反击结算后，从已计算的普通攻击记录派发，不递归生成攻击|
|shieldDepleted|`{grant:'enter'}`|限定本技能、本人、当前单位和原授予窗口；仅伤害真正耗尽护盾后排入本轮末尾，不在吸盾过程中递归执行|
|unitDefeated|`{cooldown:true}`|本轮归属确定且实际敌军部队覆灭后；来源存活才派发，城市耗尽不派发|

`every`为0.25～3600游戏秒；省略resetAfter代表脱战仅暂停，填写5则连续脱战满5秒清余数。`cooldown:true`使用根定义cooldown，按武将＋逻辑技能保存；非冷却规则不检查此门槛。`opensWindow`必须绑定同期限、单个自身状态；同技能后续规则通过window引用其规则ID，一个窗口最多一个消费规则（window与grant合并检查）。窗口要求原来源状态仍有效且未消费；自然到期、驱散或被其他授予替换均失效，不依靠“同名状态还在”续资格。

`on:'hit'`要求普通攻击计算为正数，盾吸收也计命中；`on:'loss'`还要求该击实际扣兵大于0。实际扣兵根据吸盾、掩护、延期、合并兵损和目标剩余人数折算，过量部分不重复归功；不把DOT、反击、连环或独立技能兵损记为普攻。普攻内的连击作为一次攻击事件。先完成本轮原有伤害，再应用事件状态，禁止通过回调额外反击或追溯本轮伤害。来源存活才执行；被击溃目标跳过目标动作，其他有效自身动作仍提交。

`castPacket` 的 `mostTargetedFriend` 在野战施放时选同战场被敌军锁定数最多的一支其他本势力部队。同数时按可战兵力升序、军队ID决胜。没有符合条件的部队时跳过该包。夏侯惇的新伤减伤复用 `officerInjured`，限本人新受伤且担任部队主将。两项效果均复用 `grantModifiers` 的存档格式。

主动castPacket的数值包可选`negative:true`，仅接受非self目标、damageTaken/percent正值（≤1）。applyModifierGrant将其作为真实负面交给免疫、洞察及反计，仍仅作用普攻；负面按skillId+ruleId刷新，正面保留原按施法者身份的规则。skillModifier校验同时核对数值、负面属性、绑定和ID，负面允许外部来源与反射，沿用v20原有状态字段。庞统连环由chain30秒和此数值包10秒组合，显示“连环（普攻易伤）”；专项test-skill-lianhuan.cjs覆盖期限、阵营角色、通道、免疫/反射、刷新、存档与DOM。

主动`forceReturn`订单动作共用`roadEnemy`选择器和固定资格`weakerCommander/notEngaged`：预检当前交战、双方有效武力、主将与撤离限制后，反转from/to和progress，清除集结/支援/驻扎，使用现有march记录返程。本人担任主将时读取armyCombatStats，副将/驻城读取本人有效属性；目标主将使用部队有效属性（含伤势和副将补强）。不追溯历史交战，不给予无敌或位移，到达后沿用正常敌我关系。专项`test-skill-force-return.cjs`覆盖军令、存档及DOM。

`entryImpact`为受限接战动作：仅battleEnter、army/field、once:sortie、target目标；参数attribute、ratio、maxRatio，按双方较少可战人数计算。先快照并加入本轮hits，再统一扣兵，复用troopLossHit/dealTroopLoss通道，不发出普通命中或再次接战。铁骑独立冲击不受骑兵/地形限制；另以damage/chargeBonus仅乘骑兵冲撞额外贡献。

`combatGrowth`仅commander/army的combatTime单动作，带attributes、maxStacks，周期来自trigger.every且禁止resetAfter。v20可选hero.skillCombatGrowth以“skillId:ruleId”保存{clock,stacks}，clock小于周期、stacks整数且不超过上限，满层clock必须为0；严格核对绑定。战斗时增长，脱战/入城/败退保留，旧档缺失不追补，新局未交战不创建空记录。有效四维读取成长后再算伤势，原属性不变。专项test-skill-tieqi.cjs与test-skill-combat-growth.cjs各8项。

事件grantStatus可选`durationMode:'minimumRemaining'`：已有同名状态剩余时间达到指定值则原样保留，否则按指定秒数补足；不可与消费窗口或来源绑定tether混用。飞将复用此模式、movementSpeed、battleEnter、combatTime及unitDefeated，无专属存档字段。

本批动作白名单为`{kind:'status',handler:'grantStatus',target:'self'|'target',status,duration}`及`{kind:'resource',handler:'changeMorale',target,amount,max}`；士气回复上限不高于110；负值仅允许target，使用共用changeMorale保留坚毅与士气下限。周期/盾碎/击溃仅允许self；接战、命中、冲撞和条件事件可指当前目标。整包先核对状态与目标，再调用applyNamedStatus/changeMorale；免疫属于合法触发，不返还冷却或窗口。每规则最多16个动作、每技能最多32条事件规则。事件技能暂不支持maxUses，也不允许同一逻辑技能混入cast规则，以免事件冷却与旧主动运行键出现两套记账；这类技能等待共用运行schema。接战独立兵损仅允许受限的entryImpact；递归伤害动作、多模式军议授予仍未开放。

`battleEnter`可加`once:'sortie'`，要求commander/officer范围及`when:{unitKind:['army']}`。本次出征首次满足规则条件的接战消耗资格；首次野战不会被先前攻城消耗，也不要求先脱战5秒。临时禁言/孤立阻止动作但不推迟首次接战。真实入城后重发新军队才重开，经过中转城、撤离、换目标与读档保持原次数。与普通会话窗口不同，出征窗口不被5秒脱战清空，仍受原授予的期限、替换和消费限制。

`shieldDepleted`的grant必须引用本技能授予shield的opensWindow规则。自然到期、驱散、刷新/替换不派发；DOT绕盾和看破绕过自身盾不视为耗尽。护盾来源校验包含sourceHeroId/sourceUnitId、skillId/ruleId及at对应的windowUntil。一次耗尽只消费一次，奖励不追溯原伤害。

出征首战标记只在实际入城或覆灭后结束；换目标、跨城经过、撤离和读档不刷新。首次符合条件的接战若被禁言等暂时阻止，也消耗本次机会，不延后补发。原状态窗口保留到自身到期，不因短暂脱战重开；护盾耗尽奖励在本轮伤害及原有反击结算后生效，不反打击破护盾的那笔伤害。旧档缺少出征次数记录时保守视为已使用，下一次真实出兵恢复资格。

击溃归属与同时扣兵分开计算：将吸盾、掩护、延期后的本轮即时损失，按来源单位ID的字典顺序分配目标剩余兵力，同来源保持包顺序；造成最后一份实际兵损的来源独占击溃。具名直接伤害、连环和反击保留来源，无来源的持续伤害或延迟扣损不追认击溃；不把旁观者当作击溃者。城市守军耗尽不是“敌军部队被击溃”，同轮已覆灭的来源不领奖。该归属计算不改原有同时扣兵、伤兵、反击与受伤数值。

引擎有事件武将在场时，将大tick拆成最多0.25秒的小步，保持UI常用步长下的周期和窗口行为；每个步长仍用道路相遇/实际到城时刻折算本步交战时长。没有事件技能的原11将战局保留原推进流程。

### 持久化及来源清理

本批采用v20可选字段，内部version=1；未采用设计稿的顶层skillState，也不改现有skillRuntime的两条主动技能记录。

```js
unit.skillEvents = {
  version: 1, owner: 'shu', active: true, idle: 0,
  rules: [{heroId:'dingfeng', skillId:'dingfeng.fieldAssault', ruleId:'enter',
    clock:0, windowUntil:8, consumed:false}]
};
hero.skillCooldowns = {version:1, readyAt:{'dingfeng.fieldAssault':60}};
// 开启追击或盾碎来源窗口的本次状态授予带此标识：
status.eventGrant = {skillId:'dingfeng.fieldAssault', ruleId:'enter', at:0};
```

出征规则的row另有`sortieUsed:boolean`，其他规则禁止该字段；false不能带已有窗口。内部版本仍为1，该新增字段仅对已绑定once规则的记录合法。

所有时间为游戏秒。记录只为有事件技能的单位/触发过冷却的英雄创建；新局无关人物不预建空条目。窗口和冷却截止时刻、周期余数、连续脱战钟、消费标记均随存档保存。来源离城或角色失效时删除对应单位规则记录，实际入城/覆灭结束军队记录，占城清除旧所属会话；英雄冷却随本人保留，换城或转属不能刷新。暂时禁言/孤立等效果过滤不伪装成离城，不删除既有英雄冷却。

validate严格检查对象键、内部版本、所属、来源/技能/规则绑定、角色、重复条目、周期余数上限、窗口及冷却的合法最远截止时刻。原有记录非法则拒绝，缺失单位记录或新增规则才做旧档初始化：正在交战者标记会话已开始，周期从0累计；缺失sortieUsed一律补true，不论当前是否交战，不补发未知历史出征奖励；重复验证不重置已有合法标记。新出兵从未接战状态创建。旧档没有事件人物时不新增这些字段。

专项：`node tests/test-skill-sortie.cjs`覆盖出征、盾碎、个人击溃、同名模板、实际武力与严格迁移；`node tests/test-skill-events.cjs`，覆盖接战与脱战门槛、守城并发、窗口替换、护盾/兵损、免疫、来源变动、三阵营、读档和非法记录；接口仍执行test-skills.cjs、test-skill-framework.cjs及test-hero-skills.cjs。

## 城市粮仓与出兵接口

存档自v8起采用city.grain，city.grainRate仍是基础粮/游戏秒。新局每方3000的总初始预算均分到所属城市和关口；粮草不共享，不随部队运输。关口不产粮，现有库存耗尽后不能再出兵；本轮未添加运粮机制。占城时余粮随城移交，45秒整备仅降低后续产量，不减库存。

`previewExpedition(state, fromId, ratio, heroId, attachment=null, deputyIds=[])`返回`{ok, reason, troops, cost, available}`。出兵先按主将带兵上限与比例确定人数，再检查源城库存（每兵基础2粮，叠加实际源城与主副将折扣后向上取整）；不足时拒绝，不自动缩减人数。此接口只报价和检查兵粮，不代替send的道路、归属、主副将合法性检查；最终出兵必须使用send，扣粮和发兵只在校验成功后发生。单独调遣仍由transferHero处理，不耗粮。factionGrain仅为界面统计。

旧v1～v7的合法势力库存均分到当前所属据点，最后一个接收余数；无据点势力的旧库存丢弃。v1～v3缺失库存仍先补每方3000。迁移后删除顶层grain，重复读档不得再次补给；v8缺失城市粮仓直接拒绝。

## 已确认的设计约束

以下条目是实现约束；若编辑表有新版本文字，修改前需先核对最终方案。

- 救主50%已实现；三策60%是原规划，尚未实现。出兵共用报价与send，受当前主将上限和出发城市粮草约束。
- 铁骑（未实现）：按目标当前兵力计算百分比损失，不受减伤；每次真正重新接战触发，不能每帧或换目标重复当作接战。
- 反间计、火计：反间计智力差用武将原始智力。火计对部队使用armyCombatStats得到的有效智力，包含副将补强。
- 凤雏（原耐久方案，未实现）：增加20点最大耐久，例如100变120；不立即增加当前耐久，需慢慢修复。接入时须同步扩展当前最大耐久校验上限。
- 辕门射戟等待定技能暂缓；关兴的新伤事件已接入；引擎通用受伤机制已实现，龙胆的negativeImmunity同时阻止新伤，已有伤势按累计脱战时间恢复。
- 全势力效果只要武将未下野就生效；同类效果通常加法累加，技能百分比减伤按前三项衰减。

当前heroSkills返回逻辑技能定义；skillAvailability只校验施法者、次数和冷却，quoteSkill继续校验目标及动作，previewSupport为救主报价包装。castSkill返回{ok,reason}，失败不得改状态；唯才的速度倍率由recruitTokenRate查询，君主招募概率由recruitmentChance查询，硬拒绝基础值0保持0。support保存skill、targetId、rally、destination、returning及可选shieldGranted，不保存函数或任意速度倍率；救主的support与普通跨城march、AI集结operation互斥，创建救主部队后移除send生成的march；AI防守补兵使用普通march，不得借用support获得双倍速度。救主队与目标实际进入同一战场后，shieldGranted锁定一次15秒目标护盾；旧档缺失该布尔值按未授予处理，但只有真实抵达战场才会提交。armyTravelTime在共用6地理公里/游戏秒的基础速度上读取支援任务应用双倍速度，地形与其他移动状态照常计算。战斗终止的转向规则见GAME_MECHANICS.md。

赵云副将属性在原有最低项补强之后计算，不参与“最低项”的再次判断。龙胆通过moraleFloor和负面免疫查询作用于当前主副将/驻将；applyStatus支持原`{id,negative,expiresAt,modifiers}`格式，命名状态由applyNamedStatus构造并额外保存类型与周期信息，modifiers每项含hook、stat、operation、value；只允许movement/damage/production查询，不允许自带可执行函数。负面效果进入时被拦截，已有负面效果在查询中失效并于tick清除。伤害修正在士气与取整之前，普通攻击仍沿用至少1兵伤害的下限，但缴械/眩晕直接返回0。

v9严格校验skillRuntime和dispatchBans；单位statuses和军队support为按需字段，存在时完整验证。v1～v8仅补缺失状态。所有具体技能行为见`node tests/test-hero-skills.cjs`，基础接口见`node tests/test-skills.cjs`。

## 命名状态

60种命名效果（效果表58种＋自定义乘胜与汉旗，另有洞察减伤、粮仓失火两种派生状态）通过GameEngine.applyNamedStatus(state,unit,type,duration,source)统一施加；完整定义、叠加、周期、混乱/连击/连环及兵损与民心接口见 [STATUS_EFFECTS.md](STATUS_EFFECTS.md)。状态来源是技能调用，不自动激活表内未实现武将技能。collect会忽略blockCooldown来源的cooldown>0定义；engine构造该标记，skillAvailability也检查禁言/眩晕。

士气变更统一调用GameEngine.changeMorale(state,unit,amount)，返回实际变化量；正数受威慑阻止，负数遵守士气下限。不要直接写morale绕过威慑。山路条件同时匹配mountain/gorge。新增状态的默认参数与运行计时见STATUS_EFFECTS.md。

新增状态调用与参数以[STATUS_EFFECTS.md](STATUS_EFFECTS.md)示例为准。applyNamedStatus第六参数可传{sourceHeroId}以识别主将/副将来源；外部状态必须传第五参数sourceUnit，避免被误认成自身状态。healWounded统一恢复伤兵，支持休整、封疗、容量及兵种继承；直接回复士气调用changeMorale，额外source及{sourceHeroId}参与孤立判断。dealTroopLoss默认直接伤害；持续兵损传{dot:true}，以绕过普通护盾。隐匿查询用isArmyVisible，不修改军队真实位置或交战权限。

军议技使用applyCouncilStatus(state,heroId,army,type,duration)，校验驻城及本人名额上限，默认支持单支存活目标。hero.councilArmy为可选v20字段，状态用councilHeroId关联，旧档不补字段、不改已启用技能。调用入口负责效果与来源合法性；具体技能仍需自行定义触发时机、范围、持续时间、消耗与冷却，不能只向技能目录写入handler名字就宣称已接入。运行node tests/test-effect-catalogue.cjs、node tests/test-skills.cjs及具体技能测试。

## 撤城运载事务

evacuateCity在cast钩子预检内政官身份、一跳己方目标和正数可战兵，报价不改变状态；施放重新预检后才整批转移资源和武将。效果定义统一配置troopRatio、grainRatio、wallLoss、productionFactor、duration。程昱坚壁清野复用evacuateCity事务：内政官选择一跳相邻己方据点，携80%可战兵和粮草、全部伤兵及驻将撤离，剩余20%兵粮消失，忽略领兵上限、不另收出征费用。原城保留归属和金钱，当前耐久损失80%，粮兵税产出再乘40%持续30秒。同行武将不作额外副将、不提供随军战斗技能；入城全部留城，覆灭全部正常败退。货粮先填目的城粮仓，再按实际接收兵伤人数结算正常入城补粮，均不超过容量；溢出返程不再携粮或武将。

v20军队可选cargo={grain,passengers}：非负有限粮货、唯一且合法的武将ID数组，武将必须同势力、army双向关联、无驻城/调遣/败退，不能重复主副将或跨队占用，不能与overflowReturn共存。仅主将/副将参与战斗技能查询，同行武将不能施放随军技能；release统一处理所有army关联武将。入城货粮清零后删除cargo，覆灭删除货粮。普通出兵仍最多一名副将。城市可选productionPenalty={expiresAt,factor}：有限非负截止时刻、0～1生产倍率，独立于可驱散状态，作用粮兵税并与原修正叠乘，到期清理。该字段随城市保留至原期限，不因易主刷新。

createGame与旧档不补这两个可选字段；validate严格校验存在字段及双向关系，重复读档不发粮、不续期。测试：node tests/test-skill-evacuation.cjs。

## 个人军议容量

沮授统筹仅将本人军议名额上限提高至两队，不影响其他军议师。当前他没有可授予军议技能，不生成主动按钮或效果。名额按存活目标队伍占用，同队刷新不重复占位，效果先到期也不提前释放；实际入城或覆灭仅释放对应名额，已授予效果按原期限保留。

councilCapacity(state,heroId)仅查询指定武将自身的capacity/councilCapacity数值，默认1，统筹floor至2，不走势力来源汇总。councilAssignments返回已占用的存活部队。applyCouncilStatus预检名额，成功授予后才占位；同队后续授予/刷新不重复占位。

沿用v20单目标hero.councilArmy字符串；占两个及以上目标时改用可选hero.councilArmies数组，两者互斥。释放后剩一队归回原字段，零队移除。数组严格检查至少两项、唯一合法军队ID和存在的军队引用；旧档不补数组，重复读档不续期/不放出名额。已授予效果不要求来源继续驻城。此接口不自动给沮授添加其他军议能力；王佐之才已接出征授予，其他军议技能按各自规则继续接线。运行node tests/test-skill-council-capacity.cjs。

## 穿关路线与突袭

邓艾渡阴平：主将可战兵严格少于300时，路线可穿中途敌方关口；不交战、不受关口驻军伤害、不占关、不补粮，普通道路敌军仍可拦截。目的地就是关口时照常攻关；到关时恢复到300人则失去通行权限并照常交战。首次成功穿过敌方关口时，本队获得一次「迎击」，保留至触发、入城或覆灭。穿关后本次出征首次进攻普通敌城，破坏当前耐久40%并恐慌25秒，每次出征只触发一次，入城/覆灭清除记录。山路与险峻山道免地形伤害减益和兵种正面加成受限，山地、丘陵免地形减速；地理绕行、渡河、敌方技能状态照常。

armyRoute(state,from,to,owner,unit?)新增可选部队预览；capacity/passTraversal允许敌方关口作为中间节点，仍禁止把敌方普通城市当中间节点或盟城当驻军目的地。send以previewExpedition实际人数、主将及副将重新求路，UI传同一预览；武将单独调遣、普通无技能军队仍走原通行规则。途中每次到关重新判断，战场unitHostile只排除该部队和所穿关口驻军的交战，道路敌军关系保持正常。无后续合法路线时走既有撤离回城流程，不凭空瞬移。

首次实际越过敌方关口后保存可选的 army.passRaid={triggered:false}，并按 passRaid.crossingStatus 授予出征期「迎击」。同一出征的后续穿关和读档均不补发，已有出征期「迎击」时沿用该状态。首次到达普通敌城且未被野战拦下时，siege/passRaid效果包按wallLoss、status、duration执行并设triggered=true，普通逐队耐久损耗仍另算。入城/覆灭删除，读档不刷新；validate严格检查布尔字段及主将/返程身份，createGame与旧档不补该记录。

movement/mountainPenaltyImmunity与terrainSlowReduction复用地形枚举。attachmentEffects(unit,terrain,state?)可查询技能：免山地限制时只恢复受削弱的正面攻击/速度/冲撞加成，不把已降低的弓兵易伤反向加大；渡河封锁骑兵加成照旧。地形伤害仅去除山地系数，保留水路部分及敌方状态。AI仍复用实际send权限和行军路线，未新增专门的潜袭进攻策略。测试node tests/test-skill-pass-raid.cjs。

## 新伤事件与个人伤势修正

普通10秒受伤判定与强化普攻额外判定成功后，统一调用commitOfficerInjury；设置伤势后派发officerInjured，再同步持续状态并沿用allyInjured。未受伤、免疫、已有伤势均不派发。已失守驻军或覆灭部队不向新占领者或零兵单位授予效果。

sourceIsInjured按实际受伤武将逐来源匹配；commanderIsInjured仅指本次新伤命中主将，commanderInjured表示主将当前有伤（含旧伤）。后者可供sustain规则使用；驻军fighting包含已抵达且非野战的真实敌方攻城队。officerInjured允许once:sortie，复用skillEvents规则记录；纯无冷却、无限次的新伤规则使用临时事件记录，不为无关旧档补空字段。

attributes/injuryPenaltyImmunity是本人被动查询，只免除heroEffectiveStats中的伤势属性乘数，不删除伤势或阻止判伤。新伤奖励复用changeMorale/grantStatus：士气上限100，不降低已有超额士气，威慑照常阻止；有限次数按新伤事件消耗，入城/覆灭释放。旧档带伤不补发奖励，持续条件只恢复应有来源。测试：node tests/test-skill-injury-reactions.cjs。

## 对阵属性、出征基数与正常伤率

combatPairStats(state,a,b)先取得双方受伤、副将补强及officerContribution后的属性，再按attributes/matchOpponentMight追平较高武力，不递归查询追平后的结果；不改武将原属性。普攻、士气比较、伤将及当前交战部队预览共用。正常伤势归属仍按基础副将武力补强，武力追平不改变代伤对象。

departure/recordSortieTroops在成功出征时保存可选army.sortieTroops，sortieTroopRatio由当前可战兵/基数推导。入城或覆灭清除，过城、驻扎和改令不重置；旧档缺失不猜补，阈值分支暂不生效。有字段必须是正有限数且不能用于城市或容量返程。

attributes/injuryChanceBonus为正常伤率的加法百分点；实际兵损才记录来源，沿用周期内最高有效武力来源，同武力取较高加成、不累加多个攻击者。可选unit.injuryBonus保存该来源正加成（0～1且不含0），必须同时有injuryThreat；10秒判定及归属改变后清除。读取旧档缺失加成按0，不补抽签、不改变injuryClock；龙胆免疫和副将代伤照常，强化普攻额外判伤仅使用该强化技能自身加成。测试node tests/test-skill-injury-offense.cjs。

## 出征限次主动技与主动伤将

定义可选sortieUses正整数，须为随军cast规则，不与maxUses混用。departureSkillEffects成功出征时按合法施法者建立army.skillCastUses={"heroId:skillId":uses}，仅使用时存在；quote不扣次数，cast重新预检并成功后增加。旧在途档缺失额度不补机会，实际入城/覆灭清除，新出征重新初始化；非空记录严格校验绑定、主副将角色、随军关系、整数次数及容量返程互斥，城市拒绝该字段。skillRuntime继续存主动冷却及累计使用次数，不控制出征额度。listSkillActions返回usageScope及对应次数，sortieUses失败原因提示本次出征无剩余次数。

castStrike配置selector、attribute、ratio、injuryChance、injuredStatus、duration。roadEnemy可选cityRatio，允许随军选择当前道路两端有可战兵的敌对普通城市。射城按预检时的当前可战兵计算直接兵损，不处理伤将或虚弱。quote读取合法道路敌队、对阵有效属性及目标主将伤势快照，不耗资源/随机数；commit复用dealTroopLoss保留小数与盾/延迟损失/伤兵结算，再处理主将分支。已有伤势只尝试负面状态，不抽新伤概率；未伤且本次实际扣兵、目标有主将、非免疫时抽一次固定概率，成功调用commitOfficerInjury，不推进正常injuryClock、不叠加普通伤率加成。明确指定目标主将，不使用副将武力补强的代伤对象；无主将只伤兵。施放即消费出征次数，即使盾或免疫挡住后续效果。

黄忠神弓每次出征限射一个目标。射同路敌队造成主将有效武力30%的直接兵损，新伤概率35%。射道路端点的敌对普通城市造成当前可战兵20%的直接兵损，射城与射敌队共用次数。伤将判定只在本次确实扣兵、目标主将存在且尚无伤势且未被负面免疫时抽一次combatRandom，已有伤势改走必定施加虚弱10秒的分支、不抽签（免疫/洞察照常）。主将出征蓄势沿until:sortieEnd保存，不因射击重发或刷新。测试node tests/test-skill-shengong.cjs，包含DOM按钮与次数说明；没有真实浏览器验收。

## 年度成长

`yearGrowth`为yearChanged下的attribute处理器：`{startYear:206,attributes:{command:2,might:2}}`。可选maxYears限制累计次数（士别三日为1），缺省不限年数。只支持无条件、无冷却的本人历年成长，一技能一条，scope=faction表示不依赖随军角色；在野、驻城、调遣或败退均按日期累计，不按同势力人数叠加。规则由绑定读取，不执行任意脚本。

`calendarDate(seconds,startYear=208,startMonth=1)`是纯换算，100秒一月；试玩固定208/1，独立剧本名册共用日期换算但不接入技能或战局。`hero.skillYears={skillId:lastYear}`为v20可选字段，有字段需为非空对象、合法本人年度技能及门槛至当前年（同时不超过maxYears）的整数。缺失或合法落后记录在validate中补到当前年，未来/非法记录拒绝；createGame与tick同样同步。有效属性按min(maxYears,已处理年－起始年＋1)乘年增量推导，再算伤势，原属性不改；无关武将不建字段。

黄忠206年含当年，208补三次、210补五次；专项`node tests/test-skill-annual-growth.cjs`覆盖开局、旧档追补、跨年、重复加载、伤势、在途、定义与存档校验、DOM年月及属性显示。

吕蒙士别三日复用yearGrowth(maxYears:1)，gameYear为共享数字条件事实，出征规则用gameYear>=210过滤主将/副将整军。白衣渡江复用grantSortieStatus、riverSlowReduction和battleEnter的grantStatus/grantModifiers；暴击率修正用add加百分点，非percent乘比例。行商白衣保留内政税收+4%的通用效果，吕蒙担任主将时每场野战进入后另获得10秒暴击伤害+15个百分点，和白衣渡江共用战斗进入及脱战重置时机；装备事件及状态按现有来源记录持久化，不补发历史接战。专项 `tests/test-equipment-new-treasures.cjs`。驻军智力及AI留守评估读取heroEffectiveStats，成长随有效智力参与城防战斗。专项`node tests/test-skill-lumeng.cjs`覆盖10项成长、角色、在途跨年、入城、全道路渡河与地形、重入战斗、概率加法、免疫及存档。

## 主动伤害来源与灭国成长

`skillDamage`为独立数值查询钩子，复用damageTaken及既有技能减伤100%/50%/10%排序。`dealTroopLoss`的options.activeSkill和命名状态的activeSkill均为`{heroId,skillId}`，引用必须绑定有效主动技能；castStrike与castPacket自动填入，毒火脉冲继承，不依赖施法单位仍存活。普通攻击、非主动事件和无来源旧状态不自动归类。李典「奉公」在担任副将且主将原始统率更高时，复用此钩子提供15%主动技能兵损减免，与已有普攻增伤使用相同的原始统率条件。反弹保留主动类型，同名刷新采用最新来源。减免按受害单位当前角色/孤立等规则计算，在盾、掩护和坚忍之前；掩护/连环终端接收者沿原份额再应用自身主动减伤，不递归，已记账的延迟兵损不重复减免。

`defeatGrowth`为factionDefeated下的attribute效果，attributes配置每次增加的有效四维；同技能只允许一条无条件faction成长规则。有相关武将的新局初始化v20可选`defeatedFactions`，每轮清理败军后、AI外交动作前结算新增灭亡，checkEnd最终结算幂等。灭亡要求无据点且无正兵力部队，关系取结算当时；仅有归属且敌对的持有人获得`hero.skillDefeats={skillId:[factionId...]}`，永久属性派生后再算伤势，政治进入城防/内政/AI治理，原始属性不改。最终胜负也先结算奖励。

validate严格检查势力ID、去重、已灭亡状态、技能绑定与奖励来源子集。旧档缺顶层记录时仅把已灭亡者纳入历史，不补奖励；新字段不影响无相关武将的新局。独立剧本名册不执行技能。专项`node tests/test-skill-yingshi.cjs`14项覆盖主动直伤/毒火、刷新、反弹、护盾、延迟、转伤、角色、两次灭国、盟友排除及存档校验。

### 指定武将离属与个人禁言

`dismissOfficer`复用主动报价/提交协议：驻城来源只枚举相邻敌对城的较低原始智力驻将，`kind:hero`目标带cityId；成功率参数baseChance/gapChance/maxChance以守城最高原始智力比较。合法提交只抽一次combatRandom，成功失败均记冷却；免下野保护或失效目标报价拒绝，不抽签、不记冷却。

`officerDepartureQuote`与`forceOfficerDeparture`共用allegiance/preventOfficerDeparture，并接受`dismissal`或`betrayal`原因，蒋琬内政分支在该层统一保护。事务仅接受本城实际驻将，解除内政与当前君主任命，不选继任；owner置null，city保留原城，原资源不变，军议授予与占位保留到原结束。荆襄在野名单本来就是已发现状态，不新增探索字段；独立剧本名册尚未接技能，当前也没有随机个人叛变调度。

`deputyContributionRatio`由基础副将最低项替换统一读取，默认0.9；唯才在曹操为当前君主、曹操作主将且实际带副将时提高到1.5，再结算赵云等额外属性贡献。唯才的主将野战保护复用 `battleEnter`、`grantModifiers` 与 `smallestFriends`，按触发时的可战兵力为至多两支同势力其他部队授予16秒普攻减伤。沿用5秒脱战会话重置与限时状态存档，读档按已授予状态的截止时刻结算，进行中战斗不补发。`publicSupportFloor`只用于自然围城/破损下降的当步裁定，不影响技能扣减或占城固定损失。`mountainCity`只读取`WorldMap.byId[id].terrainTags`，禁止按相邻道路地形推断据点。

`applyOfficerStatus(state,heroId,'silence',duration,sourceUnit)`与`hasOfficerStatus`提供个人禁言，其他状态暂不接受。复用负面免疫、反计及洞察拦截入口，禁言只阻止该武将cooldown>0技能的施放与触发；无冷却技能不受影响。v20可选hero.officerStatuses复用命名状态基本字段，当前仅允许一条silence、最长3600秒。时限明确，随人移动，到期清理；createGame/旧档不预建，validate拒绝非法类型、重复条目及无关字段，读档不续期。

### 多模式主动技能

`castChoice`以choices配置模式ID、显示名、unitKinds、selector、statuses与duration；guard/production分别指定驻军减伤或产粮征兵减速比例。targets枚举合法模式与目标组合，使用“模式ID:单位ID”作为已有targetId；quote复核，commit复用状态拦截和公共冷却。一个技能仅一个运行时冷却，不随选项切换。选择器复用self、roadEnemy及adjacentEnemyCity，不添加DOM到引擎。

数值模式保存可选status.skillChoice={skillId,choiceId,appliedAt,owner}，参数从代码目录推导；validate校验绑定、模式、身份、绝对起止时间及空modifiers。没有该字段的旧档无需迁移，读档不重新施放；明确期限在来源离场后保留，目标易主后旧归属效果失效。守城在damage与独立loss入口提供同一技能减伤项，和其他技能一起排序；主动兵损同时收集skillDamage后只合并一次。坚忍偿还已结算的债务不再次减伤。困城最终乘征兵/产粮倍率，税收、库存和容量不变。

### 洞察实际拦截事件

`statusBlocked`事件规则通过trigger.grant引用同技能的departure/grantSortieStatus(insight)规则，动作复用grantModifiers。授予时记录可选sortieGrant={skillId,ruleId}，消费洞察后核对来源武将、单位与规则；免疫、反计、自然到期、其他来源刷新均不触发。洞察先移除再派发，不能递归消费同一份状态；固有insightGuard与技能增伤分别计时。

该记录须绑定合法出征规则、同单位、until=sortieEnd，校验失败拒绝；旧档缺记录不反推来源、不追授奖励。读档、脱战与换目标不重新授予，真实入城/覆灭清理，下次成功出征才重新获得。卧龙使用既有skillDamage减伤通道40%，遵循用户确认的鹰视口径。

### 属性贡献、对阵缩放与出征属性

`mightAttack`在attributes钩子修正武力攻击贡献，combatModifiers仅缩放combatWeightedStat(might)×0.0009，不改变统率、原始属性或其他倍率；普攻、士气优劣与AI配队共用。modifier可带scale={field,ratio,min,max}，在collect按当前数值事实计算有界贡献，缺事实不产生该项；当前武圣以mightGap×0.02截至0～0.3。combatHit携带本次mightGap快照供afterDamage条件，不用扣兵或伤将后的属性重判。

`commandReductionBonus`同样只在attributes钩子读取，是统帅普通减伤的唯一技能入口：combatModifiers以`skillValue(s,u,'attributes','commandReductionBonus',0)`取合计值后传入commandReduction。该函数先用combatWeightedStat(统率)×0.0018加上80～90/90～100/100～110三段递增的资深项，内部先以`Math.min(.6,…)`限住裸值，再乘`(1+bonus)`，最后由外层`Math.min(.8,…)`硬顶。因此加成是对已封顶裸值的倍率放大（卧龙+60%、坚守+50%），多个来源按EFFECTS.modify的add语义相加后再放大，不逐条分别封顶；无论统率、资深项与加成如何堆叠，统帅来源的普通减伤都不可能超过80%，护盾、洞察、铁壁等其他减免通道各自独立计算、不占用该上限。计算只用当前有效统率与当前规则集合，随军与驻军共用同一modifiers入口，不落盘、读档不重算历史，因此技能增删即时生效且不产生存档字段。

`combatThreshold` 可在军队规则中用 `once:'sortie'` 与 `resetAfter:0` 表示连续交战且每次出征仅发动一次。脱战或进入规则不适用的战斗类型时清空尚未达到的计时。发动后用既有 `skillEvents` 的 `sortieUsed` 标记，限时状态另按既有 `expiresAt` 保存。司马懿的「后发制人」使用此规则，仅累计野战时间。

`departureAttributes`仅允许主将/部队出征规则，以army.sortieAttributes数组保存{heroId,skillId,ruleId}，四维参数仍取代码目录。属性先加临时基础再走既有成长、伤势，不回写武将；入城、溃灭及容量返程均清理，validate核对来源、绑定与重复记录，旧档缺字段不补发。`ignoreDeputyAttributes`同时关闭基本补强和随军副将的officerContribution，主将原有贡献保留。

condition事件可配置once=sortie、cooldown=true、resetCooldown=true，作为每次出征一次的条件追加。advanceCombatSkills先处理追加，再处理常规触发，共用hero冷却防止同一步重复。成功后消费sortieUsed；缺战场或目标不消费，旧档迁移沿用既有保守次数处理。咆哮低于50%使用这一配置，不增加姓名判断或新的专用计时字段。

## 新伤归因与受损后交战叠层

enemyInjured由commitOfficerInjury统一派发，覆盖普通周期、castStrike与preparedStrike实际新伤；事件源为实际致伤单位，target为伤者当前所属单位，支持once=sortie。普通周期用v20可选injuryAttacker保存最高威胁来源ID，同武力按现有较高伤率来源选择；周期结算/易主/撤城清除，合法已消失军队ID允许留作历史引用但不发奖励。旧档缺失不回填。injuryTargetIsCommander仅供正常伤率规则筛选，不改变副将代伤、指定主将技能概率或抽签次数。

combatTime可用trigger.afterLoss=true、resetAfter=5及combatModifiers（自身普攻damageDealt/percent、maxStacks）组成受损后叠层。applyCasualties只在实际交战扣兵后激活；规则行保存可选lossStarted/stacks，复用clock。短暂脱战暂停，连续5秒清空；层数达到上限后余秒归零，入城/覆灭随skillEvents清理。查询只派生当前合法来源的普通攻击增伤，不改基础属性；旧档不补算历史受损。配置、来源、开关、整层上限与余秒均严格校验。专项test-skill-dingjun.cjs、test-skill-yazi.cjs。

外交额外旧盟概率使用allianceRenewalChance，factionAllianceQuote读取可选allianceRenewals有向势力对，返回consumesRenewal时由合法alliance事务在抽签后消费。treatyEnded共用主动解盟、到期与背盟入口，两方向各最多一份；任意原使臣均可产生资格，无历史旧档不回填。报价纯读、冷却和无效请求不消费；记录逐项验证势力、方向、唯一性。治蜀仅使用governor/production既有接口，无新字段。

combatTarget事件使用after阈值及resetAfter=5，严格大于阈值后按敌方目标ID+归属每场尝试一次；规则行保存clock和targets，短暂脱战暂停、满5秒清空。grantUnitEndStatus复用命名负面状态，until=unitEnd保存至接收部队入城/覆灭或城市失守；不绑定施法者继续在场，免疫、洞察与反计共用。字段、时间上限、目标唯一性、归属和状态期限严格验证。历史军队ID沿用旧档非空字符串规则，允许目标或来源已入城/覆灭后留作去重记录，不强制其仍在当前军队列表。专项test-skill-tonghao.cjs、test-skill-zhishu.cjs、test-skill-jianshou.cjs。

### 比例派兵与首战包（dispatchArmy）

驻城选择直接相邻敌城，由本人率本城40%可战兵出征，仍受当前实际领兵上限及正常兵粮费用限制；本次出征移速+80%至入城或覆灭。首次实际接战扣当前敌方30士气，并从该时刻起获得15秒普攻增伤30%、普攻减伤30%；不影响技能直接或持续伤害，不因换目标或读档重发。冷却120秒。 配置含ratio、speedBonus及firstBattle={morale,duration,modifiers}；当前firstBattle只接受damageDealt/damageTaken百分比修正。targets仅列直接相邻敌城，quote复用previewExpedition，commit复用send的兵种、费用、出征卸任及人员校验，并固定走相邻道路。城市技能按钮复用通用资源报价。

ratio与fixedTroops互斥：比例形式直接按当前可战兵取ratio，固定形式（如司马师阴养死士的200人）在dispatchArmy内换算成等价比例后同样走previewExpedition，因此两种形式一律受单次出兵最多90%驻军、领兵上限、兵粮与军费及禁出兵日期限制；固定形式还要求折算后的实际出兵人数与固定人数完全相等，兵源不足或多出时整次发动失败、不进入冷却，既不缩减也不凑数。ratio上限为0.9，fixedTroops须为正整数。

v20可选army.skillExpedition={heroId,skillId,ruleId,firstBattleAt}：firstBattleAt初始null，首次实际交战记录游戏时刻，主将/部队/技能绑定必须一致；非空时间不得晚于存档。movementSpeed由任务派生，首战包在统一交战入口触发，即使技能没有普通事件规则也生效。临时状态使用skillModifier，校验来源、所属任务与精确到期时间；入城、覆灭及容量返程清除任务及其临时修正。无该字段的旧档不补发，普通出兵不生成任务。

临时skillModifier查询保留sourceId/skillId，使其与常驻技能共同参与既有减伤排序（最高全额、第二半额、第三一成），同一技能来源先合并。专项入口：node tests/test-skill-xiying.cjs。

### 援军到场与战场目标快照

坚守的主将普攻增伤以 `targetDulledByCommander` 检查实际攻击目标。只接受仍有效、来自本队主将的单位终止型「钝兵」，复用状态来源武将与单位标识，无新增存档字段。

长驱直入共用battleEnter及reinforce事件。首场野战的12秒单目标档只由主将发动，`friendlySimultaneous` 检查同场且与本队同一时刻接战的其他本势力部队。已有更早参战的本势力部队时走原支援档。首场野战即锁定出征次数，旧档未知历史不补发。battleEnter的battleEnemies仅选择同战斗组、入战时刻不晚于来源的敌队，friendlyEarlier仍只认本势力更早参战部队。reinforce在全部道路位置结算后、战斗伤亡和入城之前调用；普通增援的最终己方目的城及城下拦截均可触发，纯过境不触发。城下快照包含各路已抵达攻城与正在拦截援军的敌队，按本步抵达时刻排除更晚者。

事件行可选arrivalSite=null或[cityId,owner]，仅reinforce行可用；同一抵达点即使和平、被禁言或遭免疫也消费，不会等后来敌军再补发。离开端点后清空，真实入城或覆灭随skillEvents释放；v20旧档已有端点接触且缺少记录时保守记为已处理，不追发奖励。定义限制reinforce为随军、无额外计时参数的grantStatus到battleEnemies；目标在动作执行前形成快照。城下支援与同技能野战加入条件重合时只发一次，不重复消耗洞察。专项：node tests/test-skill-changqu.cjs。

### 普攻地形分项与迎击消费

巧变通过damage/terrainDamage的floor=1修正普通攻击的道路地形及河流倍率，只恢复该分项的惩罚，保留大于1的正面倍率；不改兵种地形限制，也不改变恐慌、虚弱、士气或技能独立兵损。移动复用terrainSlowReduction和riverSlowReduction，不写回道路或军队基础值。

statusConsumed复用带sortieGrant的出征来源及dispatchConsumedStatus，迎击合法发动后移除状态并派发消费回调；只有匹配本人、本技能及出征规则的消费者才执行。与洞察statusBlocked共用来源匹配，二者事件标签区分；当前statusConsumed定义必须引用迎击的grantSortieStatus规则。护盾全吸收仍为成功发动，未发动、外部来源覆盖、清理及读档都不补奖励。没有新增存档字段。专项：node tests/test-skill-qiaobian.cjs、node tests/test-skill-liaodi.cjs。

## 低兵力战斗效果包

condition配合once:sortie和sortieTroopRatio复用出征基数，只有实际交战时检查。battlePackage仅允许自身、单动作、固定shield、布尔cleanse及damageTaken百分比减伤配置；减伤只用于普通攻击并按原技能来源排序。cleanse删除单位负面状态，不处理武将伤势、伤兵或延迟兵损。applyNamedStatus的shieldAmount可指定固定护盾，省略时仍为当前兵力20%，同名沿用取较大剩余值刷新。

事件行可选battleBuff表示已授予的本场增益；护盾battleGrant={skillId,ruleId}绑定同单位事件来源，连续脱战5秒时清除。治疗越过阈值不撤销，sortieUsed仍保留至入城/覆灭；护盾用尽不重发。角色来源失效时清理对应事件与护盾。v20校验绑定、次数、布尔值、脱战钟及护盾来源；旧档缺失标记不补发，重复读档不恢复护盾或次数。临时无固定秒数的护盾统一使用相同截止常量，避免小数游戏时间造成失效。专项：node tests/test-skill-xuezhan.cjs。

## 统一技能冷却报价

skillCooldownDuration(state,heroIdOrHero,baseSeconds)按当前施法者单位上下文查询cooldown钩子的cooldown数值修正，将结果限制在0至基础冷却；鬼才以faction范围百分比−20%参与，沿用状态对外部来源的过滤。castSkill、commitSkillEvent、强化普攻准备消费及captureMorale目标冷却均使用此入口。出征军议由quoteDepartureCouncils共享该计算；applyCouncilStatus本身只授予状态及占位，不另起冷却。

只在合法发动时写入readyAt/目标锁定截止时间，不能根据郭嘉加入、转属、离城或读档重算旧记录。明确技能CD均缩短，combatTime.every、命名状态自身的周期/内置计时与持续时长不变。主将出征洞察复用grantSortieStatus，无新持久化字段。专项：node tests/test-skill-guicai.cjs。

## 出征军议状态包

王佐之才的生产规则仅governor生效；军议采用独立resident规则，councilDeparture钩子、city条件与councilStatuses动作。grants支持命名增益状态及duration或until:sortieEnd，整包预检；单逻辑军议技能为lazy运行，只含一条授予规则，不混主动cast或事件规则。

listDepartureCouncils(state,cityId,heroId=null,deputyIds=[])返回本城军议选项、available/reason、remaining、occupied/capacity。quoteDepartureCouncils执行纯预检；previewExpedition第七参数、send第九参数均可传councilSelections=[{heroId,skillId}]，原参数兼容。数组不得重复军议师，离城/调遣/败退、被选为主副将、冷却或名额不足均拒绝。失败出兵不扣费、不占位；成功后统一授予和记录冷却，军议冷却复用skillCooldownDuration。没有选择不自动授予玩家；AI经同一选项和send入口授予。

既有applyCouncilStatus增加可选第六参数{until:'sortieEnd'}，为内部授予组件，不能当成玩家在途补授入口。复用hero.councilArmy/councilArmies与status.councilHeroId；已有军议不因离城/失城失效，实际入城/覆灭释放。validate检查目标存在及状态来源反向占位；旧档缺失不补发。军议skillRuntime允许按需记录，重复读档不重置截止时间或名额。专项node tests/test-skill-wangzuo.cjs包含事务、存档、AI及界面DOM验证。

### 军议扩展公共接口

- 定义scope新增council：仅lazy单规则，经councilDeparture钩子授予；eff/事件层仅对实际链接军议师（state中councilHeroId匹配）补council角色，普通驻城或随军来源不符合。
- councilStatuses.contribution沿用{attribute,ratio}，清议在快照时按本人当前有效智力的20%计算，不改变设策等旧军议的原始属性口径。
- councilStatuses.bonuses可含dispatchCost/dispatchGrainCost百分比；expeditionGrain与previewExpedition共用同一计算，报价与实际扣粮一致，入城/覆灭统一释放。
- statusBlocked规则可用scope:council及trigger:{grant:'council'}，只有本来源军议授予的洞察实际抵挡负面状态后才触发；裸洞察或其他来源的同名洞察不触发。grantStatus沿用councilHeroId来源标记。
- 事件规则once新增battle：仅允许afterDamage/on:loss的主将、副将或部队规则，记录在既有skillEvents.rules[].battleUsed；每场战斗一次，连续脱战5秒重置，不按出征重置，也不新增顶层字段。迁移语义：运行期新建规则行记false；旧档整段会话或该字段缺失时，若单位正在交战（`u.fighting`或会话`active`）保守记true、本场不再授予奖励，连续脱战5秒重置后下场恢复，未交战或已清空会话记false；已有合法布尔保留，非布尔与错位字段仍拒绝，重复校验幂等。
- afterDamage计数沿用everyHits与resetAfter=5：冷却期间不累计，连击追加攻击由dispatchAttackEvents按一次普攻计数；脱战5秒清零。
- 新stat besiegedRecruitmentFloor只参与征兵倍率：cityRecruitmentFactor取besiegedProductionFloor(.5)与该新下限的最大值，cityProductionFactor（产粮/税收）不变；聚众的+25%基础征兵仍走governanceRules。
- skillFacts新增targetPublicSupport与targetSiteKind：targetSiteKind取city/pass/army；targetPublicSupport仅在有限数值时提供，缺失不视为低民心；无民心敌方关口不满足低民心条件。
- 专项node tests/test-skill-late-batch2.cjs覆盖9条技能的正反例、阈值、冷却、来源隔离、主副将、旧档与伪造记录。

## 同战场手动多目标主动包

castPacket新增selector:battleEnemy，复用sameBattle与unitHostile统计同地点正在交战的全部敌队，不限host.fieldTarget。maxTargets:2允许quoteSkill/castSkill的targetId参数传1～2个唯一军队ID数组，仍兼容单ID；未声明多目标的技能拒绝数组。loneStatuses在全部合法战场敌军仅一支时替换selected包的状态，数量不按玩家选择数计算。施放提交重跑预检，重复/超限/离场/非敌军均失败；每次仅消费一次逻辑技能冷却。

listSkillActions增加maxTargets供界面渲染可选第二目标。乱武的field条件、负面状态、主动来源及免疫反计均走原接口，无新持久化字段。专项node tests/test-skill-luanwu.cjs覆盖战场边界、事务、冷却、存档和DOM双目标操作。

castPacket的target:selectedBattleEnemies、limit:all按所选敌队定位战场，选中者总是包含，仅扩展sameBattle当前交战且对施法者敌对的其他部队；不把施法者所在地当战场。statuses可省duration并传until:unitEnd，限定支持该寿命的负面状态，禁止与delay/waterDuration/duration混用，预检拒绝不支持的状态。火烧连营复用此包、changeMorale和applyNamedStatus，保存activeSkill来源用于鹰视/卧龙持续兵损减免，无新存档字段。专项node tests/test-skill-luxun-fire.cjs。

## 成功施法后的状态切换

castResponse钩子上的castStance动作声明activatedBy技能ID、anchorStatus、restStatus、reduction及grants[{status,duration}]。当前限定主将部队，规则条件可要求fieldCombat。castSkill合法提交完毕后只响应实际施法者及匹配技能，失败不触发；状态免疫不将成功施法改为失败。

本来源anchorStatus尚在时暂停restStatus与普通攻击减伤；状态到期、驱散或被其他来源覆盖后恢复，仍要求规则角色和战斗条件。restStatus通过skillGrant保留来源，不删除别人同名增益；临时grants复用普通命名状态槽，同名刷新不叠加，奋战不擅自重置已有层数。离开主将角色或入城后临时来源状态失效；正常脱战不重计15秒。

v20新增可选status.castGrant={skillId,ruleId,at}，只接受目录对应响应规则所列增益状态，期限必须等于at+配置时长，at不能晚于当前时间，sourceUnitId为所属部队；不改版本、不为旧档补历史施法。技能普通减伤照常参与100%/50%/10%来源排序。专项node tests/test-skill-chijun.cjs。

## 水路修正与交战阈值复用

waterRoute事实按本队当前道路是否跨河/大河派生，攻城仍读本队进军道路。waterDamageImmunity仅免普通攻击中的水路减益，不删除陆地地形修正或骑兵地形限制；移动复用riverSlowReduction与speed。甘宁锦帆贼用这两组规则完成水路行军与水路作战分支。

combatThreshold事件配置trigger={after:10,resetAfter:5}，实际交战累计满after后尝试一次；grantSortieStatus自目标动作复用出征状态期限。每场计时存入原skillEvents.rules的clock/consumed，短暂脱战暂停、连续5秒清零，阈值授予后即使状态被驱散也不再补发。旧档已经交战但缺少该规则记录时补为已消费，避免追授历史效果；新出征由既有出征初始化创建未消费记录。严格校验clock上限及consumed与clock一致性。

combatTarget阈值允许0，表示接战立即尝试当前目标；后续新目标复用目标账本，每场每目标一次。grantUnitEndStatus仍经负面免疫与状态目录检查。battlePackage除低兵力condition外也可用于battleEnter每出征一次：支持普通增伤和普通减伤，shield=0不生成护盾，cleanse=false不净化；battleBuff仍由连续脱战5秒结束。

伤害通道默认：用户已确认后续裸写增伤、减伤统一仅普通攻击；武将具有相关技能伤害或原文明示特殊通道时再核对例外。鹰视、卧龙、守城策等既定范围不改。

## 君主持续状态与失城整备

远程sustainStatus使用实际绑定规则及grantActive校验源武将、状态ID、角色条件和目标归属；允许现任君主不驻目标城市时授予本来源状态。城市零兵时也同步持续状态；部队覆灭不再同步。来源失效撤销对应skillGrant，同名其他来源照常。

captureLoss是占领前旧归属的查询钩子，captureRecovery动作配置{kind:'order',handler:'captureRecovery',factor,duration}。先快照旧势力规则，再处理易主，统一由beginCaptureRecovery提交；攻方skipRecovery优先。否则取最小factor，相同倍率取最长duration；无特殊规则使用普通40%、45秒。v20可选city.recoveryFactor保存有限正数且不超过1，和既有recoveryUntil共用；到期不续期，cityRecoveryFactor返回1。新占领删除原倍率后重算，缺失字段按0.4处理，无历史补发。城市整备生产层统一影响征兵、产粮、税收，技能固定产出仍遵守原有层次。

## 远程治理与命中独立兵损

assignGovernance为cast订单，配置ratio（0～1且不含0），可选mode:copyProduction。默认模式目标为来源驻城直接相邻、同势力、无内政官的普通城市，排除本城。quote不修改状态，提交写hero.skillGovernance={skillId,ruleId,origin,target}，同一来源只保留一个目标。economicPolitics在无实际内政官时读取有效支援，政治乘ratio，同一目标多个来源取最高、不相加；不转移其他任职技能或城防政治。离开来源城或目标任命内政官/易主立即删除记录，清空职位不会恢复原支援。v20无字段兼容，有字段严格校验引用与资格。

hitDamage配置{kind:damage,handler:hitDamage,target:target,attribute,ratio}。普攻追加只收集afterDamage、trigger:{on:hit}规则；首次接战装备伤害和lossTaken反击走各自事件路径，不附加到普通攻击。若trigger:{on:hit,cooldown:true}，允许恰好搭配一个目标grantStatus（仅status/duration），两项构成同一次触发。normalHitPackets统一扣兵前记录targetTroopsBefore并筛选条件，主将按armyCombatStats、副将按sortieHeroStats取属性；伤害包进入troopLossHit，同次消费公共冷却，状态在统一扣兵后交负面状态接口。快照与待施加动作仅存在于本次结算，不持久化；读档继续沿个人skillCooldowns。护盾吸收仍算命中，额外伤害不生成普攻或反击事件，自动命中伤害不冒充主动技能。庞德原无冷却伤害及独立卸甲规则保持不变。preparedStrike可配置lossStatus/lossDuration，在该次普攻实际兵损后施加；injuryBonus是独立可选项，缺省不额外进行伤将判定，张任原路径不变。

battlePackage新增可选grants:[{status,duration}]，仅接受已知正面状态，与可选injuryRisk（0～1且不含0、仅主将范围）配合；没有伤害修正时modifiers允许为空。触发后风险沿用battleBuff，连续脱战5秒清除；grants使用自身限时，不随battleBuff清除或续期。battleInjuryRisk仅对实际受伤主将计算源队自身及源队当前交战目标的风险；副将代伤不获得风险。正常周期受伤和使用正常伤率的强化攻击以结算前快照读取，固定概率主动受伤分支保持原有规则。风险不写入injuryBonus历史累计，换目标不残留，不新增永久状态。

禁言遵循效果表：只阻止定义中cooldown>0的技能，公共自动触发事件与主动技能采用相同判断；无冷却技能（包括抬棺赴战）照常触发。技能已消耗的出征次数、已有冷却截止时间及状态期限不会因禁言重置。

## 军议后续任务及固定人数派兵

councilStatuses可选morale（出征增加、上限110），grants可在有followUp时为空。followUp={on:firstNormalLoss|firstBattle,duration,modifiers,targetStatus?,grants?}，targetStatus必须负面，grants必须正面。成功出兵占军议师名额并创建可选army.councilTasks=[{heroId,skillId,ruleId,triggeredAt:null}]；任务触发一次后记录绝对时刻。首个普攻实际兵损由dispatchAttackEvents转发，firstBattle由advanceCombatSkills在事件订阅判断前处理。负面目标状态用unitEnd，己方数值增益用可驱散skillModifier，命名正面状态按duration；均不会因刷新、驱散或读档重发。任务与已授状态不依赖军议师继续驻城；真实入城或覆灭统一清除并释放名额。新局无字段、旧档缺失不补，有字段严格检查唯一来源、技能规则、名额、时间及只能属于军队。

dispatchArmy的ratio与fixedTroops互斥。固定人数由正常出兵报价验证，实际人数必须完全相等，兵粮钱、领兵上限、90%驻军比例及禁令仍适用。firstBattle.grants可声明正面状态列表，首次接战按sortieEnd授予；firstBattleAt及数值状态仍沿用原有校验。captureSupportLoss为占领基础民心损失查询，取该轮同势力实际攻城队伍的最低结果，未抵达或参与野战者排除，固定扣点不经恐慌放大，旧档不追扣。

势力军令与占城成长：armyOrder为驻城主动效果，targets复用armyRoute验证本势力可达的敌方据点；hero.skillArmyOrder={skillId,ruleId,owner,target,expiresAt}保留原势力及绝对到期时间，军令不依赖发令者继续驻城。movement按armyDestination动态筛选，damage只统计同势力真实攻城队的当前人数门槛，技能直伤不加成，孤立沿用外部援助屏蔽。factionCaptureGrowth在普通城市占领事件记录skillFactionCaptures[owner][skillId]=[cityId]，按上限及城市去重；factionGrowthBonuses共用于生产、外交查询，仅当前有效君主提供，生产仍走城市技能排序。两个字段均为v20可选字段，新局和旧档缺失不补历史；有字段严格校验技能、势力、城市、唯一性、层数和截止时间。专项test-skill-simazhao.cjs 9项通过；未扩充默认试玩名单。

实际驻军增援事件：reinforcementReceived由receiveArmy在接收可战兵并合并士气之后、随军武将移交之前派发，仅己方增援、accepted>0、非占城时触发；和平与交战均可。本城besieged事实由技能条件决定用途：王平仍仅交战中触发并受60秒冷却限制，刘琦无交战限制及冷却。复用eventCandidates/eventMemory/commitSkillEvent、changeMorale与武将skillCooldowns，沿用来源、威慑、士气上限及v20校验；无新持久化字段。专项test-skill-wangping.cjs与test-skill-jieying.cjs。

武安国重锤：扩展公共normalAttack.everyAttacks以支持resetOnTargetChange与resetAfter=5及无冷却，复用attackCount/attackTarget、存档验证和release清理，不改变弓腰姬保留计数或白马扬威命中计数。shieldReductionIgnore仅在普通攻击兵种倍率中还原被忽略的盾兵减伤；盾兵数值读取现有单位目录，不写死30%。破军已忽略兵种减伤时不重复放大。旧档缺记录补零，读档保留合法计数，无新独立字段。 test-skill-wuanguo.cjs 8项覆盖主副将、每5次循环、换目标/脱战、未命中/格挡/护盾/连击、免疫、盾兵穿透边界、真实战斗和存档。

文丑追骑劲射：直接复用afterDamage命中事件、hitDamage与grantStatus成组效果及个人skillCooldowns，无新增引擎分支或持久化字段。追加伤害使用本人受伤修正后有效武力，复用护盾、延迟兵损和伤兵结算，不生成第二次普攻或递归反击。负面免疫只挡缴械，仍结算伤害并消费冷却；禁言阻止整包。鬼才缩短冷却至16秒，读档保留已保存截止时刻。 test-skill-zhuiqijinshe.cjs 9项覆盖主将/副将、野战/攻城、命中与护盾、伤势、免疫/禁言、共享兵损、同时致败、冷却和重复读档。

麴义伏楯待骑：复用battleEnter.once=sortie及命名护盾；驱散、脱战和读档不补发，盾值与原截止时刻保留，入城或覆灭清理。新增公共chargeDamageTaken修正，仅在真实骑兵冲撞额外分项中与普通技能减伤合并，按100%/50%/10%排序后结算，不能直接把整次攻击减半；其他兵种、属性、状态与士气倍率照常，破军沿用忽略技能减伤规则。无骑兵或地形禁止冲撞时不产生该分项，无新增存档字段。 test-skill-fushendaiqi.cjs 8项覆盖20%阈值、主副将/驻城、首野战机会、期限与驱散、动态冲撞分项、地形限制、减伤排序、破军、真实战斗及存档。

刘禅委政贤辅：公共economicPolitics增加governorPoliticsShare参数及最高原始政治/目标低于最高者事实；先查有效任命、以原属性比较和取值，再给本城有效治理政治添加贡献，不反过来参与最高值查询。君主、归属和任命变化即时重算，不写回武将属性，无新增存档字段，读档不累计。 test-skill-weizhengxianfu.cjs 6项覆盖95门槛、全部并列最高排除、三产政治、有效成长与原值区分、110封顶、非任官/盟友/关口、职位变化及重复读档。

曹叡明断督军：扩展公共armyOrder的ownBesieged目标与即时命名状态授予，复用hero.skillArmyOrder和主动冷却；castEffects复用来源职位事实判断当前君主。目标不再交战或施法者离城不续期、不撤销已发军令；目标非原己方时不提供增援加速，固志随守军正常失城清理。已授予记录保留原期限，读档不重置；鬼才只减冷却到80秒。无新增存档字段。 test-skill-mingdandujun.cjs 6项覆盖君主身份、被攻城与关口目标、预检原子性、新旧增援共同截止、最终目的地/阵营、固志独立时长、随军施法、禁言、鬼才及存档。

李儒鸩谋：直接复用condition战斗事件（显式限定野战/攻城，兼容攻城事件先于fighting标记更新）、grantStatus效果包与个人skillCooldowns，不新增专属引擎分支或存档字段。两个状态依次沿用免疫、洞察、反计及同名刷新规则；目标免疫仍消耗一次冷却，来源禁言阻止整包且不消耗。鬼才将冷却降至14.4秒，不改变9秒和30秒期限；读档保留原状态期限和冷却，不重复施加。 test-skill-zhenmou.cjs 8项覆盖主副将、野战/攻城、首次自动发动、18秒边界、换目标/脱战、免疫/禁言/洞察、鬼才、真实中毒封疗、驻城排除及重复读档。

黄权审势持重、张纮谏止轻进：复用出征军议预检、提交和名额，councilStatuses.bonuses配置移动或普攻减伤；可选army.councilModifiers仅记录heroId/skillId/ruleId，由目录实时派生条件与数值。来源离城或原城失守不撤销，受授部队入城或覆灭统一清理；隔绝期间整个外部修正包暂停，结束后恢复。减伤以原军议师和技能归组参与100%/50%/10%排序。沿用v20，新局和旧档缺失字段均不补发；有记录严格校验技能绑定、规则、唯一来源及名额关联。 `bonuses`仅允许movement/movementSpeed或damage/damageTaken百分比、可选类型化条件，grants在有bonuses时允许为空。专项见test-skill-council-modifiers.cjs。

韩忠困兽：复用recordSortieTroops、sortieTroopRatio、damage与morale修正，不新增专属引擎分支。成功出征记录可战兵基数，伤兵不改变基数，入城清理；旧档缺少出征基数时不猜补、不追授，下一次出征正常记录。 专项见test-skill-kunshou.cjs。

巧械助军、献图：复用councilModifiers与councilTasks；firstField/firstSiege各在对应战场首次实际接战时消费，记录绝对triggeredAt，换目标、脱战、驱散和读档不重触发。来源离城或失城保留，受授队入城或覆灭统一清理与释放名额。隔绝按既有军议规则暂停外部修正、阻止首次授予且不补发；旧档不追授缺失记录。 councilStatuses.bonuses新增siege/siegeContribution；followUp.on新增firstField与firstSiege；damage/wallReductionIgnore以add提供0～1的城防忽略比例，实际普攻城防系数为1−城防减伤×(1−智力穿透)×(1−忽略比例)，不改变其他减伤及城防耐久。test-skill-siege-council.cjs 9项覆盖逐队耐久贡献、首次野战/攻城分流、护盾及20秒期限、城防与智力穿透乘算、隔绝、离城、重复读档、真实战斗、入城覆灭返程清理及伪造记录校验。

王允奉汉：复用cityThreshold事件与skillEvents.rules[].consumed保存阈值锁存，个人skillCooldowns保存90秒冷却；和平脱战不重置锁存。冷却中或禁言时发生的跨阈值不延迟补发。grantModifiers与siegeSupportDecline保存15秒交战民心减损，鬼才仅缩短冷却至72秒；已触发的限时效果留在原城至到期，失城清除。沿用v20，无新必需字段；旧档缺少阈值历史时按加载时当前条件锁存，不追发士气，已有记录与截止时刻不重置。 test-skill-fenghan.cjs 9项覆盖严格30%边界、到城和换城、个人冷却与重新跌破、15秒民心范围、士气上限、禁言/鬼才、真实攻城、重复读档及非法记录。

曹真「与士同劳」复用 `combatTime` 和 `combatModifiers`。累计器只统计野战，复用 `skillEvents` 的 `clock`、`stacks` 与5秒脱战重置。`combatModifiers.condition` 在普通攻击计算时检查当前兵力比例，独立于累计过程。旧档缺少该规则行时从零计时，缺少出征兵力基准时不推算。

成宜突阵：battleEnter.trigger.rearmAfter提供独立脱战门槛，沿用v20可选skillEvents规则记录中的entryUsed/entryIdle，不改变其他技能5秒会话重置。grantModifiers.condition使用当前事实暂停/恢复同一个限时修正，不重发或延长状态；移除增益后不因比例恢复补发。入城/覆灭清理，重新出征重置。旧档缺少独立计时字段时保守视为本次已进入，需连续脱战满门槛后恢复资格；重复读档保留原始截止时刻与已累计脱战时间。 test-skill-tuzhen.cjs 10项覆盖主副将、50%整边界、比例动态暂停恢复、原8秒截止、独立10秒脱战与5秒会话并存、野战/攻城转换、驱散、真实战斗、再次出征和旧档/非法记录。

贾诩「毒士」沿用独立接战计时：主将或副将野战接战对当前目标施加5秒中毒，连续脱战5秒后可再触发；更长的已有中毒不会被缩短。负面免疫、抵挡、反计与旧档处理沿用现有规则。专项 `node tests/test-skill-jiaxu-poison.cjs`。

袁熙幽州边务：出兵报价合并源城与拟出征部队的公共dispatchCost规则，携带unitType并按来源武将、技能、规则去重；与其他同类技能折扣加法叠加，科技折扣及向上取整沿用现有流程。本人出征按卸任前快照收费一次，离任后后续报价立即失效。无新存档字段，读档不累计折扣或补发资源。 test-skill-youzhoubianwu.cjs 8项覆盖主将/无将报价、既有骑兵、兵种与城市范围、征兵实际速率、马腾折扣去重叠加、本人出征扣费及卸任、失败原子性与重复读档。

淳于琼督守粮屯：复用resident、capacity/production与battleEnter会话；storesBurning与攻击方burnStores共用advanceStoreBurn扣粮，原焚仓仍为正面状态。未受攻暂停累计、12秒截止照常推进；离城立即失去粮仓/产粮加成，既有失火按原期限结束。负面免疫、洞察拦截和驱散共用状态接口，驱散后本场不补发；新旧v20存档保留pulseProgress和会话，旧档正在受攻不补触发。 test-skill-grainfire.cjs 8项覆盖产粮/容量、关口、完整四次扣粮、多队与攻击方焚仓、脱战重置、驱散免疫、离城、存档与非法状态。

公孙范引兵：直接组合battleEnter、friendlyEarlier和changeMorale的self/lowestFriend；同时首次到场不算加入已有战斗，副将与攻城不生效。目标选择先快照，沿用孤立、威慑限制；无独立处理器或新字段，复用skillEvents会话和旧档不重发规则。 test-skill-yinbing.cjs 4项覆盖最低士气其他队、主将与野战范围、同时接战、5秒脱战、存档、100上限及威慑。

曹休虎豹疾击：复用movement/chargeBonus条件修正与battleEnter出征一次标记。入战事件统一提供terrainId和waterType，无渡河用none，与移动和普通攻击查询一致；丘陵读取真实地图ID hills。骑兵占比变化即时影响移速/冲撞，已授予的「激昂」和普攻减伤分别保留原12秒与8秒截止时刻，驱散、换目标、脱战或读档不重发；入城/覆灭清理，重新出征重新记录，旧档正在交战不补发。 test-skill-hubao.cjs 7项覆盖全部道路与骑兵50%边界、主副将、实际冲撞额外贡献、先不合格后合格野战、首场比例不足、激昂和普攻减伤的期限、驱散、真实接战、读档及重新出征。

陈泰解围振军：复用reinforce抵达事件、arrivalSite标记、changeMorale与grantStatus，target为本次抵达的己方据点，self为援军。沿用城下接战抵达口径，在入城合并前执行；部分/零容量不改变已实际抵达的授予，超容量兵力照常返程。仅路过、盟城、在途、到达已脱战和容量返程不触发。冷却中抵达仍记为已处理，原地等到冷却结束不补发；旧档抵达记录缺失按已到达处理，重复读档不重发。 test-skill-jiewei.cjs 8项覆盖实际入城75士气、部分/满容量、主将与抵达范围、城下拦截、跨出征冷却、阻塞到达不排队、威慑、存档及动作定义校验。

关兴雪恨：公共skillFacts以opponentOwner区分吴军和其他攻击目标，无主目标使用空字符串，无对手时不提供该事实，复用条件数值修正及普攻结算；不写回属性、不新增持久化字段。换目标或对方易主实时重算，关兴既有奋烈绑定保留。 test-skill-xuehen.cjs 5项覆盖主副将/驻城、当前归属、逐次对手、实际野战/攻城双向伤害、技能兵损排除和v20读档。

张曼成神上使：公共battleEnter事件的grantModifiers新增smallestFriends目标与limit（1～8）数量配置，先按发动快照选目标，再复用限时数值状态、来源校验及个人冷却。攻城按实际到达的同城围城友军选取，避免逐队更新顺序漏授。无队友仍授予本队；孤立按原规则独立阻止外援，已授予效果按12秒到期或部队消失结束，不因来源撤离/覆灭重选或提前撤销。沿用v20现有skillEvents、skillCooldowns、skillModifier，无新字段。 test-skill-shenshangshi.cjs 7项覆盖主副将、最少两队快照、范围排除、排名不换人、冷却/新战斗、孤立、来源离场、真实野战/同时攻城、存档与定义校验。

成公英困而有谋：新增公共moraleThreshold钩子，共用城市阈值的越界消费处理、eventMemory.consumed、grantModifiers和个人冷却；普通出兵及技能撤城出兵结束时检查初值，自然、技能、状态士气变化后检查越界。回复触发后仍返回原士气操作的实际变化量，避免偷取士气等调用重复计算技能收益。脱战不清阈值消费；v20旧档缺失历史记录时仅建立当前低士气已消费记录，不追发奖励，重复读档不重置。 test-skill-kuneryoumou.cjs 8项覆盖主副将低士气出兵、80边界、重新越界、冷却内消费、自然/断粮/技能扣点、威慑/禁言、鬼才、普攻减伤及存档迁移。

田楷驰援：复用destinationBesieged移动条件及reinforce抵达事务；无冷却的自身士气回复动作允许随军主将/副将使用，现有主将限定技能不变。沿用arrivalSite记录终点与势力，每次实际抵达只判一次；v20无新增字段，旧档已在终点且缺历史记录时不追发。 test-skill-chiyuan.cjs 5项覆盖实时加速、主副将、受攻/和平抵达、合并顺序、中转/盟城/返程排除、城下拦截、士气上限/威慑及存档幂等。

陈珪离间合兵：新增公共battleEnemyCount条件事实和largestBattleEnemy目标选择，复用condition事件、grantModifiers数值状态与个人冷却。两项削弱组成一个负面效果包，共用免疫、洞察抵挡、反计反射及驱散；仅普攻通道生效。无新存档字段，沿用v20技能事件、冷却及来源状态记录，读档不重发、不刷新期限。 test-skill-lijianhebing.cjs 8项覆盖主副将、战场与敌我筛选、最大兵力重选、固定期限、普攻通道、洞察/反计、禁言/鬼才、真实战斗推进、存档与非法配置。

王威乘隙：新增公共afterDamage触发约束unengagedTarget，沿用命中事件与负面grantModifiers。fieldBattles在重置交战标记前取快照，结合实际接触时间记录目标；普攻出手时消费资格，只有命中事件提交削弱。v20技能事件行新增可选openingTargets（目标ID与势力对），创建/清理/严格校验共用，旧档缺失时补空、不追发，重复加载不重置。负面状态共用免疫、洞察、反计、驱散和个人冷却，状态显示为普攻削弱。 test-skill-chengxi.cjs 9项覆盖主副将、接触快照、跨步等待、首次未命中、护盾吸收、缴械/禁言/冷却、逐目标消费与离场、鬼才/反计及存档迁移与校验。

冷苞据险迎战：复用主将sustainStatus地形条件、battleEnter的once:sortie记录、grantModifiers数值状态与精确到期时间，无新增引擎处理和存档字段。两项效果独立：据险随山路野战条件实时变化，已授予首战增伤保留到原10秒结束。旧档正在交战且缺少首战记录时按既有迁移规则不追发；技能未写冷却，不新增冷却。 test-skill-juxianyingzhan.cjs 6项覆盖主副将、两种山路/平原/攻城、普攻通道、首战次数、独立生命周期、驱散、存档与旧档迁移、入城重出征和实际接战计时。

胡轸急进：复用departureRule与grantSortieStatus一次性出征状态、battleEnter的once:sortie记录及grantModifiers数值效果。没有持续补回状态的光环，无新增引擎分支或存档字段；出征状态与首战记录在入城/覆灭时清除，旧档不追发，无额外冷却。 test-skill-jijin.cjs 6项覆盖主副将、出征状态来源、驱散不补发、野战/攻城共用首战、普攻通道、状态独立期限、存档迁移、非法来源与再出征。

刘磐侵边：新增公共attackingDestination事实，查询最终目的地与当前敌我关系，复用movement数值规则。沿用v20，march新增可选returning:true标记强制返回和取消集结后的返程，校验仅允许true且与operation互斥，正常新出兵无标记；既有overflowReturn、withdrawal、support.returning继续复用。旧档缺失标记保持原军令，不猜测历史返程来源；读取不重置路线或实际位置。 test-skill-qinbian.cjs 6项覆盖主副将、跨城中转、赴集结与等待、实时敌我关系、技能派兵叠加、各类返程排除、强制返回/集结取消和存档兼容。

牛辅屯兵：新增公共cityDeparture出兵快照钩子与friendlyDestination事实，成功出兵后、武将离城前记录来源；普通出兵、AI与技能撤城复用。沿用v20可选army.cityDepartureGrants，保存heroId/skillId/ruleId/origin并按目录推导数值，严格校验来源、规则、普通城及重复记录；旧档缺失不补授，入城或覆灭清除，容量返程不继承。send内部finalTarget参数使AI赴集结按最终目标判定；已授予加速不再检查目标归属，外部增益仍受孤立压制。 test-skill-tunbing.cjs 9项覆盖驻将征兵、普通城与关口、无将及本人出征、最终目标、AI集结、来源离城与途中改令保留、满城返程、技能撤城、失败原子性及存档校验。

波才聚势：扩展公共combatTime/combatModifiers：sameTarget:true按目标累计，复用周期与叠层上限。v20事件行保存timedTarget=[据点ID,归属]、targetIdle和stacks，普通战斗会话仍独立运行，野战不冒充攻城时间；目标易主不复用旧层数。仅同目标普攻读取层数，入城或覆灭清除。旧档缺失记录从零开始，不补历史攻城时间；保存严格校验层数、目标、余数和独立中断钟。 test-skill-jushi.cjs 8项覆盖主副将与上限、野战及和平中断、5秒重置、换目标与易主、普攻通道、禁言沿用无冷却被动规则、入城清理、真实tick一致性、读档和非法配置。

孙权坐断东南：直接组合rulerRule、waterRoute、fieldOnly、terrainDamage下限与damageTaken百分比接口，不新增技能专用引擎处理或持久化字段。按当前君主与势力实时重算，驻城、随军或调遣不改变君主光环；换君主或归属后立即失效，外部光环沿用孤立限制。减伤参与现有100%/50%/10%排序，读档仅推导、不重复授予。 test-skill-zuoduandongnan.cjs 6项覆盖河流与大河、复合地形真实伤害、非水路和攻守城排除、普攻通道、君主任命与调遣随军、无将队及盟军排除、减伤排序、孤立、行军及存档幂等。

孙乾转护：共用终结伤兵包，先结算同轮伤亡、反击及刘备接收，再创建独立非战斗运伤实体；不攻击、驻扎、疗伤或占可战容量。沿合法己方/盟友道路经过据点而不移交，到己方终点一次移交伤兵并按普通入城补给容量结算。v20可选woundedTransports保存来源、道路位置、余下路线、各类伤兵及尚未脱离的出发敌军ID；旧档缺失不补建，读档不重发、不重置保护。地图和部队列表显示运伤队，列表沿用势力筛选。 test-skill-zhuanhu.cjs 11项覆盖副将/主将、仁德优先、末次伤亡与兵种守恒、速度、出发保护/新遇敌、改道/断路、盟城经过、入城容量与补给、败退独立、存档校验/幂等及地图列表DOM。

刘备仁德：复用woundedClock与healWounded，战中疗伤不回复驻扎士气、不扣驻扎粮草，非驻扎行军仍暂停。新增battleWoundedRecovery、acceptDefeatedWounded两项公共资格查询；伤亡与延迟兵损先生成临时伤兵包，统一结算同轮伤亡和反击后仅向存活接收队移交一次，无新持久化字段。接收无限额，刘备优先接收全部；无合格刘备队时才轮到孙乾运输，复用转护运伤实体。 test-skill-rende.cjs 7项覆盖主副将无限接收、最终兵损转换及兵种守恒、同轮覆灭、同战场与阵营/驻军排除、延迟兵损、真实战中疗伤、禁疗、驻扎与重复读档。

傅佥关城死战：复用combatTarget计时和逐目标账本；allBesiegers模式在满阈值时枚举当前攻城敌队，grantUnitEndStatus的tether复用skillGrant标识来源。源将离城、原关失守解除本来源，不清除其他来源疲敝。反计转移后仍保留原驻将来源，免疫/洞察仍消费本场目标机会；v20严格校验来源城市、规则及阈值，读档不补发。 test-skill-guancheng.cjs 7项覆盖耐久阈值、30秒、多队与后来敌队、排除野战/在途/己方、离城来源清理、免疫拦截、脱战重置、反计、真实攻城和存档。

陆抗围城打援：复用siegeContribution、grantStatus及skillCooldowns；新增公共siegeRelief事件，由真实道路接战前的攻城快照与到城援军共同判定，锁定当前目标后结算。持续野战和普通换目标不重触发，冷却中发生转换不排队；不改变既有道路拦截或入城规则，无独立持久化字段。 test-skill-weicheng.cjs 5项覆盖逐队贡献、真实攻城转野战、主副将、未攻城/普通野战/守军出城排除、60秒冷却、读档与再次转换。

徐庶无言：公共castOfficerStatus先预检个人目标、角色及范围，再依序调用applyOfficerStatus与applyNamedStatus。禁言只影响所选武将，破阵作用其部队；沿用免疫、反计、洞察以及个人状态随人移动规则，两项独立拦截。驻城/主将/副将共用懒初始化主动冷却，不新增存档字段，不抽签；失效目标不消费冷却。UI复用hero目标并支持armyId展示主副将和道路。 test-skill-wuyan.cjs 7项覆盖城内/道路主副将、距离与阵营、原始智力边界、个人与整队分离、预检原子性、洞察/禁言、保存迁移及配置；test-battle-ui.cjs补1项目标标签与实际施放DOM检查。

王累倒悬苦谏：公共statusDurationFactor在applyStatus通过免疫、反计和洞察判定之后，仅对最终接收方的新有限负面状态计算时长；使用cap=.5避免重复折半，保存已计算的expiresAt，validate不再应用。新增有界uniqueSkill减伤选项：先合并同来源同技能，再在同技能多来源间取最高，随后参与现有100/50/10排序。无新存档字段。 test-skill-wanglei.cjs 9项覆盖新状态/刷新/延迟、已有状态不回算、同名不叠、普攻范围、关口/随军/归属、免疫/反计/洞察、读档和配置校验。

孙权制衡：扩展公共castChoice的ownAdjacentCity选择器与cityBranches={recruitment,guard}，复用skillChoice来源、归属、到期时刻及严格校验；每次查询由besiegers推导分支。征兵接原产出接口，普攻减伤接原技能100/50/10排序；不减技能直接或持续兵损，无新持久化字段。 test-skill-zhiheng.cjs 8项覆盖目标与纯预检、动态切换、野战拦截/联盟、减伤排序、伤害通道、离城/易主/读档、共用冷却及DOM施法。

徐盛奋身：新增公共事实currentTargetTroopRatio，复用普通属性修正、condition首次出征标记与现有背水状态。部队属性与原始兵数不改写；旧档缺记录按既有迁移保护不补发，重复读档不刷新次数或期限，无新存档字段。 test-skill-xusheng-fenshen.cjs 5项覆盖严格兵力比较、主副将、野战/水路范围、其他攻击者、首次条件与10秒上限、真实接战和存档。

华雄关前逞威：公共combatTarget的firstContact模式复用每场targets和skillCooldowns。首次接敌先记目标再判断有效武力差，至少10点施加威慑并普攻增伤30%，差值不足仅普攻增伤10%。增益持续10秒，两分支共用25秒个人冷却，威慑被免疫仍消耗合法发动。旧档缺记录且已交战时只登记当前目标、不补发增益；已有记录读档不重置，无独立新存档字段。 test-skill-huaxiong.cjs 8项覆盖武力差含10、有效属性、普攻范围、首次接敌/换目标/冷却、脱战重置、免疫、主副将、实际战斗和旧档。

公孙瓒白马义从：combatTarget的targetChange可声明initialTarget以覆盖首次攻击。恐慌随来源主将及当前目标实时关联，转火、停止交战或来源消失即失效。同目标驱散后不自动补发，重新开始攻击可再次触发。

典韦血战：触发时立即授予65点护盾。battlePackage的duration通过事件行windowUntil保存减伤的绝对到期时刻。新触发时主将持续15秒，副将持续10秒，按技能来源的当前角色放大普通攻击实际挡下的伤害。主将先增加30个百分点再乘以3，且每次普攻命中时附加相当于典韦有效武力7%的直接兵损，复用骁将的命中结算。副将只将合计普攻减伤乘以1.5。正向易伤照常结算。时间到移除额外兵损和减伤，护盾至耗尽、入城或覆灭。事件行在窗口内用consumed标记已经授盾。读档仅对旧规则明确记录待发的护盾提前授予一次。关银屏跨层事件允许在对目标授予状态的同一步，为自身施加限时数值增益。

张绣「宛城夜袭」复用每次出征的首次普攻标记。真正出手即消耗机会，无论是否命中都先破除目标的「护盾」。命中时将该次普攻伤害乘以4，并在命中后施加「混乱」与「封疗」。仍保留其他状态的免疫判定与旧存档已用次数。

马岱「截击」附加的直接兵损按命中结算，实际扣兵转化为等量的8秒「护盾」。被吸收的伤害、延后结算的兵损和同一击的普攻部分不计入。护盾在本轮伤害结算后生效，沿用现有护盾刷新规则。

旧档已经生效的「火计」普攻伤害压制保留原数值至到期。缩短技能冷却时，v22存档保留已发放的绝对冷却时刻；新触发按新数值计时。庞德、郭淮、太史慈和张任既往冷却保留原到期时刻。凌操已获得的「冒进」维持存入时的增伤与期限。姜维保留已有交战时间，在下次交战时按45秒周期结算。典韦已生效的旧窗口保留原到期时刻。关兴既往冷却时刻可读取但不再阻断新伤触发；旧版关前逞威和裸衣的在途增益维持存入时的数值与有效期。

袁谭争胜：复用targetTroopRatio动态条件、unitDefeated击溃归因与激昂同名刷新；存档保留已有状态到期时间，不补发击溃奖励，无新持久化字段。 test-skill-zhengsheng.cjs 5项覆盖兵力等值与动态比较、普攻/野战范围、主副将、击溃归因、刷新、实际战斗和重复读档。

刘琮委政：复用eligibility/forbidOffice与canGovern统一资格校验，任命、初始化、旧档和AI共用；读档卸任同时清理依赖本城内政官的远程治理，无新持久化字段。 test-skill-weizheng.cjs 7项覆盖新旧任命、税收、AI、远程治理清理、定义校验及UI DOM禁选。

糜竺倾资相助：公共grantCityResources适配器报价不修改状态，成功施放才加资源与提交skillRuntime次数；固定资源不受基础产出0.75或其他生产倍率影响，无新存档字段。 test-skill-qingzi.cjs 7项覆盖独立容量、小数/满仓、原子预检、位置限制、转属与读档次数。

陈宫设策：扩展公共councilStatuses.contribution={attribute,ratio}，出兵预检计算快照，成功出兵保存可选army.councilAttributes=[{heroId,skillId,ruleId,value}]；严格验证定义、来源、占位及有限非负数值。新旧局无字段无需补值，读档不重算、不为旧部队补授。入城/覆灭及容量返程统一release清理。 test-skill-shece.cjs 8项覆盖90→18、补强顺序与无将队、反计/隔绝、来源离城、原子性与名额、重复读档及清理/非法字段。

郭图急攻邀功：直接复用councilStatuses.followUp.on=firstBattle、councilTasks及现有狂暴状态；行军时不提前生效、重复接战和读档不续时，无新存档字段。 test-skill-jigong.cjs 6项覆盖延期首战、野战/攻城真实入口、无冷却占位、离城/入城与重复读档。

普攻次数事件normalAttack：trigger={everyAttacks:N,cooldown:true}，仅随军主将/副将；combatHit记录本轮是否实际出手，settleHits在兵损前按原始普攻包派发，连击内部额外攻击不重复派发。共用eventEligible、commitSkillEvent及skillCooldowns，冷却中不累计；attackCount属于本次出征的skillEvents规则记录，不随换目标、比例不足、脱战重置，入城/覆灭统一清理。新局从0开始、旧记录缺失补0，有字段严格校验整数、阈值及冷却一致性。黄盖历战养士直接复用sustain与battleEnter，无专属处理器。专项test-skill-gongyaoji.cjs 7项与test-skill-lizhanyangshi.cjs 3项通过。

兵力阈值解除状态：事件grantStatus可选removeBelowTroops，限定自身军队、有限正阈值，不能与来源绑定或事件窗口混用。生成状态保存troopGuard={skillId,ruleId,at}并按定义验证来源、类型和期限；applyCasualties实际扣兵后及施加后立即cleanupTroopGuards，严格低于阈值时只删除带该标记的状态。状态可用性另做实时阈值检查，治疗不会补回已移除状态；同名状态被其他技能刷新后按新来源执行。字段为v20可选状态元数据，旧档缺失不补发，非法来源或未来施加时刻拒绝。凌统专项test-skill-lingtong.cjs 6项通过。

首战护盾复用battleEnter的trigger.once=sortie及grantSortieStatus，野战与攻城共用首次标记。grantStatus允许until:unitEnd替代duration，仅限resident、自身城市、tether:true；复用skillGrant来源校验和实时失效，正面状态不得携入军队。朱然护盾驻守时保留至耗尽或失守，离城撤销；每20交战秒刷新且不叠量，连续脱战5秒重置周期。张昭远端治理由总摄众务共享数值乘0.5，按来源任职、直接道路相邻、己方普通城及职位空缺即时推导，无独立存档字段。专项：node tests/test-skill-resident-shields.cjs。

协理复用assignGovernance(mode:copyProduction,ratio:.2)，目标改为有内政官的相邻己方普通城。复用skillGovernance记录，无新持久化字段；任免及离城入口按模式校验并删除失效选择，原城卸任不影响驻将资格。recruitmentRate/grainProduction/moneyProduction可传false跳过复制项，生产阶段用临时productionCopySnapshot冻结来源最终速率，阻断循环与城池结算顺序影响。目标在自身最终产出后添加复制量，不重复放大；既有民心停产、库存及兵粮容量限制仍生效。纯报价及读档不产生资源。专项node tests/test-skill-xieli.cjs。

afterDamage可配置trigger={on:hit,everyHits:N,cooldown:true,resetOnTargetChange:true,resetAfter:5}。公共命中事件仅在条件满足、冷却就绪且本次普通攻击命中时累计，整份连击合并结算仍一次。attackCount与attackTarget:[id,owner]|null保存在原skillEvents规则行；交战对象变化时（即使未命中或武力不足）立即清零，连续脱战5秒也清零，冷却期间不累计。目标引用允许已离场的历史ID，非法格式及计数、冷却内非零计数拒绝。原normalAttack/everyAttacks规则仍保留孙尚香的出征计数，不受新重置策略影响。专项node tests/test-skill-baimayangwei.cjs及test-skill-gongyaoji.cjs。

新增trainingMoneyCost与unitType条件，用于出兵报价中各现代兵种的新增转换单价；沿用dispatchCost来源/君主查询，再叠科技训练费用折扣，合计向上取整。军费单算，已有兵种不重购。battleReduction可配置requiresPartner:true及limit:all，要求同场另一支可战兵达minimum且有真实主将的己方部队，随后覆盖全场己队；原陆抗按兵数排序最多两支的行为不变，同名去重及技能减伤排序共用。无新持久化字段。专项node tests/test-skill-guanxi.cjs。

incomingAttackCount是公共战斗事实：在同战场、存活且敌对的部队中，统计fieldTarget指向本队的数量；缴械、眩晕或本轮未命中不影响锁定计数。它与本队夹攻目标的coattackCount分开，不持久化。田豫奇兵复用condition/cooldown、grantStatus及grantModifiers；专项node tests/test-skill-qibing.cjs。

limitSortieStatus是battleEnter且once:sortie的有界动作：{kind:status,handler:limitSortieStatus,target:self,grant:出征规则ID,duration:秒数}。同技能同角色的引用规则必须仅授予一个grantSortieStatus。出征时复用sortieGrant标记来源；首战仅缩短仍存在且匹配本技能/武将/部队的状态，清除until与sortieGrant，保留普通expiresAt（护盾同步缩短shieldUntil）。不重新授予已驱散效果、不缩短他人覆盖的同名效果。首战记录沿用skillEvents，期限沿用已有状态字段，新局和v20旧档不增新字段。专项node tests/test-skill-lvfeng.cjs。

### 战场光环周期与逐目标命中

`grantAuraStatus`仅用于主将野战的combatTime规则：`{kind:"status",handler:"grantAuraStatus",target:"self",aura:同技能光环规则ID,status,duration}`。引用同角色battleReduction规则，复用当前接收名单；已授状态不因名单排名变化撤销，源队离开该场野战或覆灭立即撤销。正面状态的skillGrant在此分支保存`{skillId,ruleId,battleAt}`，battleAt取源队fieldJoinedAt，沿用sourceHeroId/sourceUnitId定位；其他skillGrant仍为原两字段格式。v20有字段严格验证，无字段不补历史授予。多来源激昂仅当前有效同名状态支付士气周期，不重复叠加。

`afterDamage`新增`trigger:{on:"hit",perTarget:true,resetAfter:5}`，仅军队使用，不能混入冷却、出征一次或命中计数。复用skillEvents规则的targets数组保存`[单位ID,势力]`，每场逐目标去重，换目标不清除；连续脱战5秒统一清空、入城删除会话、读档保留。免疫视为一次合法触发，未命中或条件不符不消费。当前用于吴懿，条件与普攻减伤继续复用coattackCount/targetIsCurrent。

验证：`node tests/test-skill-sanchao.cjs`、`node tests/test-skill-xiejun.cjs`。

### 状态层数跨阈值

`afterDamage`的`trigger:{on:"hit",cooldown:true,stackThreshold:{grant:同技能持续奋战规则ID,stacks:1至5}}`只允许授予一个目标grantStatus。同角色sustain规则必须产生奋战。combatHit记录本次命中各技能来源的层数变化，dispatchAttackEvents仅在指定来源从低于阈值变为达到阈值时提交；冷却中越线、满层保持不延后补发。数据沿用既有奋战stacks/targetId及hero.skillCooldowns；临时stackTransitions不写存档，旧档不会重放阈值事件。关银屏使用五层阈值。严纲只配置chargeBonus，仍由骑兵首次冲撞通道消费chargeUsed。

验证：`node tests/test-skill-hunv.cjs`、`node tests/test-skill-qizhen.cjs`。

## 「伐」层计数器、汉旗与伐层护盾

「九伐」的层数记在可选 `hero.skillValleys={skillId:层数}`，`valleyStacks` 属于只读来源事实（`SOURCE_FACT_KEYS`），别按单位事实查询。增层用 `{kind:'attribute',handler:'valleyGain',target:'self',amount,max,attributes:{command:1}}`，可选 `chance` 走 `rngState`；失层用 `handler:'valleyLoss'`。两者只允许挂在无冷却、无出征次数的一次性事件上，且范围必须是主将部队。实时换算用 `scale:{field:'valleyStacks',ratio,min,max}`，只作用于 modifier，不改原始四维。

- `rideGrant`／`rideSortie`：攻下敌方据点只在 `hero.skillRides={skillId:城市ID}` 留标记，下一次成功出征才消费并授予「乘胜」；站点必须是有效城市，非法值拒绝。
- `rallyBanner`：`{kind:'status',handler:'rallyBanner',target:'self',status,duration,valleyLoss,grants}`，只允许 `hook:'condition'`＋`trigger:{once:'sortie'}`＋主将部队，条件读 `valleyStacks` 与 `bannerUnlock`。首次真正叠满上限时引擎写入 `hero.skillBanners={skillId:{}}` 作永久解锁，手工设层不算达成、之后再满层不重复记录。发动时授予本体与 `grants`，并把期满失层排进同一记录 `{pendingAt,loss}`，由 `settleBanners` 逐帧按 `s.time` 结算，不依赖状态被移除的瞬间，也不掷骰。同一出征最多发动一次，新出征重新计次。
- `valleyShield`：`{kind:'status',handler:'valleyShield',target:'self',status:'shield',field:'valleyStacks',base,ratio,max}`，只允许 `hook:'condition'`＋`trigger:{once:'sortie'}`＋单动作。`grantValleyShield` 按 `min(max, base + ratio × 层数)` 结算触发时盾量，使用 `applyNamedStatus` 的 `shieldAmount` 与 `until:'sortieEnd'`。盾量发放后与层数变化无关，脱战后保留。

`effectiveCommand`、`effectiveMight`、`effectiveIntelligence` 在 `baseArmyCombatStats` 中于副将补强前计入主将属性，只影响战斗层。`criticalDamage` 只在 `attackDamage` 的暴击分支生效，全局基准为 `CONFIG.criticalDamageMultiplier+CONFIG.criticalDamageBonus`。九伐的击溃增层概率为 40%，受伤与溃散失层概率各为 70%。三层起的 5 个百分点普攻免伤与同技能每层免伤相加。汉旗持续 20 秒，给主将统率、武力各 +10 和智力 +5，同时授予本队纳降、激昂和暴击伤害加成。新发动的汉旗期满扣 3 层，旧存档已排期的扣层按其中记录结算。

九伐使用 `combatTarget` 的 `targetChange:true` 模式记录最近交战目标，沿用规则行的 `targets`，最多保存一项目标 ID 与归属。首次接战或旧档缺少目标记录时先登记目标。交战中换敌方目标时按当前伐层结算，3 层起施加卸甲 5 秒，9 层同时施加易伤 5 秒。切回先前的目标也算一次切换，脱战满 5 秒清除记录。同一步先同步持续连击，再结算切换效果，最后判定再振汉旗。三层额外普攻免伤只受当前伐层控制。

九伐用 `combatTime` 的 `resetAfter:0` 模式累计连续交战时间，每满 10 秒判定一次 15% 增伐，脱战即清零。满层不掷骰。周期增层先于连击同步、换目标和再振汉旗，计时复用规则行的 `clock`，旧档无该规则行时从零开始。再振汉旗的暴击伤害加成是 60 个百分点。

「天任」随军规则只在姜维担任主将时生效：行军减益每「伐」无视 10%（最多 90%）；`campSupply` 的 `campGrainCost` 每层 −5%（最多 −45%）。可战兵首次跌破出征时的一半，获得 50 加每层「伐」20 点的护盾，最多 230 点。`shieldDepleted` 按 `eventGrant` 识别 `firstHalf` 授予的护盾。击破后本队士气 +10，并获得 10 秒的普通攻击免伤 +10 个百分点和 15 秒反击。旧档中的护盾保留已结算盾量，无来源标记的旧盾不补发击破奖励。驻城的 `publicSupportRecovery` 带 `{field:'besieged',op:'eq',value:0}`，`wallRepair` 不带受攻条件（引擎只在未受攻据点结算自然修复）。`siegeWear` 按直接相邻的敌方城市或关隘数每处 −20%，无主、同盟据点不计，城防损耗最低为 0；该规则在本城受攻时照常生效。

天任通过 `casualty` 的 `woundedRatio` 按每层「伐」加 4 个百分点，最多加 36 个百分点。本人率队击溃敌军时，`unitDefeated` 的 `healWounded` 可用 `perValley:true` 按结算时层数换算治疗比例。天任每层恢复本队当前伤兵的 6%，最多恢复 54%，九伐若在该次击溃获得新层也计入。恢复仍走通用伤兵治疗，封疗时无法恢复，特殊兵种伤兵按原构成回补。

验证：`node tests/test-skill-jiufa.cjs`、`node tests/test-status-effects.cjs`。
