# 开发手册：三国 · 山河试局（当前版，2026-10-27 改写）

本文件只写当前开发契约与常用命令，不再追加逐批日志。改写前全文已逐字节存入档案 [archive/DEVELOPMENT_HISTORY_20261027.md](archive/DEVELOPMENT_HISTORY_20261027.md)（改前 SHA256 `7314bfe760d54b2a…`，已与主代理双向校验通过）。默认入口是 `../agents.md`；模块职责与按函数名的搜索入口见 [ARCHITECTURE.md](ARCHITECTURE.md)。

九伐新局字段 `jiufaRouteEnabled:true` 允许路线选择；旧档缺失时保留缺失并沿用原路线，其他值或其他剧本持有此字段拒绝。选择记录复用 `research.shu.eventChoices`，魏国路线科技仅在选定时写入 `completed`，移除后不自动重发；路线二后续研究与功业须声明跨势力选择门槛，详情见 [TECHNOLOGY.md](TECHNOLOGY.md)。存档版本仍为 v22。

攻城普攻科技可用 `siteSiegeAttackBonusAgainstProfileByKind` 声明目标势力科技树和地图据点类型，`engine-technology.js` 展平数值，`engine-combat.js` 按当前守方 profile 与 `siteKindOf` 读取，并与其他攻城普攻增伤同层相加；`engine.js` 负责注入据点类型查询。数值只在科技目录，未新增存档字段或随机消耗。

路线二科技可用 `enemyRoadDisruption` 声明受影响科技树、无向路段、速度惩罚与出征粮耗；`engine-technology.js` 汇总已完成科技，`engine-actions.js` 按当前路段计算部队速度，出征路线报价与 AI 集结预算共用路段粮耗倍率。新研究不改变静态地图数据、运输队、武将调遣或旧部队的已付粮草，不新增存档字段或随机消耗。详见 [TECHNOLOGY.md](TECHNOLOGY.md)。

路线二选择当刻记录 `jiufaBranchLossEligibility` 的 `hanzhong`／`yangping`／`baishui`／`jiameng` 布尔资格，按当时是否属蜀独立确定；旧档允许缺少后加的白水及葭萌资格，缺失不推断或补发。只允许九伐路线二持有结构完整且值合法的字段；失守功业须有对应资格和合法授予时间。攻占蜀属据点时各自授予一次，时间写入 `eventAt`；读档不补发，不新增随机数。详见 [TECHNOLOGY.md](TECHNOLOGY.md)。

九伐路线二「葭萌殉国」使用独立触发类型 `jiufaJiamengMartyrs`，不依赖择线时失守资格。攻城易主前快照葭萌实际蜀方驻将，入城后授予功业、按快照处理阵亡并结算魏方驻军损失；`jiufaJiamengMartyrs:{heroes,attacker}` 保存阵亡人物 ID 与夺关势力，用于弹窗分支。字段只在事件触发时产生，旧档缺失不猜测历史；校验限定九伐、路线二、对应功业已完成、阵亡名单不重复且只含罗宪／黄崇、夺关势力合法且非蜀，并要求完成记录与快照相互对应。使用既有 `eventAt` 保存触发时间，不新增随机消耗。详见 [TECHNOLOGY.md](TECHNOLOGY.md)。

路线二「南中复叛」复用白水关资格快照及功业授予时间：选线前已失守时选定当刻授予，选线后失守则自失守功业记录顺延30秒；已选路线的旧档有明确资格 false 时可在下一次事件结算补授，缺快照不推断。`rearOutputMultiplier` 仅作用九伐后方城市征兵、征粮和税收最终速率，与原有修正相乘；不影响容量。触发与效果使用既有存档字段，不增加随机消耗。详见 [TECHNOLOGY.md](TECHNOLOGY.md)。

「举国赴难」通过 `requiresOwnedSite` 与 `requiresSiteNotOwner` 按当前归属判断剑阁与白水关，配合路线二 `chosenOption`；选线时已满足则当场授予，否则在后续事件结算检查。既有路线二旧档即使缺选线时白水快照，也可凭当前据点归属触发，不推断历史；功业授予时间不得早于路线功业时间，达成后不因据点易主撤销。无新增存档字段或随机消耗。详见 [TECHNOLOGY.md](TECHNOLOGY.md)。

九伐魏蜀路线二研究的目录标记 `jiufaBranchExclusive` 由 `researchGate.chosenOption` 自动派生，事件授予型研究也包括在内；标记不进存档，也不改变效果。蜀汉败亡后的统一停效尚待实现，需同时处理 `improves`、特殊读取、研究队列与依赖，详见 [TECHNOLOGY.md](TECHNOLOGY.md)。

研究目录可声明 `legacyDuration` 作为旧在研记录的原基础时长；`validateResearch` 以此兼容原始及折扣后的旧期限，不修改 `readyAt`，新立项仍使用当前 `duration`。白水固守当前60秒、旧值70秒；已完成记录按现行目录效果计算，不新增存档字段。详见 [TECHNOLOGY.md](TECHNOLOGY.md)。

九伐路线二失守功业可声明 `requiresHeroOwner` 检查当次占领时蜀方武将归属，并以 `unlessPreviouslyCompleted` 对照本次结算前的功业记录，避免首次条件不满足后补触发。傅佥「关山忠魂」复用事件移除武将通道，其驻城、领军、调遣等位置均不豁免；已离蜀或死亡则跳过。无需新增存档字段。

九伐司马懿可选字段 `jiufaRen` 为 0–9 整数：新局初始化为0，旧档缺失按0使用但不猜测历史功业与过去年份；读取幂等，非法值或其他武将／剧本持有此字段均拒绝。功业在真实授予时、指定年份在跨年时检查当前归属；仅记录与显示层数，不参与任何属性或战斗计算。详见 [TECHNOLOGY.md](TECHNOLOGY.md)。

九伐神将钟会复用 `zhonghui` 名册身份。路线二、钟会势力已注册且钟会实际驻守该势力的成都时，结算转换并记录可选 `hero.jiufaZhonghui:true`。旧档缺字段沿用原形态。主动冷却走 `skillRuntime`，连续普攻走 `skillEvents`，逐目标中毒间隔使用可选 `jiufaPoisonReadyAt`，错令与其主动封锁期限走命名状态。形式转换、字段合法性及来源均受校验，沿用 v22。斗蛐蛐提供独立选择项，开局名册不增加武将条目。

神吕布为独立目录身份 `s_lvbu`，战局不配置登场，斗蛐蛐可选。旧全国战局按名册扩充批次补入未配置身份。辕门保存于目标状态，来源部队可选 `yuanmenCooldowns` 保存逐目标施加冷却；触发时才创建，读档校验层数、来源和期限，旧档不推测历史。主动冷却与每次出征的触发记录沿用既有字段，存档版本仍为 v22。

神陈宫为独立目录身份 `s_chengong`，战局不配置登场，斗蛐蛐可选；全国旧档按扩充批次补未配置身份，九伐名册不变。死节、画策、谋势及死节守护作为目标状态保存来源和期限，死节保存首次授予时的兵力快照。部队可选 `huaceCooldownReady:true` 保存下一次主动施法的冷却奖励，成功施法时消费；舍身次数沿用出征事件记录。旧档缺字段不补发，重复读档不重置，存档版本仍为 v22。

神曹操为独立身份 `s_cao`，战局不配置登场，斗蛐蛐可选；全国旧档按扩充批次补未配置身份，九伐名册不变。魏武状态保存在来源部队，窃取属性状态及快照保存在目标部队，校验来源、层数及期限；施法冷却与交战周期使用既有可选事件记录。旧档不推测历史，重复读档不重置，存档仍为 v22。

本初统军｜袁绍为独立身份 `s_yuanshao`，现有战局不配置登场，全国旧档按扩充批次补未配置身份。出征部队可选 `yuanMode`、`yuanHitReadyAt`、`yuanBuffUntil`、`yuanBuffReadyAt` 保存形态和战斗计时，缺省为进攻或未触发；临时骑兵使用可选 `yuanSummon:{sourceId,expiresAt,attributes?}`，`attributes` 保存召唤时有效统率、武力、智力的60%快照，由现有战斗时钟处理结束与归队。旧档骑兵缺少快照时沿用无主将默认40/30/30，不推测来源历史。挑衅沿用既有状态结构；切换冷却缩短后，旧档仍可保留原有15秒的剩余冷却。字段严格校验，重复读档不补发，存档仍为 v22。

瞋目横矛｜张飞为独立身份 `s_zhang`，现有战局不配置登场，全国旧档按扩充批次补未配置身份。部队可选 `feiRage`、`feiLastCombatAt`、`feiThreatCooldowns` 与 `feiStunCooldowns` 记录瞋目和逐目标冷却；虎威作为负面状态记录层数、周期、来源与武力快照，来源离场后持续期间使用快照。字段和状态须校验，旧档缺失不推测，重复读档不补发，存档仍为 v22。

业火焚舟｜吕蒙为独立身份 `s_lumeng`，仅斗蛐蛐可选，现有战局不配置登场；全国旧档按独立扩充批次补未配置身份。业火作为目标负面状态保存层数、周期、来源和最后施加时的智力快照，吕蒙部队可选 `lumengReactionReadyAt` 与 `lumengShieldReadyAt` 保存冷却。状态与字段严格校验；旧档缺失不补发，重复读档幂等，存档仍为 v22。

## 1. 运行模型与加载顺序

AI 研究先用与 `researchQuote` 共用的 `researchBlockReason` 检查势力、已完成、前置和剧本闸门，再逐城计算可研究科技的报价；城市技能、资源、受攻判定与最终提交仍走原报价接口。此筛选不缓存战局状态，也不改变选择顺序或随机数消耗。

AI 防守规划仅在单次只读调用内筛选一次己方非战役部队，逐城汇总来敌和可及时到达的援军；敌我关系、最早到达时间及运输队到防仍逐城计算，不跨规划缓存部队状态。

城外拦截的其他方向预留复用防守规划的来敌、驻城技能和防御系数；扣除本方向贡献时向下取整以避免少留兵。驻扎避敌使用 `aiArmyContactTime` 的实际敌对判定，不以势力 ID 排除高平陵特殊部队。

AI 进攻候选在一次评估中为同一目标复用守军、到防援军、需求兵力和目标价值；每个集结点仍独立计算可出兵力与路线，下一次决策重新读取战局。

AI 评估进攻候选时，每座供兵城的多面临敌检查在同次只读评估中复用；本城集结直接通过，实际派兵及后续决策重新检查兵力和相邻敌军。

机会出击单队候选通过注入的 `previewExpedition` 使用正式报价；多队候选在 `withUncachedAiDispatch` 隔离副本中按实际 `send` 顺序核对完整方案。仅对可能成为最优的候选试算，真实派兵仍走原入口；专项 `test-ai-opportunity-strike.cjs`。

道路拦截候选在评分可胜过当前方案时核对实际出兵：单队用正式报价，多队在隔离副本中按真实顺序支付与出兵，并确认总兵力达到拦截需求；专项 `test-army-strategy.cjs`。

AI 远方目标寻路在单次路线计算或单次权重前推中复用城市防御系数；新一轮查询重新读取驻军、城墙与武将状态，不改变路线排序。

单次研究报价对同一城市只收集一次 `research` 技能效果，粮费、钱费和时间各自用共用修正器计算；效果只在当前报价内复用，不跨城市、立项或状态变化缓存。

`combatModifiers` 在一次攻击与统率减伤计算中只收集一次该单位的 `attributes` 技能效果，分别通过共用修正器计算武力贡献和统率减伤；效果只在本次调用内复用，不跨战斗状态缓存。

普通攻击中，同一地形上下文的冲锋、道路减伤、水战免伤和地形伤害按需共用一次 `damage` 技能效果收集；其他上下文的查询仍独立计算，结果只在本次攻击内复用。

普通攻击计算暴击时，部队复用本次已算出的战斗属性中的智力；守城方仍独立选取驻城谋士。此复用不跨攻击，副将及武将状态变化会在下一次攻击重新计算。

守城方选择围城对手时，逐支计算攻击系数并选出最高者，同值按部队 ID 排序；不跨选择缓存，围城和武将状态变化即时生效。专项：`test-combat-opponent.cjs`。

`ownerProvidesHook` 的逐 tick 缓存同时记录有来源和无来源的结果；`setHeroOwner` 将武将加入新势力时使该势力缓存失效，装备赋予技能仍在缓存查询前单独检查。缓存不跨 tick、不落盘；同一 tick 招募带技能武将的失效行为由 `test-skill-framework.cjs` 覆盖。

技能事件候选签名中的军议来源只对部队检索，战局推进时复用已有势力武将池并核对当前归属；城池不具备军议角色，不再扫描全体武将。无缓存时仍查全体名册，军议关联变化依旧由签名实时感知。

全国剧本页面的旧版纯名册存档须包含玩家与同剧本、同开局年月的有效名册；读取时先校验名册，再构建并校验战局。已有 `war` 字段的存档始终走战局校验，空内容或损坏数据视为读取失败并保留原档，可使用页面提供的备份新开入口。地图剧本不接受纯名册格式。专项：`test-scenario-play.cjs`。

九伐魏国 AI 的「曹爽伐蜀」筹备期和首批最低兵力读自科技目录 `aiCampaign`。主攻和至少一路侧翼共用同一份战局快照，隔离 tick 查询缓存后按已授予功业的实际出征规则试算，成功后同轮发放并重放军令。可选字段 `army.jiufaXingshiAdvance` 存本次出征的战役目标，须为已授予「兴势进兵」的魏国参战部队且目标在主攻或侧翼目录名单内。旧档无该字段时照常读取，已有功业不重授，存档版本沿用 v22。

- 原生 JavaScript：无构建流程、无 npm 依赖、无服务器；浏览器直接打开 `index.html` 运行。
- 脚本加载顺序以 `index.html` 为准（现值，勿凭记忆改写）：heroes → relationships-data → relationships → world-map → **engine-map** → world-map-art → skills → effects → units → technologies → **engine-technology** → **engine-ai-officers** → **engine-ai-targeting** → **engine-ai-operations** → **engine-ai-casting** → **engine-faction-events** → **engine-diplomacy** → **engine-skill-events** → **engine-roster** → **engine-supply-transport** → **engine-transfers** → **engine-production** → **engine-combat** → **engine-battle-events** → **engine-actions** → **engine-field-duel** → engine → app → atlas → hero-library-data → hero-appearances → hero-library → scenario-184 → scenario-190 → scenario-jiufa → jiufa-map-art → scenario-war → scenario-map-layout → scenario-play → scenario-preview → scenario-190-preview → scenario-jiufa-preview → scenario-jiufa-map。`scenario-map-layout.js` 是页面侧纯几何模块，必须先于 `scenario-play.js`；九伐地图艺术与布局模块不依赖引擎装配。关系链自身的顺序是 `heroes.js` → `relationships-data.js` → `relationships.js`（数据工厂必须先于查询层）。`engine-map.js`、`technologies.js`、`engine-technology.js`、`engine-ai-officers.js`、`engine-ai-targeting.js`、`engine-ai-operations.js`、`engine-ai-casting.js`、`engine-faction-events.js`、`engine-diplomacy.js`、`engine-skill-events.js`、`engine-roster.js`、`engine-supply-transport.js`、`engine-transfers.js`、`engine-production.js`、`engine-combat.js`、`engine-battle-events.js`、`engine-actions.js`、`engine-field-duel.js` 必须先于 `engine.js`（引擎在末尾按同名绑定消费其工厂返回值；`engine-ai-operations.js` 的装配点在 engine.js 内部排在外交之后、`engine-ai-casting.js` 紧随其后（野战施技读取 `aiContactLead`），与 `<script>` 顺序无关）；`hero-appearances.js` 排在引擎之后，登场名册在 `createScenarioRoster` 调用时才读取它。
- `engine-technology.js` 在引擎初始化时接收科技目录、通用科技、运行势力清单与剧本识别，集中计算 `factionTechnologies`、`technologyEffects`、`technologyBonus`、`siteCapacityBonus`；改善与择定、窗口、据点修正及 WeakMap 缓存沿用原逻辑。研究、功业授予和存档校验仍在原处，数值目录、API、存档与随机行为不变。
- 每个模块是双入口 IIFE：浏览器挂全局（GameEngine、EngineAiOfficers、EngineAiTargeting、EngineAiOperations、EngineAiCasting、EngineFactionEvents、EngineDiplomacy、EngineSkillEvents、EngineRoster、EngineSupplyTransport、EngineTransfers、EngineProduction、EngineCombat、EngineBattleEvents、EngineActions、SkillCatalogue、HeroRelationshipData、Scenario184 等），Node 走 `module.exports`；跨文件依赖统一 `typeof module!=='undefined'?require('./x.js'):root.X`。新增依赖必须同时登记浏览器加载顺序并同步读取源码的测试，规则见 ARCHITECTURE。
- `engine.js` 是纯状态：禁止 DOM、浏览器存储与 `Math.random()`。玩家/UI 用 0.25 秒小步推进，但大 dt 并非「不等价」：`tick(s,dt)` 自己按边界切分——战局含事件武将时逐 0.25 秒拆步，任何跨过盟约／科技／败退／流亡／出使到期时刻的 dt 会在该时刻切成两段，其余情况一次步进。

## 2. 模块职责（详表与函数入口在 ARCHITECTURE.md）

九伐玩家普通自动补给按备战需求停止：粮目标为 `min(粮仓容量,max(2400,min(目标兵额,800)×基础每兵粮耗+2400))`，钱目标为金库容量60%。兵额平时取征兵上限（关口取常态关口兵额），受攻时可提高到 `aiDefensePlan.reserve`，始终不超过驻军容量，并扣除到防兵力。候选优先级按可运输物资的缺口比例计算，粮、兵各权重3，钱权重1；现有粮少于备粮目标40%时，运粮加权1，60秒内受攻加权6。总分再除以 `1+实际运输秒数/180`。在途预留降低下一轮剩余需求，使多个方向获得补给；不记录历史轮转计数。沿用先粮后兵、来源留存和共用配额。专项 `tests/test-jiufa-player-auto-grain.cjs` 覆盖需求停运、多前线、近源和受攻增援。

玩家运输节拍统一调用运输模块的 `playerSupplyTransportRound`：地图战局先尝试原有特殊后方首跳补给，成功则本轮不再派普通补给；未发车才尝试玩家自动补给。九伐普通自动运输最多占总运输配额减一，手动车队也计入占位，为特殊后方保留一格；已有超额车队不撤销，只暂停新增普通自动车队。两类调度共用 `supplyIncomingCargo`，关闭玩家自动补给不关闭特殊后方既有补给。全国调度行为不变。不新增存档字段。专项 `tests/test-jiufa-player-auto-grain.cjs`。

- 数值单一来源：科技 `src/technologies.js`、兵种 `src/units.js`、技能 `src/skills.js`＋`data/skill-specifications.json`（机器源）、城市与道路 `src/world-map.js`、登场资料 `src/hero-appearances.js`、登场时钟与名册规则 `src/engine-roster.js`（`ROSTER_MONTH_SECONDS=100` 只在这里定义）、粮钱运输与运输 AI 规则 `src/engine-supply-transport.js`（报价扣费、逐段推进、满仓等待、道路失守、AI 配额选线、AI 运兵与 `supplyIncomingCargo` 在途粮钱兵汇总只在这里定义）；技能战斗事件的触发会话、效果提交与战斗事件校验只在 `src/engine-skill-events.js`；关系数据（名单、来源标签、君主偏好、忠诚限制、私人关系与阶段）只在 `src/relationships-data.js` 的 `HeroRelationshipData(C)` 工厂里构建，关系查询与招募评分（`lordRelation`／`personalRelation`／`evaluate`／`recruitmentChance`／`matrix`）只在 `src/relationships.js`，两边不复制第二份数据。引擎与 UI 不复制第二套常量。
- 引擎拆分现状：受控地图注册表（`ENGINE_MAP` 的 `ids`／`normalizeId`／`get`／`forState`／`forCity`／`siteOf`／`travelFor`／`rememberState`／`rememberCities`，`world`／`jiufa` 两个只读适配，含 `combatDamageFactor`／`siegeDamageReduction`／`transportPlan` 与按 `mapId`＋`cities` 身份刷新的绑定）实现在 `src/engine-map.js`；AI 驻城价值与武将调遣（`stationedProfile`／`aiStationPlan`／`aiGovernancePlan`／`aiOfficerCandidates`／`aiManageOfficers` 等）实现在 `src/engine-ai-officers.js`；AI 目标估值与城市权重（`rulerAllowsOffense`、`aiTroopRequirement`／`aiTargetDefenseFactor`／`aiAttackRequirement`／`aiTargetReinforcements`／`aiProjectedAttackRequirement`／`aiTargetValue`、`aiCityTargetBias`／`setCityTargetBias`／`clearCityTargetBias`／`initialTargetBias`／`validateTargetBias`、远程走廊前推共 15 个名字及 `TARGET_BIAS_*`／`AI_ROUTE_*` 常量与校验辅助）实现在 `src/engine-ai-targeting.js`；独立剧本登场运行时（`createScenarioRoster`／`validateScenarioRoster`／`tickScenarioRoster`／`rosterDate`／`rosterDue`／`scenarioRecruitQuote`／`scenarioRecruitableHeroes`／`recruitScenarioHero`／`ROSTER_MONTH_SECONDS`）实现在 `src/engine-roster.js`；粮钱兵运输与玩家自动补给（`quoteSupplyTransport`／`dispatchSupplyTransport`／`supplyTransportPosition`／`advanceSupplyTransports`／`aiSupplyTransportLimit`／`aiSupplyTransport`／`supplyIncomingCargo`／`playerSupplyPolicy`／`setPlayerSupplyPolicy`／`playerAutoSupplyTransport` 与 validate 用的 `migrateSupplyTransports`／`validateSupplyTransports`）实现在 `src/engine-supply-transport.js`；势力功业与剧本事件簇共 38 个名字（窗口／效果查询如 `factionWindow`／`eventWindow`／`specialUnitMorale`／`yellowOwner`、旧档清理 `pruneCoalitionResearch` 与 `LEGACY_EVENT_TIME_FIELDS`／`LEGACY_EVENT_LIST_FIELDS`、功业记录与授予 `awardEventTech`／`awardScenarioStartTech`／`record*`／`awardFactionCaptureTech`／`awardFactionControlTechs`、战斗功业结算 `awardFactionBattleVictories`／`awardReliefVictory`／`awardDongZhuoRelief`／`awardLiuyanDefense` 等、tickStep／fieldBattles 小快照 `reliefSiegeFrames`／`noteCapitalSiegeStart`／`awardYellowSiegeCrowd`／`snapshotWhiteHorseEncounters`／`snapshotEventWatch`）实现在 `src/engine-faction-events.js`；外交与联盟簇共 51 个名字（好感度初始化与校验、行为记录与赠礼／胜利／救援结算、盟约提议与到期、背盟滚动、AI 结盟评估与出使、抗黄联盟、战意权重与压力判断）实现在 `src/engine-diplomacy.js`；技能战斗事件簇共 27 个名字（事件候选与会话、阈值／交战／援军推进、效果提交与冷却、普攻／受损／盾破／灭队触发分派、出征与抵达记录、`validateSkillEvents`）实现在 `src/engine-skill-events.js`；AI 防守与战役行动簇共 23 个名字（`aiDefensePlan`／`aiSafePlan` 城防额度、`aiHostileBorders`／`aiCanSupplyOffense` 敌对边境与攻势供给判定、`aiDefendFronts`／`aiInterceptColumns` 增援与道路拦截、`armyGathering`／`aiArmyRoadState`／`aiArmyContactTime`／`aiContactLead` 道路与接触时间、`operationGroups`／`aiCapitalCampaign`／`aiCampaignGoal`／`aiOperationState`／`aiOperationLimit`／`aiIndependentOperation`／`updateOperations`／`cancelOperation` 集结与战役状态、`aiHarassment`／`aiRoadInterception`／`aiOpportunityStrike`／`aiExpedition` 试探与远征、`aiRoadAttackWeight` 候选评分的进攻道路减益权重）实现在 `src/engine-ai-operations.js`，`aiArrivalTime` 与 `aiDecisionContext`／`clearAiDecisionContext`／`aiDecisionRoute`／`attackRoadDamageFactor`（战斗结算所用道路倍率的只读入口，倍率只在 `scenario-jiufa.js` 的 `combatRules` 里定义）因被武将调遣、外交与本簇共用仍留在 `engine.js`。十一者都由 `engine.js` 以工厂注入依赖并保留同名绑定（`engine-map` 在引擎顶层最先装配，其余工厂都经注入读取它；注入放在全部词法依赖初始化之后，避免 TDZ；AI 目标估值必须排在武将调遣解构之后、功业事件注入之前，因为它读取 `stationDefenseValue` 又向功业提供 `setCityTargetBias`／`clearCityTargetBias`；其余硬顺序为功业事件 → 外交 → AI 战役行动 → AI 主动施技 → 技能战斗事件 → 登场名册：外交读取 `eventWindow`，AI 战役行动读取外交的 `aiOffenseChance`／`factionDominant`／`factionAttackWeight`／`recordFactionAttack`／`antiYellowCoalitionActive`、功业的 `eventWindow` 与运输簇的 `supplyIncomingCargo`，技能战斗事件读取外交的 `recordDiplomacyVictory`／`recordRescueDefeat`，名册读取外交的 `initializeDiplomacy`／`validateDiplomacy`／`allianceKey`；反向依赖（ai-officers 与 supply-transport 要 `aiDefensePlan`／`aiHostileBorders`、排在运输之前的 ai-targeting 要 `supplyIncomingCargo`、diplomacy 要 `armyGathering`）由 `engine.js` 在注入点用按原参数转发的一行同名闭包（如 `aiDefensePlan:(s,owner,objective,context)=>aiDefensePlan(s,owner,objective,context)`）延后读取，调用只发生在 tick 期，不产生第二份实现），38 个功业事件名字全部不进 `GameEngine` 公开 API；`eventObject`／`exactKeys`、`let tickEventCandidates` 与 `tickStep` 中 tick 缓存的创建／清空留在 `engine.js`，技能战斗事件模块只经运行期 getter 读取 `tickEventCandidates`／`tickHeroesByOwner`；`relationFactions`／`relationObject`／`relationPair` 与 `changeFactionAffinity` 留在 `engine.js`，避免依赖环；`aiOfficerRound`、`aiOfficerReadyAt` 与出兵／施技协调、战局内的登场推进与校验（`advanceHeroArrivals`／`validateHeroArrivals`）仍在 `engine.js`；AI 主动施技簇的 7 个名字（`aiCityCastHostile`／`aiCityCastChoice`／`aiCastScore`／`aiCastCitySkills`／`fieldCastLead`／`aiCastFieldSkills`／`aiSkills`）实现在 `src/engine-ai-casting.js`，经 deps 读取 `engine-ai-officers.js` 的施技白名单与 `engine-ai-operations.js` 的 `aiContactLead`，施技阈值、同分排序、冷却／次数扣除与随机数消费不变；开场功业由 `createWorldGame` 在原调用点执行 `awardScenarioStartTech(s);`（实现已入模块），依赖 `hitA`／`hitC` 战斗局部变量的守城／围城即时授予（`dy_holdLine`、`han_capitalDefense`、`dz_defendCapital`、`gs_holdNorth`、`ly_shoucheng`）与围城伤害仍留在 tickStep 原处；`validateResearch` 与总 `validate` 的调用顺序、错误优先级不变。
- 剧本适配：`scenario-184.js`／`scenario-190.js`／`scenario-jiufa.js` 提供开局定义与 `saveKey`；`scenario-war.js` 的 `createApi`/`forScenario` 只做主引擎适配与旧档迁移，不独立结算；`scenario-play.js` 负责全国战局交互，军队／运输队地图标签布局由无 DOM 依赖的 `scenario-map-layout.js` 负责。
- 可玩剧本三个：荆襄（`createGame`）、184 黄巾全国、190 反董卓联盟（均走 `createWorldGame`，190 五家已用独立科技树）；atlas 全国浏览页与九伐中原独立细图（`scenario-jiufa.js`／`scenario-jiufa-map.js`，独立道路里程、正常行军耗时、子午道默认减速、战斗伤害规则、253 年魏蜀武将名册／驻城与 42 处据点初始钱粮兵，不含实际收入）是预览。九伐预览页本身不结算；底层 `createMapGame` 的地图战局已在战斗结算中读取剧本伤害系数与关口免伤、在运输中读取剧本路线与道路秒数，但**不新增可玩入口**，预览页文案也尚未改成「已接入」（改动落在允许范围外）。

## 3. 状态要点

装备字段：武将可选 equipment 的 weapon／mount／treasure 为已注册的对应槽位装备 ID 或 null；整个字段及槽位缺失按空槽，validate 严格拒绝非法值，缺失不补字段，重复读档幂等。四维从 heroEffectiveStats 与统率／政治快捷查询统一派生，不改变原始属性；存档仍为 v22。局内武将详情传入当前战局武将和有效四维，显示三个装备槽及加成；首页武将目录不展示战局装备。装备目录 ID 由槽位与名称组成，已登记 ID 应保持稳定；撤下或更名的装备保存在 legacyItems 中供旧档识别与原属性聚合，不在装备列表展示；fantasyIds 是列表末尾的神话与幻想展示分组，不改变槽位和存档。普通与幻想装备均已设四维，空属性表示无加成；太平要术属于普通宝物。装备技能文字以目录 description 保存；神话与幻想32件装备技能均已接入，条目由 `implementedFantasy` 明确登记。设计稿约定不设专属、同类比例相加；常规受伤概率降低仅保护装备者本人、同类最多降低100%，不含特殊技能伤将及代受伤；随军速度指部队行军。普通兵器、已有说明的普通坐骑和宝物效果已接入；宝物出征效果只在成功创建部队时结算，周期护盾复用装备事件计时并在脱战时清零。势力装备库为 `state.equipmentInventory`：每个剧本势力对应装备 ID 数组，同 ID 可有多件，开局为空；旧档缺字段时迁移为空库，不推测原有装备或归属，重复读取幂等。validate 拒绝缺失或多出的势力、非数组和未知装备 ID。`equipmentInventory(state, owner)` 返回副本，`changeHeroEquipment(state, owner, heroId, slot, id)` 校验所属势力并在装备与库存间原子交换；卸下或替换的物品回到该武将所属势力库，库存不足拒绝操作，旧装备和在外武将不受影响。获取途径和初始归属尚未设计；当前仅提供底层接口，尚无局内装备库操作界面。纯数值型技能增强与授予已接入，首次接战、条件触发和首次骑兵冲撞复用技能事件并独立记录装备来源；装备可用 exclusive 单个或多个武将 ID 替换通用技能分支并叠加专属四维；injuryProtection 可按比例降低常规受伤判定，指定即时技能、光环、主动技伤害比例、战斗包和冷却支持定向增强，其他尚未支持的类型仍拒绝配置，范围见 SKILLS_API.md。更换装备（包括卸下）必须传入实际战局，且本人驻守己方城市或关口；出征、调遣、败退、流亡及抽象后方不能更换，读档不因此剥夺已穿装备。承影剑、风神盾和龙鳞铠的兵力阈值使用出征兵力；风神盾各阈值每次出征一次，护盾取当前兵力10%加固定值，仍按同名护盾取最高值；龙鳞铠低于20%时实际治疗后消耗本次出征机会。阈值盾保存 `equipmentGrant.shieldBasis` 并验证盾值上限，旧档缺少出征兵力不推测。遁甲天书只缩短新施加且可确定来源为敌方的有限时长状态，已有状态、未知来源及不定期状态不追溯；选项状态需保存并校验 `skillChoiceDurationFactor`。承影剑的低兵力条件读取目标部队出征兵力；新出征部队在装备出征增兵结算后记录 `sortieTroops`，旧档缺失不推测、不触发该条件，城市无出征兵力也不触发。专项见 tests/test-equipment-fantasy-events.cjs、tests/test-equipment-fantasy.cjs、tests/test-equipment-inventory.cjs、tests/test-equipment-engine.cjs、tests/test-equipment-mounts.cjs。

装备败退字段 `equipmentDefeatRetreat` 仅在野战败退时创建，保存参与武将、装备事件来源与触发时间；存活部队必须处于撤离命令，覆灭部队可保留到武将离场。读取拒绝不存在的来源、重复武将或未来时间，缺失不推测。白义的保命次数沿用装备事件 `sortieUsed`；撤离继续使用原 `withdrawal` 路线与通行保护。详见 SKILLS_API.md。

神话宝物的宝光、吞噬、龙势、燎原冷却、续命期限与援军名单保存在装备事件行；虎视及龙威保存装备来源，来源装备卸下时立即清除相关状态。新字段缺失不补过去效果，非法层数、期限和来源拒绝，重复读取幂等；七星灯旧驻扎事件和飞龙道袍旧暴击事件仅按已登记来源严格迁移。续命到期由正式战局与斗蛐蛐共用结算入口处理。

九伐中原开局纪年为234年10月（丞相八月病逝五丈原后的两个月），原有253年参考名册与驻城配置沿用，不重新按234年筛选武将；`engine-map.js` 的 `rosterDefinition.month` 直接读剧本 `scenario.month`，不再有第二份月份常量。内部剧本标识 `jiufa-253`、函数 `enterScenario253` 和存储键 `sanguo-jiufa-253-v1` 为兼容保留，不代表界面年份。`scenario-war.js` 验证九伐外层存档时，合法旧档（`startYear` 为 253 或 `startMonth` 为 1）先经引擎校验，再把 `startYear`／`startMonth` 归到剧本现值；按新日历收敛既有 `skillYears`，不改变已推进时间、原始四维、资源、战斗随机状态、功业奖励或弹窗确认记录，重复读档幂等。月份后移使旧档的当前日历年最多前移一档，年度成长可能随之结算一次，其余进度不动。其他纪年组合仍拒绝。同一存档链路上还有一条名册迁移：开局纪年是234年10月，在位魏帝为曹叡（226—239），而旧档名册里是239年才即位的曹芳，`scenario-war.js` 的 `migrateJiufaRuler` 只认「有曹芳且无曹叡」这一种旧形状——用按新名册构建的曹叡记录整条替换，驻城、随军、调遣与伤势随旧档，君主、内政官与军队主副将引用一并改到曹叡，曹芳名下的 AI 招募目标记录、出兵禁令与技能运行时条目直接删除（禁令不转嫁、任命随人转移）；已含曹叡的存档原样返回，重复读档幂等，两种形状都不匹配的仍由 `E.validate` 拒绝。地图战局的存档武将集合与地图 `heroIds` 逐一对齐（数量不符即「存档格式或版本不兼容」），所以本图名册的任何增删都必须配套一条迁移。专项：`test-scenario-jiufa-war.cjs`。

- 荆襄：`createGame(config)`，10 城＋武关、蜀魏吴、11 将；可选 `rulers`／`diplomacy`／`observer` 覆盖。
- 全国：`createWorldGame(config)` 接收 `player/factionDefinitions/roster/cities/factionTechnologyProfiles` 等，`roster` 由 `engine-roster.js` 的 `createScenarioRoster` 构建、进入战局前用 `validateScenarioRoster` 校验；全国存档对象为 `{player,war}`，`war.scenario==='world'`。
- 地图兼容战局（底层，不开放玩家入口）：`createMapGame({mapId:'jiufa',player?,observer?,rngState?,targetBias?})` 用法与 `createWorldGame` 同型，`scenario:'map'` 且持久化可选 `mapId:'jiufa'`（当前唯一非 `world` 标识）；`world` 与旧档没有 `mapId`，缺省按 `world` 解析；显式 `mapId:null`／空串／未知标识直接拒绝，不会被当成缺省。据点、道路、地形、据点规则与名册都来自 `src/engine-map.js` 的受控适配，状态结构与主引擎一致，含 `supplyTransports:[]` 与 `nextSupplyTransport:1`（旧地图档整段缺失时由 `migrateSupplyTransports` 幂等补缺），`factionTechnologyProfiles` 为空、不授功业科技；`validate` 按同一地图比对据点名称、产出、防御与耐久，伪造地图标识、不存在的据点／道路与非本图元数据一律拒绝。运输在 `map` 战局按剧本 `transportRoutePlan` 取路线与整段秒数，后方据点只能发往第一跳，路线必须与 plan 逐段一致；`playerSupply` 允许全国与九伐保存，九伐开启后从普通后方据点自动向前线补给粮草、金钱与普通兵，沿用运输配额和在途预留；特殊后方继续独立首跳补给，运兵须目标现有粮草达到出征备粮线，不用在途粮草提前解锁；只运普通兵，并保留来源驻防额度和库存比例，按目标常态征兵兵额（关口用常态兵额）扣除在途到防后补足。后方据点归属固定，军队不得以它为起点、终点、途经点或军令目标（`validate` 以「后方据点归属无效」「军队不可进入后方据点」拒绝），文官调遣与运输仍可把后方作为端点，后方也不计入势力存亡判定。普通攻击的 `attackDamage` 读取地图 `combatDamageFactor`（野战／攻城方，攻城守城方为 1）与关口免伤；`siegeDamageReduction` 作为据点常驻免伤的只读元数据暴露，实际战斗路径按剧本单一规则经 `combatDamageFactor('siege','attacker',{from,to})` 折算到守军受到的伤害上。不新增存储键，地图战局不进入可玩入口。
- 武将状态互斥：驻城（`city`）、随军（`army`）、调遣（`transfer`）、败退（`retreat`）、出使（`envoy`）不能并存；`localHeroes`/`cityGovernor` 为只读查询。出使记录为可选 `{readyAt,destination,tech}`（归期／落点／功业id，属性数值不落档），由功业模块 `applyEnvoyReturn` 在归国当刻按目录发放，`validateEnvoys` 以「武将出使数据无效」拒绝过期归期、未知落点、多余键与不在本势力功业目录名下的 `tech`；不含该字段的旧档照常读取，流亡与转势力会一并删除它。
- 军队可选字段（`march/operation/transitTrail/withdrawal/sallyHome/skillEvents/…`）以 `validate` 白名单为准：缺失不猜测历史状态、不补发既往效果；已有值严格校验，非法即拒绝导入。
- 城市进攻权重：荆襄与全国共用可选 `targetBias`，结构 `{势力:{城市ID:{weight,until?}}}`，系数 0.1～4，实现在 `src/engine-ai-targeting.js`；只读查询 `aiCityTargetBias`，运行时用 `setCityTargetBias`／`clearCityTargetBias` 增删，`validate` 拒绝未知势力／城市、越界系数、多余键与空势力条目。未使用时不写入存档；过期条目保留以便回读字节稳定，评分按 1 处理。功业模块 `engine-faction-events.js` 通过依赖注入使用同一对写入函数：`awardEventTech` 按科技目录的 `effects.targetBias` 授予（地图无该城时跳过），`awardFactionCaptureTech` 调用模块内 `clearEventTargetBias` 在攻下目标城时一次性清除（无 `until` 的条目，攻下即删且此后不复活）；带 `duration` 的条目写成 `until=授予时刻+秒数`，只到期不清除；同一功业若带攻城延时（见下），记录新城的一方会在把 `until` 一并推到新的窗口末端，使权重与窗口同期结束：虎踞江东走 `applyEventCaptureRelief`，苍天已死走 `recordYellowDeadSkyCapture`（现值陈留×1.5、`duration:350`，每记录一座新城推到 `eventWindowEnd`；仅在该条目仍存在时推期限，已被清除的条目不复活）。开局功业（`trigger.type:'scenarioStart'`）由 `awardScenarioStartTech` 在 `createWorldGame` 里遍历全部势力授予，`eventAt` 因此为0、窗口从第0秒起算，进行中的旧档不补发。攻下即时奖励走同模块的 `applyEventCaptureRelief`：按目录 `effects.captureRelief.region` 与地图州属（`cityRegion` 经 `ENGINE_MAP.siteOf` 读当前战局地图的州属，不在引擎或模块另立城市清单）判定，用 `EVENT_CAPTURE_FIELDS`（`yt_deadSky`→`ytDeadSkyCities`、`sj_riverTiger`→`sjRiverTigerCities`，全模块只有这一处名单映射）逐城记录、每城只发一次，兵粮钱分别按 `cityCapacity`／`cityGrainCapacity`／`cityMoneyCapacity` 截断，超额不发不追扣，并把 `recoveryUntil` 设为当前时刻免除占领整备。另有一类只在授予当次发放的攻下民心（黄巾“黄旗入洛”的 `effects.captureSupport`＝50 补给洛阳）不走该通道，也不需要 `EVENT_CAPTURE_FIELDS` 名单或窗口：`awardFactionCaptureTech` 内的共用授予函数 `award(id,key)` 在授予成功时按目录把该笔民心写到本支军队的瞬时字段 `techCaptureSupport`（任何声明这个键的攻下功业都走这一条，不为单个势力写分支），`engine.js` 的 `applyTechCaptureSupport` 在占城民心下降与技能 `captureSupport` 之后消费并 `delete`，最高100、超出部分不发，不落盘、不参与 `validate`，与 `skipTechCaptureRecovery` 同一套瞬时写法。窗口末端统一由模块内 `eventWindowEnd`＝`eventAt`＋`windowEffects.duration`＋名单长度×`windowEffects.captureDuration`（缺省视为0）算出，`eventWindow`、`applyEventCaptureRelief` 与注入给 `engine.js`／`engine-diplomacy.js` 的同一函数都走这条路径，延时不落盘额外数值，因此延长对重复读档幂等。`engine.js` 的 `technologyBonus` 为热路径自计时，按同一公式只对带 `windowEffects.effects` 数值的功业（现为苍天已死）累加延时；给别的功业补 `windowEffects.effects` 数值时要同步那一行。系数与数值只写在 `technologies.js`，模块与引擎不复制。对无法与己方城市直接相邻的条目，正式攻势选目标时由 `aiForwardedTargetBias` 沿己方道路走廊（`roadsFor(s)`＋按当前战局地图解析的 `roadDistance` 有效距离，敌方沿途城按 `aiTargetDefenseFactor`＋驻军加价）前推到第一座可合法攻下的相邻敌城，`aiEffectiveTargetBias` 返回连续系数（权重1与过期中性、0.1～1 抑制、越大越强），只用于正式攻势评分；不落盘、不新增随机数消耗点、不创建远程军令，攻下落点后按新边界重算。机会出击仍只读直接条目。
- 城市生产：原始 `rate/grainRate/moneyRate` 永不改写；节奏倍率（`cityProductionPace` 等，现值以 CONFIG 为准）只在运行时应用、不落盘。关口基础产出恒为 0。
- 「首次攻下某城」型功业不占任何存档字段：`engine-faction-events.js` 的 `awardFirstCityCaptureTech(s,c)` 在占领序列末尾按目录 `trigger.type==='firstCityCapture'`＋`trigger.city` 匹配，并以 `research[owner].completed` 自身作整局一次的开关（与 `han_coalition` 一样不带时间戳）；授予后由 `engine.js` 调用 `engine-diplomacy.js` 的 `forceAllianceTerm(s,exclude,duration)` 两两写盟，盟期只读 `effects.allianceExtension`，排除对象只读 `trigger.excludeProfile`（经模块内 `profileOwner` 解析，`yellowOwner` 共用同一实现）。现值为何进「京师告急」`han_luoyangPact`，因此 `validate` 无需新规则、旧档可直接读入、随机数消耗点不变。目录若给这类功业声明了 `windowEffects`（现值：京师告急达成后150秒、`windowEffects.effects.defenseReduction:.3` 的守城免伤窗口），授予处与 `awardEventTech` 完全同型地把起点写进 `research[owner].eventAt[t.id]`，不新增字段名；旧档已完成该功业但没有 `eventAt` 时窗口视为未生效（不追溯补发），`validate` 仍走既有「completed 的限时功业必须有有限且不晚于当前时刻的 `eventAt`」口径，且因为只有 `eventAt` 存在时才校验，缺字段的旧档照读。
- 对黄攻势意愿不另立状态：`engine-diplomacy.js` 的 `yellowAttackWillingness` 只对黄巾势力目标返回倍率，来源是州郡合讨的盟期成员（倍率由 `engine.js` 从目录读出后以 `coalitionAttackWillingness` 注入，模块不写死数字）与攻击方 `completed` 中带 `effects.yellowAttackWillingness` 的功业（现为何进「京师告急」×1.5，授予后永久），两者取较大值而非相乘，再乘基础概率；另有一条**加算**口径 `yellowAttackChanceBonus`，只读目录 `windowEffects.effects.yellowAttackChance`（现为三家「拱卫京师」窗口内 +0.1、孙坚「江淮破贼」窗口内 +0.2，后者经 `windowEffects.atKey:'sjTwoAt'` 沿用旧档时间戳），由同批注入的 `technologyBonus` 汇总，加在倍率之后、`Math.min(1,…)` 封顶之前，最后才乘 `aiOffenseMultiplier`；因此倍率与百分点互不覆盖，且不新增存档字段、随机数消耗点不变。
- 跨势力功业同样不占存档字段：`awardFactionControlTechs` 按目录 `trigger.type==='factionTechCompleted'` 遍历，`trigger.profile` 经 `profileOwner` 解析成来源势力、再以 `hasFactionTechnology(s,source,trigger.tech)` 读其 `completed`，满足即用 `awardEventTech` 授予本势力，各势力自己的 `completed` 就是一次性开关；来源势力不在本局时跳过。现值为马腾 `mt_guardCapital`／公孙瓒 `gs_guardCapital`／丁原 `dy_guardCapital`「拱卫京师」，条件 `han_luoyangPact`，`windowEffects.effects` 为 `{movementSpeed:.6,recruit:.3,attack:.3,yellowAttackChance:.1}`、窗口800秒；前三项分别由 `armyTravelTime`、`recruitmentRate`、普通攻击结算经 `technologyBonus` 读取，`yellowAttackChance` 只由 `engine-diplomacy.js` 的 `aiOffenseChance` 读取（`technologyBonus` 作为同名依赖注入该模块，注入顺序不变）。`movementSpeed` 与 `marchSpeed` 是两种口径：`engine.js` 的 `armyTravelTime` 以 `/max(.1,1+movementSpeed)` 提高速度，`marchSpeed` 仍按 `×max(.1,1-marchSpeed)` 缩短时间，两者分别相乘；`technologyBonus` 的窗口汇总已同时覆盖这两个键，不新增存档字段与随机数消耗点。九伐用同一分支挂蜀方伴生功业 `jf_shu_hanlong`（来源 `profile:'jiufaWei'`＋`tech:'jf_wei_hanlong'`，常驻 `effects:{supportRecovery:.2}`、不带 `windowEffects`），它只带 `effects`、没有 `eventDialog`，因此记事窗仍由来源势力的魏国条目给出。
- 董卓184四条功业的取值来源与新增字段：`dz_capital`（入主京师）不再看洛阳原主，`awardFactionCaptureTech` 只按 `profile==='liangzhou'&&c.id==='luoyang'` 与 `completed` 判定，整局一次；`dz_guard`（收编禁军）的连续计时长短唯一写在目录 `trigger.duration`（现值200秒），`engine-faction-events.js` 的 `holdCitiesDuration(s,owner,id)` 从 `factionTechnologies` 读该值，引擎不再写死秒数，永久征兵与永久产粮分别走 `technologyBonus` 的 `recruit`／`grain`；`dz_ambition`（狼子野心）窗口四项走 `windowEffects.effects` 的 `movementSpeed`／`recruit`／`grain`／`attack`，不占 `marchSpeed` 口径。唯一新增的持久化字段是可选布尔 `army.dzReliefAttack`（西军入援触发那支援军的永久普攻标记），倍率只写在目录 `dz_relief.effects.reliefArmyAttack`（现值.5），`engine.js` 以模块级 `DONGZHUO_RELIEF_ATTACK` 读取后在普通攻击结算里单独乘算，语义与 `army.sjRaidBonus` 完全同型：旧档缺字段合法、读档幂等、`validate` 拒绝非布尔与该军 profile 非 `liangzhou` 的记录，190 董卓独立树不含该功业故在 `sjRaidBonus` 同一轮剔除分支里清掉残留标记；授予条件只看回合开始快照（该友城当轮正被黄巾围攻、`frame.reliefs` 里有存活的董卓增援队），不再要求解围结果。除该字段外该批无新增存档字段与随机数消耗点，存档仍为 v22。
- 厚赏养士（`dz_rewards`，184／190 两棵董卓树同 ID 同数值）的新军普攻标记：目录 `effects.dispatchAttack:.1` 是唯一数值来源，`engine.js` 以模块级常量 `DONGZHUO_DISPATCH_ATTACK` 读取；`send` 成立新部队时（与 `sjRaidBonus`、`bingzhouMight` 同一处）按 `s.factionTechnologyProfiles[a.owner]==='liangzhou' && hasFactionTechnology(s,a.owner,'dz_rewards')` 写入可选布尔 `army.dzRewardAttack`，普攻结算单独乘一次，随队保留至覆灭或解散、不追溯在外部队与源城驻军、科技之后失效不撤销。持久化契约：建局不预置该字段（缺失合法）、`validate` 拒绝非布尔与该军 profile 非 `liangzhou`（错误文案「厚赏养士加成记录无效」）、重复读档幂等、无迁移；两个剧本的董卓树都含这条科技，故与 `dz_relief` 相反，190 不做剔除。士气 +5 仍取自 `specialUnitMorale` 里对 `dz_rewards` 的既有硬编码，本轮按最小改动未重构。
- 并州雄武（`dy_might`）从「挂部队军旗」改为出兵标记：数值唯一写在目录 `effects.dispatchAttack:.08`／`dispatchTakenReduction:.05`，`engine.js` 以模块级常量 `BINGZHOU_MIGHT_ATTACK`／`BINGZHOU_MIGHT_TAKEN` 读取，普通攻击与所受普攻各单独乘一次；`send` 成立新部队时与 `sjRaidBonus`、`dzRewardAttack` 同一处按 `s.factionTechnologyProfiles[a.owner]==='bingzhou' && hasFactionTechnology(s,a.owner,'dy_might')` 写入可选布尔 `army.bingzhouMight`，达成前已在外的部队与源城驻军不补，标记随该队覆灭或解散消失、不转移。持久化契约：建局不预置、旧档缺字段合法、`validate` 拒绝非布尔与该军 profile 非 `bingzhou`（错误文案「并州雄武加成记录无效」）、重复读档幂等；旧军旗字段 `army.banner` 不再是加成来源，`validate` 载入时无条件 `delete`，因此不做数值迁移。190 的 `technologyProfiles` 不含 `bingzhou`，故无需剔除分支。无新增随机数消耗点，存档仍为 v22。
- 窗口型功业的「攻下当次补发」沿用同一份城市名单，不另开字段：`recordYellowDeadSkyCapture` 在把城名写入 `research[owner].ytDeadSkyCities` 的当次，按目录 `windowEffects.captureSupport`／`captureDurability` 为该城补民心与耐久（现值 40／30，张角「苍天已死」）。同城重复占领、关口与窗口到期后的攻下都不补，耐久经 `cityMaxDurability` 裁断、民心经 `changePublicSupport` 封顶 100；引擎与界面不复制数值，无新增存档字段与随机数消耗点。
- 完整字段表、逐参数表与公式：档案「2. 状态与初始数据」「3. 核心参数及函数」及 [GAME_MECHANICS.md](GAME_MECHANICS.md)。

## 4. 存档与兼容边界（必须保持）

长安沿用街亭的可选 `jiufaShuControlSince` 字段记录连续属蜀起点。旧档若已持有长安但无记录，从恢复推进时起算。长安守定使用既有功业时间和 `ended`、`winner:'shu'` 记录终局，确认仍复用 `eventDialogAcknowledged`。

「关东集兵」使用 `research.wei.eventAt` 作为波次基点，`research.wei.guandongWavesSent` 记录已调出州数，部队以可选 `jiufaGuandongWave` 索引目录中的军号。旧档缺字段照常读取，已出波次不因援军离场或读档重发。校验限定正处于魏后方至洛阳首段的剧本援军才能从后方节点开拔，后方仍不可作为军令目标。

- 九伐新发远征部队可选 `army.expeditionKm`，从 0 累计实际道路里程，最多记录到惩罚封顶里程，随途中改道保留，部队实际入城时清除。旧档原在途部队缺字段时照常读档。校验拒绝跨剧本、越界及溢出返程携带记录，重新读档不会补扣粮草或士气。

- 九伐新攻势按 ETA 顺序取满足本次出征门槛所需的兵力，按人数加权长途权重 `max(0.5,1/(1+粮耗增幅×0.5+预计士气损失/100))`，同时乘入目标评分与直接出兵概率。免远征惩罚的短途兵已足够时权重为 1；让出的原战意抽签区间尝试前线运输备战，保留长途直攻机会，不硬性要求先运输。备战用 `aiPrepareOffensiveRally` 的 stage 模式：来源粮耗增幅须比本地多超过 10 个百分点，按运输秒数选近处，只计入 300 秒内可到达的运输与调兵。兵额覆盖 `CONFIG.aiSortieTroopRatio` 原有七成限制，在途预留避免重复发车，不新增存档字段。专项 `tests/test-ai-jiufa-offensive-rally.cjs`。

- 九伐街亭的可选字段 `jiufaShuControlSince` 记录本次连续属蜀的起点。攻占时立即记录，易主清除。旧档缺失时从首次实际推进的时刻记录。重复读档保留有效记录，其他据点、其他归属及早于开局或晚于战局当前时刻的记录视为非法。专项见 `tests/test-scenario-jiufa-anding.cjs`。


- AI 蓄兵记忆 `aiAssaultMemory` 是战局字段，三种建局入口初始化空数组；旧档缺失时 `validate` 只补空数组，不追溯猜测旧战役。每行按势力与目标唯一，保存连续次数、暂停与增强截止时间、是否仍在正式攻势、结束后回补观察截止时间，以及开战守军与战中最低兵力；`validateAiAssaultMemory` 拒绝非法字段与重复记录。数值与判定只在 `engine-ai-operations.js`，`settleHits` 只记录守军实际低点。这个机制不增加随机调用，蓄兵到期会回到原正式攻势门槛；专项见 `tests/test-ai-assault-reserve.cjs`。

- 存档版本 v22（兼容 v1～v21）。四个战局的存储键互相隔离：`sanguo-demo-v1`（荆襄）、`sanguo-yellow-184-v1`（184）、`sanguo-coalition-190-v1`（190）、`sanguo-jiufa-253-v1`（九伐）；任何入口不得跨键读写。
- 随机性只用 `rngState`；非明确玩法变更不得新增随机数消耗点。只读规划函数（`aiOfficerCandidates`、`aiTargetValue`、`aiAllianceEvaluation`、`aiRoadAttackWeight`／`attackRoadDamageFactor` 等）不抽签、不写状态。
- 运输存档边界：v21 补缺（`migrateSupplyTransports`）在 `validate` 的通用格式／RNG／数值检查之前，字段校验（`validateSupplyTransports`）在通用检查之后、AI 招募冷却检查之前；两段不得合并，非全国且非 `map` 的战局携带运输字段或自动补给字段由运输模块的 else 分支拒绝，engine 在原位置无条件调用，`finite` 由 validate 局部参数传入、模块内不复制第二套数值定义，迁移与校验两段不进 GameEngine 公开 API。运输队可选 `troops`（非负安全整数，缺失合法）；全国与九伐战局可选 `playerSupply={enabled,keepRatio}`（`keepRatio` 仅 0.2／0.5），缺失视为关闭、迁移不补写，观察者不得启用；`map` 战局允许运输与 AI 运输、旧档整段缺失时补空列表，其中九伐允许保存 `playerSupply`，其他地图仍拒绝，运输路线必须与剧本 `transportRoutePlan` 逐段一致。自动补给配置接口 `playerSupplyPolicy`／`setPlayerSupplyPolicy`／`playerAutoSupplyTransport` 与运输函数同在模块实现，前两者经 `scenario-war` 的 `supplyPolicy`／`setSupplyPolicy` 暴露。在途货物汇总只有 `supplyIncomingCargo` 一份实现：AI 发车裁剪、玩家自动补给预留、`aiDefensePlan` 到防与增援容量、目标估值的守方援军全部经注入读取同一份，纯状态只读，九伐复用可选配置字段，旧档缺失不补写、不消耗随机数，也不改变 tick 顺序。
- 迁移幂等：旧档仅在整个字段缺失时补默认值；重复读档不重复扣费、补粮、发钱或授予科技／战果；不向后追溯补发资源与历史损伤。已有非法值拒绝，不为通过校验而放宽规则。
- 新增持久化字段成套处理：建局初值 → `validate` 非法值拒绝 → 旧版本迁移 → 重复读档幂等 → 专项测试；可选字段缺失时不得猜测。科技只存 ID 与时刻（如 `research[owner].eventAt`），效果数值由目录派生、不落盘；若某条科技要在不新增字段的前提下声明 `windowEffects`，目录可写 `windowEffects.atKey:'旧字段名'` 让窗口起点改读 `research[owner][atKey]`（现例：孙坚「江淮破贼」用 `sjTwoAt`），`technologyBonus` 的窗口扫描按 `eventAt[id] ?? research[owner][atKey]` 取值，`validate` 的 `eventAt` 必填检查对带 `atKey` 的科技跳过、仍由 `LEGACY_EVENT_TIME_FIELDS` 那条旧检查负责；事件型城市列表（如 `ytFormerCities`、`ytDeadSkyCities`、`mtGateCities`）只存经历过的城市ID，加成与窗口延时按目录字段派生；列表型字段同样要成套处理——建局不预置、缺失合法、`validate` 拒绝非数组／重复城名／不存在或关口的城名／与所属势力profile和完成状态不符的记录，190 这类不属于该剧本树的旧档条目由 `LEGACY_EVENT_LIST_FIELDS` 在读取时剔除，不写迁移。
- 择定型功业只多一个可选对象字段：`research[owner].eventChoices[techId]=optionId`（`validateResearch` 检查，非对象／功业未达成／目录无 `choice`／选项 id 不在 `choice.options` 一律拒绝）。建局不预置、缺失合法＝待择定（两条国策都不生效，引擎不代玩家补决断），玩家方由记事窗按钮调 `chooseEventOption` 落档，AI 执掌与旁观在 `awardEventTech` 当刻按目录 `choice.autoChoice` 自动择定；择定写一次即锁死（改选返回「国策已经择定」），一次性属性在择定当刻结算一次，重复读档幂等，`technologyBonus` 行缓存与 `tickCityCapacity` 都以「整体替换 `eventChoices` 对象」的身份变化失效。按据点分流的容量加成不落盘：目录 `effects.siteCapacity:{kind:{garrison|grain|money}}` 由 `technologyValues` 拆成 `siteCapacity:{kind}:{field}` 键，`cityCapacity／cityGrainCapacity／cityMoneyCapacity` 只在 `ENGINE_MAP` 的 `siteRules` 分支应用并 `Math.round`，因此这三个函数的 `s` 参数在地图战局必须有值（全部调用点已统一传 `cityCapacity(c,s)`）。专项：`tests/test-scenario-jiufa-xixiang.cjs`。
- 2026-10-31 晚期九条技能未新增顶层存档字段：清议复用 `councilAttributes`，缓征／智囊／明鉴复用军议 `councilTasks`／`councilModifiers`／`status.councilHeroId`，扬威／乘机复用 `skillEvents.rules[]` 的计数与冷却记录，讨叛／聚众／息民只读派生事实。新增的 `once:'battle'` 只写既有规则行的可选 `battleUsed` 布尔：建局不预置；运行期新建规则行初始 false；旧档整段会话或该字段缺失时，若单位正在交战（`u.fighting` 或会话 `active`）保守补 true、本场不再追发奖励，连续脱战5秒重置后下场恢复，未交战或已清空会话补 false；已有合法布尔保留，`validate` 拒绝非布尔或出现在不允许的规则上，重复读档幂等。不可区分的历史奖励不补发。未新增随机数消耗点，存档仍为 v22。
- 道路查询用 `roadsFor(state)`，行军时间按当前战局地图读取（`ENGINE_MAP.travelFor`／`roadDistance`／`travelTime` 都带 `state`；`world` 复用 `world-map.js` 地理数据，地图战局用剧本自己的 `travel`／`marchProfile` 秒数），不回退屏幕坐标；`travel()` 覆盖新旧战局额外道路。
- `XLSX`、`outputs/`、`src/hero-library-data.js` 是人工快照：不自动导入、不回写、不删除；表格文字不作为引擎公式。

## 5. 验证与调试命令

斗蛐蛐在每个战斗回合完成交战与伤势结算后调用 `aiCastFieldSkills(s,true)`，第二参数允许双方（含原玩家归属）施技，正式战局默认参数仍跳过玩家。复用现有施技白名单、评分、目标校验与冷却，不调用整个 `aiSkills` 或世界回合。专项 `tests/test-field-duel.cjs` 覆盖双侧曹仁状态、冷却重复施技与固定种子复现。 主动施技给数值状态包评分时，将暴击率和暴击伤害合算为普攻期望伤害增量，再与承伤等修正一起比较。以当前交战目标计算基础暴击率，未锁定对手时按无智力差估算。不抽随机数。

斗蛐蛐队伍可分别为主将和副将选择兵器、坐骑、宝物；建局校验装备槽及物品后复制到沙盘武将，双方可选相同装备，不读取或改变正式战局装备库。装备属性、出征及野战效果复用正式结算；未选副将不得配置副将装备。专项 `tests/test-field-duel.cjs`。

同城进攻选将由 `aiOfficerRoadWeight` 对实际进攻末段估算道路免罚收益，接入 `aiSquadPower`，最多加权15%；普通地图伤害免罚仅按途中野战收益估值，不当作攻城增伤。九伐只读取当前已解锁的邓艾储层与地图真实倍率，未支持的道路免罚不预估。编队缓存键包含出发城，路由按同一决策批次缓存；规划只读，不增加随机数消费。专项 `tests/test-ai-road-officers.cjs`。

高平陵反击由目录 `trigger.waves` 定义四批（0/35/75/100秒，250/250/200/200兵），`duration:160`。提前结束须 `nextWave===waves.length`、响应关口清空且反击部队全部消失；到期时若洛阳城下仍有存活敌军交战，等待脱战，不另设超时上限。功业与奖励在实际结算时发放。存档校验保留旧版三批120秒已完成记录，进行中存档按新目录继续，既有部队不补差兵力。

日期型功业可声明 `trigger.requiresAnyOwnedSite:[据点ID,…]`，授予前只需其中任意一处当前属于受奖势力；空名单不满足，不累计历史归属。「遥望凉州」使用武都、陈仓任意一处门槛，专项为 `tests/test-scenario-jiufa-liangzhou.cjs`。

日期型功业可声明 `trigger.requiresSiteGrain:{据点ID:最低粮草}`，每次授予前逐项检查当前归属为受奖势力且本地 `grain` 达标；所有项须同时满足，不记历史达标、不汇总势力库存与在途运输。达成后的扣粮仍走 `effects.resourceCost`，只结算一次。「关中转粮」专项为 `tests/test-scenario-jiufa-guanzhong-grain.cjs`。

择定功业的临时效果可用 `windowEffects.choiceOption` 限定生效选项，未选或选其他项不生效；`startsOnChoice:true` 在选择命中选项时，将既有 `eventAt[功业ID]` 更新为实际选择时刻，避免等待弹窗消耗效果时长。`technologyBonus` 和 `eventWindow` 共用该选项门槛；其他功业仍按授予时刻计时。「静观魏廷」斥候路线使用独立的 `sortieGrainReduction` 窗口，永久改善只走选项的 `effects.improves`，不改写远征自身数值。

事件君主交接由 `effects.rulerSuccession:{previousHeroId,heroId,city}` 声明，`engine-faction-events.js` 复用退出清理与 `setFactionRuler`，动态追加继位者记录并替换英雄数组以刷新索引。开局名册不变；地图存档仅允许已完成功业声明的额外继位者。旧档在 `validateResearch` 校验完成后通过 `syncEventSuccessions` 补交接，已存在继位者时跳过，不回退玩家后续君主任命、不重发功业奖励；旧曹芳替换曹叡迁移仍只处理缺曹叡的旧名册，正常继位档保留曹叡死亡记录，因此不会被迁回。

九伐功业可通过科技目录的 `effects.siteRepair:{据点ID:倍率增量}` 与 `effects.siteDurability:{据点ID:固定点数}` 声明据点城防奖励。科技汇总按当前归属读取完成记录，`wallRepairRate` 将前者乘在恢复结果上，`cityMaxDurability` 为剧本据点加上后者；不改写城市基础字段，也不立即补充城防。「蒋琬驻汉中」的征粮改善和一次性民心沿用 `improves`、`siteSupportInstant`，触发与幂等沿用现有功业记录。

```sh
node --check src/engine.js                  # 任何 JS 改动的最低检查
node tests/test-engine.cjs                  # 引擎/存档/通用数值
node tests/test-engine-modules.cjs          # 模块边界、加载顺序与实例缓存隔离
node tests/test-relationships.cjs           # 关系数据模块与查询模块的边界、双入口与系数回归
node tests/test-scenario-184-deadsky.cjs    # 单跑专项示例
node tests/test-scenario-184-roster.cjs     # 184 名册数据五节全跑（可加 affinities／alliances／garrisons／resources／save 单节）
node tests/test-scenario-jiufa.cjs          # 九伐中原地图数据、归属、走廊范围、道路里程/正常行军耗时、子午道减速、战斗伤害、修正接口、253年武将名册与驻城及地图页交互
node tests/test-engine-map.cjs              # 地图注册表与九伐地图兼容战局：42/51 精确集合、同名元数据隔离、建局/validate 幂等、城市数组替换与严格标识/非法据点拒绝、旧档缺省 world、地图运输第一跳与剧本秒数、战斗伤害与关口免伤进入结算
```

- 拆模块注入自检：`node tools/check-engine-deps.cjs --all`（或 `--scan <起> <止>` 先看块依赖与块后 const）——校验从 `engine.js` 拆出的模块是否漏注入依赖，退出码 0=无漏配；它只读源码，是辅助检查，最终仍以回归测试为准。
- 按改动只跑相关专项；最小矩阵见 `../agents.md`。全量约 9 分钟，默认不跑；未跑要在交付里如实声明。
- 测试读源码统一走 `tests/browser-source.cjs` 的 `readBrowserSource(name)`：普通模块返回 `src/<name>` 文本，读 `engine.js` 时按 `ENGINE_DEPS` 把引擎依赖模块拼在前面；该清单须与 `index.html` 的 `<script>` 顺序一致，由 `test-engine-modules.cjs` 断言。它只读取文本，不执行或注入注册表，各专项自己的源码替换照旧有效；新增模块同时改浏览器加载顺序与这一处清单。
- 战局改动最低验收：固定种子推进后 `E.validate(state)` 通过，且 `JSON.parse(JSON.stringify(state))` 往返后仍通过；纯重构须证明固定种子终局状态哈希不变（历史基线示例见档案各性能批次，如 184/190 seed 987654321 的 SHA-1 对照）。哈希对照只在钉死建局时钟后才成立：`createWorldGame`／`createGame` 的 `rngState` 缺省取 `Date.now()>>>0`，而到达日程等抽取在建局期间就消耗随机数，建局后再赋 `s.rngState` 复现不出同一初始名册（未改动的引擎连建两次局，`war.heroes` 就不一致）。临时副本做 A/B 时在 `create` 前后把 `Date.now` 钉成常数、`tick` 期间还原；引擎内 `Date.now()` 只出现在三处建局播种（`createGame`、`createWorldGame`、`createMapGame`）。
- AI 行为诊断：`node tools/audit-ai-behavior.cjs --scenario 184|190|jingxiang --mode observer|player --seeds … --seconds N`，A/B 对照用 `tools/compare-ai-behavior.cjs`，报告落 `outputs/ai-audit/`（人工资产，不自动清理）。
- 测试脆弱点：许多测试用 `vm` 直读源码文本，个别靠字符串定位源码字面量（如 `const api={`）；改动这些字面量必须同步测试，详见 ARCHITECTURE「测试约定与脆弱点」。
- 跨 realm 回读存档要与校验同 realm：引擎的对象原型检查（如 `targetBias` 记录必须是原生 Object 记录）只认自己 realm 的原型。`test-world-map.cjs`／`test-scenario-play.cjs` 把宿主 `engine.js` 交给 VM 页面沙箱，因此沙箱必须用宿主的 `JSON` 解析存档；`test-engine-modules.cjs` 用 VM 里的引擎，因此 JSON 回读必须走 VM 的 `realmParse`。混用会在存档首次出现 `targetBias` 时报「城市权重表无效」，真实浏览器不存在这种混搭。
- DOM 逻辑测试不等于视觉验收；真实浏览器验收只能人工另行完成，未做不得写成已做。
- 每 tick 成本测量（只读，不动仓库）：把 `src/` 整目录拷到临时目录，用字符串替换在临时副本里注入 `process.hrtime` 区段计时或调用计数，再 `require` 临时副本，固定步长 `G.tick(s,.25)` 预热约 200 步后计时；探针自身开销约 0.1 ms/tick，报告要写明。脚本是临时件，不入库、不落 `outputs/`。2026-10-30 实测分布与已排除项见 §8，复测口径同上（190 选董卓、184 选何进，同一 `scenario-war.js` 的 `forScenario` 包装）。

## 6. 文档路由

| 需要 | 读 |
|---|---|
| 玩法公式、结算顺序、规则例外 | [GAME_MECHANICS.md](GAME_MECHANICS.md) |
| 城市／税收数值 | [CITY_BALANCE.md](CITY_BALANCE.md)、[MONEY_BALANCE.md](MONEY_BALANCE.md) |
| 行军与地理 | [MARCH_GEOGRAPHY.md](MARCH_GEOGRAPHY.md) |
| 兵种与编成 | [ARMY_COMPOSITION.md](ARMY_COMPOSITION.md) |
| 科技 | [TECHNOLOGY.md](TECHNOLOGY.md) |
| 技能接口／状态效果／已确认规则 | [SKILLS_API.md](SKILLS_API.md)、[STATUS_EFFECTS.md](STATUS_EFFECTS.md)、[SKILL_PENDING_DECISIONS.md](SKILL_PENDING_DECISIONS.md) |
| 登场与关系 | [HERO_APPEARANCES.md](HERO_APPEARANCES.md)、[RELATIONSHIPS.md](RELATIONSHIPS.md) |
| 玩家向说明与更新史 | `../README.md`、`../更新日志.md` |

## 7. 旧手册与批次记录（按需检索，默认不加载）

档案 `archive/DEVELOPMENT_HISTORY_20261027.md`（2066 行）保留全部历史，内容不改写。检索：`grep -n '^## ' docs/archive/DEVELOPMENT_HISTORY_20261027.md` 定位标题后按行号读该区段，不整读。

结构化专题节（精确标题）：`1. 运行与文件职责`、`2. 状态与初始数据`、`3. 核心参数及函数`、`城市征兵与容纳上限`、`驻扎与伤兵`、`4. 地图与行军分离`、`5. 交互与存储`、`6. 迁移与兼容`、`7. 武将XLSX与技能状态`、`8. 检查与人工验收`、`多副将出征`、`带兵上限与野战队伍`、`士气`、`AI治理调配`、`页面内武将列表`、`受伤结算维护`、`内政官实现`、`君主性格底层接口`、`势力外交底层接口`、`概率结盟`、`民心动态（2026-10-05）`、`状态效果（2026-10-01）`、`招募关系系数`、`跨城军令与协同进攻`、`科技开发与验收`、`金钱系统（v18）`、`兵种配置开发（v20）`、`商业研究接入`、`独立武将登场接口`、`技能减伤衰减`、`科技目录与面板解耦（2026-10-14）`、`年度成长与统一日历`、`吕蒙两技能`、`主动伤害来源与鹰视`、`指定武将下野与禁言`、`普通攻击格挡`、`公孙瓒科技底层接口（2026-10-17）`、`2026-10-19 主引擎全国配置与迁移契约`、`2026-10-22 技能上下文与结算热路径优化`。

逐批日志：档案前半为日期条目，标题格式 `## 2026-MM-DD：主题`（2026-10-25～10-27 含 AI B0/B1/B2、190 五家独立树、苍天已死各次数值调整等），按日期或关键词 grep。`agents.md` 的旧长入口在 `archive/AGENTS_HISTORY_20261027.md`。

## 8. 计划中、尚未执行

- `engine.js` 仍为最大（当前约 2950 行）。已拆：城市生产/容量 `engine-production.js`、战斗结算 `engine-combat.js`、战斗事件/伤兵/驻营/状态 `engine-battle-events.js`、动量/行军/出征校验/武将状态 `engine-actions.js`，以及地图注册 `engine-map.js`、AI 驻城决策 `engine-ai-officers.js`、玩家／AI 共用的调遣行程与校验 `engine-transfers.js`、AI 目标 `engine-ai-targeting.js`、AI 防守与战役 `engine-ai-operations.js`、AI 主动施技 `engine-ai-casting.js`、名册 `engine-roster.js`、运输 `engine-supply-transport.js`、功业 `engine-faction-events.js`、外交 `engine-diplomacy.js`、技能事件 `engine-skill-events.js`。建局的 184/190 特例、依赖战斗局部变量的即时功业、`advanceHeroArrivals`／`validateHeroArrivals` 仍在主引擎。后续优先按职责与依赖环评估拆分，具体入口见 `docs/CODEMAP.md`，不按剧本复制引擎。
- 拆分执行规则：单一实现、显式依赖、禁止 eval／new Function、禁止复制内联后备、不改玩法与随机序列；先建回退快照，再做固定种子哈希等价验证；不创建空目录或过度规划。
- AI 后续议题先按 [AI 评估入口](AI_BEHAVIOR_OPTIMIZATION_PLAN.md) 复核；已有 AI 运兵、在途粮钱兵汇总与连续失利蓄兵，不能直接沿用旧 B3/B4 计划的缺陷判断。技能实际施放与内部拒绝原因码仍无引擎内记录接口。
- 每 tick 可削减运算清单（2026-10-30 只读实测，未执行任何一项；口径见 §5，190 董卓 msPerTick≈12.0、184 何进≈5.2，百分比按各自 tick 总时计）：
  - 技能管线整体占 190 的 33%（`skillContext` 约 1024 次/tick）、184 的 35%。其中**结果为零来源**的构建 190 约 412 次/tick（8.0%）、184 约 200 次/tick（9.7%），按钩子集中在 `attributes`（约半数空跑）、`movement`（68% 空）、`regionAura`（100% 空）、`siege`、`recovery`、`aura`；`skillEffects` 已有 `capacity／repair／morale／production` 的免构建门控（`if(!ownerProvidesHook(...)&&noStatus(hook))return []` 那一处），其余钩子没有同类门控。削减方式与风险：门控只能省掉来源扫描（实测零来源调用的来源块约占 0.30 ms/tick），上下文 `skillFacts` 部分仍被状态修正条件判定需要，不能整段跳。
  - 同一 `(单位,钩子)` 在**一个 tick 内**被反复重建：实测 1024 次调用只有约 1.6 个键是当 tick 首次，其余全是重复（`sustain` 1.13 ms/tick、`production` 0.72、`attributes` 0.69）。tick 作用域缓存的收益上限就是这 33%，但兵力／士气／状态／归属在结算中会变，须带失效并逐位比对 `rngState` 消耗＋全量回归，属最高风险项。
  - 城市生产循环 190 1.80 ms/tick（15.0%）、184 0.88（17.1%）：每城每 0.25 游戏秒重算一次钱／粮／征兵。降频到每秒一次会改变累加粒度与整备窗口边界，不是等价重构，动它要先确认玩法口径。
  - 真重复只有外交那几处：`expireAlliances`+`advanceDiplomacy` 在 `tick()` 步初与 `tickStep()` 步尾各跑一次（步初那对实测 0.065 ms/tick），`triggerAntiYellowCoalition` 步首与步尾各一次，`completeResearch` 同样两次。删任一份要确认盟约到期与城破授予的时序边界。
  - `updateCivil`＋`advanceCityThresholds` 对每座城每 tick 各跑两遍（步尾整段 0.62 ms/tick、步初整段 0.27），但**不是重复**：`updateCivil` 的 peace 窗口按围攻状态翻转、`reduceRecovery` 即时扣整备，两遍分别对应战前与战后状态，不得当冗余删。
  - 每单位每 tick 的技能维持循环合计约 8.6%：空转 `advanceCombatSkills` 0.48、`syncSkillStatuses` 0.43、`enforceProtections` 0.12、`advanceRecovery` 0.03；这些循环各自 `[...s.cities,...s.armies]` 新建一次数组，合并成一次遍历是小而稳的省法。
  - 线性扫 258 名武将的调用点（2026-11-03 实测后改判：收益低于 1.5% 门槛，不动）：现值 `engine.js` 51 处 `s.heroes.find(`、19 处 `s.heroes.some(`、11 处 `s.heroes.filter(`，引擎各模块合计 105 处。190 董卓每 tick 107.7 次扫描、27,799 次元素访问，`engine.js` 的 `:906`／`:916` 两处就占 56%；微基准单价 6.6 ns/访问（258 元素满扫 1.69 µs、`Map.get` 0.002 µs）→ 合计约 0.18 ms/tick。把 47 处纯 id 查找换成既有 `heroById` 的 Map 缓存后，按 §5 钉时钟口径 190 董卓／184 何进各 600 步的终局 SHA-1 与 `rngState` 逐位不变，实测收益 190 −0.139 ms/tick（1.2%）、184 持平。`heroById` 缓存本身干净：47 处替换加身份对照跑 200 步零不一致，`s.heroes` 只整体替换（`engine-roster.js`）或在克隆体内 push（`scenario-war.js` 的 `migrateExpandedHeroes`），没有就地改内容。其余模块的 22 处不在 `heroById` 作用域，要动得先走注入，属模块边界改动。
  - 已排除（实测≤1.5%，不值得动）：`deathFrames` 快照 0.17、`aiRound` 摊销 0.41（每 9 秒一次约 15 ms）、`aiOfficerRound` 0.21、`storeBurns` 0.012、`tickHeroesByOwner` 重建 0.015、步初 retreat/exile `readyAt` 全量扫描 0.007、`updateFortify` 0.004、`advanceSupplyTransports` 0.006、`rewardBattleDeaths` 0.001。`allied` 虽高达约 13.6k 次/tick，但 `allianceIndex` 每 tick 只重建约 4 次，WeakMap 缓存已生效，不是瓶颈。
  - 真实浏览器里的 DOM／canvas 渲染成本仍未测，上面全部是纯引擎数值。

## 9. 文档维护规则

本手册只写当前契约，不记批次状态：加载顺序、模块边界、测试入口等一律以 `index.html` 与源码现值为准，与磁盘冲突时就地修正而不是追加「本轮未做」的说明。逐批改动记进 `../更新日志.md`（玩家向）或直接并入对应专题文档的当前段落；历史只存在于 `docs/archive/`，档案不再改写。

九伐基础收入调整按开局写入。调整涉及的据点在读档时接受完整的旧版或新版征兵、产粮、税收三元组，拒绝混搭。校验不改写存档收入。
