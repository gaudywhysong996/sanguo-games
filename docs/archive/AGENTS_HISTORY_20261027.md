# 开发 agent 交接入口

## 2026-10-27 最新（苍天已死新增普攻+10%，征兵55%、产粮50%、税收20%）

玩家要求给“苍天已死”多一个效果：势力出兵普攻伤害+10%，征粮+10个百分点、征兵+10个百分点、税收+5个百分点，时间不变。只改`src/technologies.js`的`yt_deadSky.windowEffects`：`{duration:220,effects:{recruit:.45,grain:.4,money:.15}}`→`{duration:220,effects:{recruit:.55,grain:.5,money:.2,attack:.1}}`，`description`/`details`文案同步（55%／50%／20%／普攻+10%，到期五项同时消失）。**引擎零改动**：`attack`走既有`windowEffects`→`technologyBonus`通道，普通攻击在`engine.js:870`乘`1+technologyBonus(s,owner,'attack')`，与并吞关东、羌胡归义、白马破阵、破军斩将同路径；窗口长度、事件式采集、0粮0钱0秒、对何进×2、其他有主势力×0.5均不变。不新增存档字段、不改v22与存储键；数值不落盘，旧档已完成功业在剩余窗口内直接按新值结算。断言同步：`test-scenario-184-deadsky.cjs`的目录`deepEqual`、×1.55/×1.5/×1.2，并在原用例内加`technologyBonus(...,'attack')===.1`与219秒生效、220秒归零（未新增用例）。实测`test-scenario-184-deadsky.cjs`7项、`test-technology-catalogue.cjs`、`test-faction-events-184.cjs`21项、`test-scenario-play.cjs`、`test-scenario-184.cjs`退出码0；未跑全量，未做真实浏览器验收。并发提醒：本轮期间`docs/DEVELOPMENT.md`、`更新日志.md`、本文件曾被另一会话按更早快照回写，已重新补齐税收0.72与本次条目，接手前先`grep`复核磁盘现值。

## 2026-10-26 最新（苍天已死三项各+5、窗口220秒、其他势力进攻意愿×0.5）

玩家要求“征兵、产粮、税收再各加5%，持续时间多20s，改成对其他势力的进攻意向修正成×0.5”。改两处：`src/technologies.js` 的 `yt_deadSky.windowEffects` → `{duration:220,effects:{recruit:.45,grain:.4,money:.15}}`（`description`/`details` 文案同步“220游戏秒”“45%／40%／15%”“降至五成”）；`src/engine.js` 的 `aiOffenseChance` 窗口乘区字面量 `?2:.7`→`?2:.5` 并同步上方注释。窗口长度与到期不需要第二处改动：`eventWindow` 与正式攻势的何进方向候选救援都按目录 `windowEffects.duration`＋`research[owner].eventAt[id]` 判定，220秒在两处自动生效。
其余规则不变：何进×2（封顶1）、无主据点与 `target` 为空不修正、反黄巾联盟×1.5可叠乘、`factionAttackWeight` 的永久1.2权重、集结兵力门槛、前线守军预留、行军与战斗数值；三项产出继续走 `technologyBonus`→`recruitmentRate`/`grainProduction`/`moneyProduction` 乘区，同类加成加法累计，不新增随机数消耗点。
存档兼容：效果数值与窗口长度都不落盘（只记科技ID与开窗时刻），已建184旧档在剩余窗口内直接按新值与新长度结算，无需迁移；不新增字段、不改v22与三个存储键，190各独立树与荆襄不含该功业。
断言同步：`tests/test-scenario-184-deadsky.cjs` 目录 `deepEqual`、×1.45／×1.4／×1.15、边界219在窗口／220到期、`aiOffenseChance(其他)=base*0.5`、两条用例标题。注意“四方响应”类用例剔除已完成科技时必须同时删除对应 `eventAt` 键，否则 `validateResearch` 按“功业时间记录无效”拒绝。
并发提醒：本轮改动曾被另一会话按更早快照回滚过一次，最终值是按累计需求（45/40/15、220、×0.5）重新落盘；接手前先 `grep` 复核磁盘现值，不要假定上一条已生效。实测 `test-scenario-184-deadsky.cjs` 7项、`test-faction-events-184.cjs` 21项、`test-technology-catalogue.cjs`、`test-research.cjs` 21项、`test-scenario-resources.cjs`、`test-scenario-184.cjs`、`test-scenario-war.cjs`、`test-scenario-play.cjs` 退出码0，三个改动JS `node --check` 通过；未跑全量，未做真实浏览器验收，未做新数值对旁观局张角存续时长的固定种子对照。

## 2026-10-26 最新（苍天已死征兵+40%、产粮+35%）

玩家要求“给张角的‘苍天已死’的征兵速度加五个百分点，征粮速度加五个百分点”。只改 `src/technologies.js` 的 `yt_deadSky.windowEffects.effects`：`{recruit:.35,grain:.3,money:.1}`→`{recruit:.4,grain:.35,money:.1}`，`description` 文案同步（35%→40%、30%→35%，税收10%不变）。窗口 `duration:200`、`acquisition:'event'`、`trigger.type:'scenarioStart'`、0粮0钱0秒、无前置均不变。
引擎零改动：三项加成继续走既有 `windowEffects`→`technologyBonus` 乘区（`recruitmentRate`/`grainProduction`/`moneyProduction`），`eventWindow` 与 `aiOffenseChance` 的何进×2／其他有主势力×0.7、无主据点不修正、永久1.2目标权重全部不变；同类加成仍是加法累计，不新增随机数消耗点。
存档兼容：科技效果数值不落盘，`research.completed` 只记ID、`eventAt` 记开窗时刻，所以已建184旧档在剩余窗口内直接按新值结算，不需要迁移；不新增字段、不改 v22 与三个存储键，190 各独立树与荆襄不含该功业。
断言同步：`tests/test-scenario-184-deadsky.cjs` 的目录 `deepEqual` 与用例标题、`recruitmentRate×1.4`、`grainProduction×1.35`（税收×1.1与200秒到期检查保持）。另修 `test-faction-events-184.cjs`“四方响应”用例的一处过期夹具：它 `completed.filter(...)` 剔除了 `yt_heaven`/`yt_deadSky` 却留着对应 `eventAt` 键，现行 `validateResearch`（`engine.js:312`，要求 `eventAt` 每项都在 `completed` 内）在末尾 `E.validate` 抛“功业时间记录无效”；现剔除时一并 `delete eventAt[id]`，不放宽任何校验，该失败与数值无关（引擎只按科技ID判定）。文案同步 README、GAME_MECHANICS、TECHNOLOGY（表＋新段）、`src/app.js` 玩法说明、更新日志与本文件。实测 `test-scenario-184-deadsky.cjs` 7项、`test-faction-events-184.cjs` 21项退出码0、`node --check` 通过；未跑全量，未做真实浏览器验收，未做新数值对旁观局张角存续时长的固定种子对照。

## 2026-10-26 最新（黄巾剧本张角六城开局粮草各+300）

玩家要求“调一下基础城市数值，黄巾剧本的张角势力的初始城市，初始粮草+300（不能溢出）”。只改 `src/scenario-184.js` 的 `initialResources`：南皮2600→2900、平原2000→2300、濮阳2400→2700、小沛1800→2100、许昌2600→2900、汝南2200→2500（黄巾13600→15400，全剧本60000→61800）；兵力、金钱、其余七家与虎牢／函谷／潼关一律不变。`resourceNotes.张角`的“多200粮草”按累计更正为“多500粮草”。
不溢出的依据：城市征兵粮草口径为 `recruitmentCeiling=min(prodLimit, c.grain/CONFIG.grainPerSoldier)` 且 `grainPerSoldier=2`，逐城粮仓上限按规模为小城5000／中城6000／大城7000，六城新值最大2900仍远低于上限，`test-scenario-resources.cjs` 的逐城 `grain<=storage[size]` 断言即覆盖“不溢出”，无需额外钳制；`grain<2×troops` 仍成立，因此开局征兵速率依旧为0，本轮只是加大出兵与研究的粮草余量，不改机制。
不新增存档字段、不改 v22 与三个存储键，已有黄巾旧档沿用存档库存不回溯补粮，190 与荆襄初始资源不变。断言同步：`test-scenario-resources.cjs` 张角合计15400、`test-scenario-184.cjs` 预览合计字符串、`test-scenario-war.cjs` 南皮2900。文档同步 `docs/CITY_BALANCE.md` 逐城表＋新增说明段、`docs/DEVELOPMENT.md`、`更新日志.md`、本文件。未跑全量，未做真实浏览器验收。

## 2026-10-26 最新（184旁观局张角对何进不进攻：苍天已死候选截断修复）

用户报告张角不派兵、何进与张角不交战；旁观固定种子中“完全不派兵”未复现，但 seed 777 前400秒张角对何进零出兵。根因是正式攻势先按评分取最高30%候选，开局第9秒何进陈留／邺虽有足够安全兵力、评分约0.83／0.61，却被最高5.47分的中立城排除，因此之后的`aiOffenseChance`何进×2从未起效。现仅在`yt_deadSky`200秒窗口内、有可行何进目标时，把最佳何进方向纳入候选，并使何进方向合计抽选权重至少等于其他方向；兵力门槛、原评分、概率门、永久1.2势力权重、窗口到期后的通常规则不变。不增必填存档字段、不改v22与存储键。新增旁观 seed777 第9秒张角对陈留集结、第60秒陈留守军和城防均受损的真实 tick 回归（无功业对照先取中立宛城），`test-scenario-184-deadsky`7项、`test-ai-officer-priority`11项、`test-scenario-war`、`test-army-strategy`40项通过。seed777／12345／987654321旁观各200秒张角均出兵，分别有3／1／4支新部队指向何进；尚无用户原局存档，若“完全不派兵”持续需按具体时间与存档继续查。

这是下一个开发 agent 的第一入口。开始修改前先完整阅读本文件和 [DEVELOPMENT.md](docs/DEVELOPMENT.md)。涉及玩法时查 [GAME_MECHANICS.md](docs/GAME_MECHANICS.md)，涉及城市数值与存档兼容时查 [CITY_BALANCE.md](docs/CITY_BALANCE.md)，玩家操作见 [README.md](README.md)。项目随目录复制即可继续开发，不依赖原聊天记录或本机绝对路径。

## 2026-10-26 最新（AI行为优化B2：调遣按类别排队＋按角色与ETA预订）

接续 B1，只做计划里的 B2（A02＋A04）。`engine.js`把候选生成与选择拆开：新增常量`AI_OFFICER_TIER`（1紧急补将、2承压驻城技能、3安静前线补将、4治理空缺、5接替与前后换防、6常规驻城技能、7富余释放）与`aiOfficerRanked`（`tier→score→hero→to`稳定定序）；`aiStationPlan`/`aiGovernancePlan`改为`aiStationCandidates`/`aiGovernanceCandidates`（同名薄封装仍返回首项），新增只读导出`aiOfficerCandidates`合并两表，`aiManageOfficers`只执行首项。**旧的`station.score>=12`抢占门已删除**，12分与1050分不再同场竞价；承压技能补强仍高于安静前线，常规技能安置退到治理空缺与换防之后。

`aiOfficerDeadlines(s,owner,cache)`给每座己方据点的最早威胁抵达时刻（被围记0，否则取60秒内`aiArrivalTime`最小值），`aiOfficerThreats`是其键集。在途预订按角色与时间判定：`inboundLeaders`只数`aiCanLeadSortie`合格者（内政官不抵主将需求），`eta<=deadline`视为已覆盖，≥2名在途主即止，赶不上时只允许行程严格更短的近处补位。行程统一用`transferEta`＝`routeDistance/heroTransferSpeed`（客栈等`transferTime`科技同时改抵达时间与评分路程惩罚）。换防仍是一项任务：主候选带`swap:{hero,from,to,eta}`，先起回任段再起赴前线段，任一段不合法则整组放弃。

冷却与频率按用户要求保持不变：每7秒一项、抵达后90秒内存冷却、可调回原城一次、读档归零；不新增存档字段、v22与三个存储键不变、规划只读不消耗`rngState`。没有合法紧急人选时自然落到下一类别（类别为空不提前返回），因此不会整轮空转；"选中后派不出去再重试"不需要——候选按`localHeroes`与合法友方道路筛过，条件与`startHeroTransfer`前置一致。新增`tests/test-ai-officer-priority.cjs`11项（全部走真实`tick`，多数附`E.validate`，含"无合法紧急人选仍执行下一类别"）；`test-ai-governance.cjs`两项换防`deepEqual(plan.swap)`改为逐字段（新增`from`/`eta`），27项通过。指标：184三seed合计前线无统兵官城池·秒2885→2388、后方5223→4305、调走最后统兵官9→4、震荡69→64，但出兵总量517→616、占领83→69（失守50→41，净差持平）——单批3seed无法与随机轨迹分离，未证明战略收益提升；关口无统兵官秒10252→11152是类别6退后的直接后果，留待B4（A12）。性能：B1/B2两份引擎副本交错3轮300tick中位20.50/21.00ms/tick，`aiOfficerCandidates`单轮约1.12ms，低于分别调用的0.63＋0.89ms之和。回退点`outputs/ai-audit/B2-20261026/engine.before-b2.js`（`4199a069…`）与`engine.after-b2.js`（`520fda38…`）；**该"改前"副本含同日的苍天已死改动，B1的`engine.after-b1.js`不是B2的直接父版本**。已同步GAME_MECHANICS（类别顺序、ETA预订、技能竞价新规则）、README与`app.js`玩法说明、DEVELOPMENT、更新日志与本文件；未跑全量，未做真实浏览器验收。

## 2026-10-26 最新（AI行为优化B1：资格事实统一＋来源保留按调出后）

接续 B0，只做计划里的 B1（A03＋A05），第一步只统一查询口径，不放宽"纯内政型不出征"，不把75全局改成50。`engine.js`新增只读`aiCanLeadSortie(h,governor,roleOf)`（内政型否；非治理者合格；治理者须未受伤且`military>=aiGovernorSortieMilitary`75）与按据点缓存的`aiOfficerFacts(s,c,cache,roleOf)`返回`{governor,leadable,commanders,leads}`——`leadable`是真实可领兵者、与出征挑主将同源，`commanders`是其军事潜力≥50的子串（缺将／富余计数用），原`aiCommanderCounter`由`facts.commanders`取代；`aiRoleLookup(cache)`使一次规划内每将角色只算一次。驻城防守价值仍走独立的`stationedProfile`，不与主将人数混用。

来源保留统一为**调出之后**的状态：新增`aiSourceKeepsLeader(facts,hero,guarded)`＝`!guarded||!facts.leads(hero)||facts.leadable.length>=2`，关口／前线／承压来源只在"派出的确实能领兵、且走后本城再无能领兵者"时拦；纯内政官或治理者本人离城不触发，缺将城因此仍可重组人事。治理空缺、前后换防、富余释放、前线补将四个出队点共用该函数，删除各分支原先的调出前阈值；`aiCommanderSupportMilitary`65不变。**交接文字统一写成"危险来源至少留一名真实可用主将"**，此前"至少保留两名能领兵驻将"的说法与实现不符，现已按实现更正（若将来真要留两人，须单列平衡变更）。

新增`tests/test-ai-officer-facts.cjs`8项（军事49/50/65/74/75×政治49/50、兼任治理者、受伤、其他主将、技能禁任职、远程治理关联，断言"治理规划认为有人"＝"出征真能选到领队"）；`test-ai-governance.cjs`27项、`test-army-strategy.cjs`40项、`test-station-ai.cjs`8项、`test-ai-stationed.cjs`8项、`test-engine.cjs`117项等通过。指标（184三seed合计，B0→B1）：出征533(213无将)→517(213)、调遣184→223、调走最后统兵官3→9、震荡41→69、后方无统兵官城池·秒4296→5223——严格口径把过去被"名义有人"掩盖的真实缺口暴露出来，属口径纠正而非新缺陷，回收由B2完成；190两seed与荆襄两seed基本不变（荆襄完全相同）。`validate`与存读档往返失败0次。回退点`outputs/ai-audit/B1-20261026/engine.before-b1.js`（`4307a61f…`，即B0记录的哈希）与`engine.after-b1.js`（`0b4d0f4d…`）。已同步GAME_MECHANICS的"AI治理与文武分工"消歧、DEVELOPMENT与本文件；未跑全量，未做真实浏览器验收。

## 2026-10-26 最新（184张角开局功业：苍天已死）

玩家要求给黄巾剧本张角加一条开局自动完成的功业：200游戏秒内征兵+35%、募粮+30%、税收+10%，同期对何进的进攻欲望×2、对其他势力的出兵意愿×0.7，到期全部消失。`technologies.js`在`factionTrees.yellowTurbans`新增`yt_deadSky`（`acquisition:'event'`、`trigger.type:'scenarioStart'`、0粮0钱0秒、`windowEffects:{duration:200,effects:{recruit:.35,grain:.3,money:.1}}`），张角树9→10项、`forFaction(yellowTurbans)`44→45项，190各树不含。`engine.js`新增只读`eventWindow(s,owner,id)`（按目录的`windowEffects.duration`＋`research[owner].eventAt[id]`判窗口，避免窗口长度散落代码），`createWorldGame`在建局阶段对全部势力`eventTechActive`＋`awardEventTech`，窗口自`s.time===0`起算；旧档不追溯补发。三项产出复用既有`recruitmentRate`／`grainProduction`／`moneyProduction`乘区，未新增读取点。

进攻意愿改在真正的概率门`aiOffenseChance(s,owner,target)`：目标有归属且窗口内时按`s.factionTechnologyProfiles[target.owner]==='hanCourt'`取×2或×0.7，无主据点与`null`目标不修正，仍与反黄巾联盟×1.5相乘后`Math.min(1,…)`封顶。**不要改到`factionAttackWeight`／`offenseTargetBias`**——那是已归一化的候选相对权重，统一×0.7等于无效改动，并会破坏`test-scenario-war.cjs`对1.2倾向的断言。不新增必填存档字段（`eventAt`是既有可选映射）、不改v22与三个存储键、不新增随机数消耗点；`validateResearch`与`pruneCoalitionResearch`的既有逻辑自动覆盖，无需改校验。

注意同类科技加成是**加法累计**：`test-faction-events-184.cjs`的“四方响应”用例原先按`base×1.06`断言，开窗后变成`.41/.35`＝1.044，已改为在该用例中同时剔除`yt_deadSky`后仍按1.06断言（规则未放宽）。本轮修改了`src/engine.js`，因此 B0 条目里记录的`engine.after-a01.js`哈希`4307a61f…`已不再等于当前源码，`outputs/ai-audit/B0-20261026/`的基线仍可用作 A01 前后对照，但复跑差分时会显示这处非AI改动带来的差异（张角开局200秒内产出与出兵概率）。

## 2026-10-26 最新（AI行为优化B0：诊断工具、固定种子基线与A01集结禁盟）

按 `docs/AI_BEHAVIOR_OPTIMIZATION_PLAN.md` 只做第一轮 B0，不改其他 AI 策略、数值、v22 与存储键。源码确认的 A01 缺陷：`aiAllianceEvaluation` 把外交对象势力 ID 与军令目标城市 ID 直接比较，而 `armyPressuring` 又排除仍在集结点等待的 `armyGathering`，导致全部攻势兵力只集结不出行时"占优进攻方禁盟"失效。现 `engine.js:1131` 新增只读 `armyOrderedAgainst(s,from,to)`（按 `city(s,a.operation.target)?.owner` 判当前归属，仍排除撤离／驻扎／溢出返程），`engine.js:1368` 的 `pressing` 叠加它；`erodeWarAffinity` 与玩家出使／接受接口不变，GAME_MECHANICS 第418行既有描述本轮起才真正成立，文档不改。`tests/test-ai-alliance.cjs` 19→22 项（纯集结禁盟、四类反例、一次正常 tick 外交节拍用例），前两条在 `engine.before-a01.js` 副本上确认失败。

新增两份只读工具：`tools/audit-ai-behavior.cjs`（固定种子推进＋逐 tick 公共接口差分，输出 JSON 与 `.md` 摘要；覆盖出征主将有无及原因码、调遣任务分桶与调走后无统兵官、城池·秒九宫格、联合进攻开／占／取消／达需求、运输、研究、结盟、城市易手、每60秒存档往返校验、tick 耗时；不写战局字段、不消耗存档随机数）与 `tools/compare-ai-behavior.cjs`（同场景种子模式的两份报告差异，剔除 realSeconds 与 tickCost 噪声）。基线、源码哈希、复现命令与回退点保存在 `outputs/ai-audit/B0-20261026/`（`engine.before-a01.js` 350df145…、`engine.after-a01.js` 4307a61f… 即当前 `src/engine.js`）。实测：184 observer 900 秒 seed 777／12345／987654321 无将出征 65／68／80（原因几乎全为 `no_eligible_leader`），190 observer 600 秒 113／116，荆襄 observer 600 秒 21；缺将秒数最大项是 `pass.rear.noCommander`（184 3112／3239、190 4158／4284）与 `city.rear.*`；战役"达需求"仅 11／11／13／15 对 47／44／54／56 开单。全部报告 `validationErrors=0`，三种子玩家模式 sanity `playerInitiated=0`。运行 `test-ai-alliance`22、`test-ai-governance`27、`test-army-strategy`40、`test-engine`117、`test-station-ai`8、`test-ai-stationed`8、`test-alliance`15、`test-faction-diplomacy`22、`test-scenario-main-engine`、`test-scenario-184`、`test-scenario-190`、`test-observer-mode` 通过；未跑全量，未做真实浏览器验收，技能施放与 AI 内部拒绝原因码仍未覆盖（需引擎内开发观察接口）。B1（资格口径）与 B2（调遣优先级／ETA）待验收后分批实施。

## 2026-10-26 最新（税收基准下调0.1与节奏改0.72）

玩家先把小/中/大城规模税收各减0.1，再把基础税收倍率从0.67改为0.72，并要求同步所有文档、不跑测试。`src/world-map.js`的`moneyBase`改为0.70/1.10/1.70（关口仍0），`src/engine.js`的`CONFIG.moneyProductionPace`改为0.72；逐城`moneyRate`仍按规模基准×富裕系数自动派生，保存的原始速率不改写。叠加后小城实际税收约−6%、中城约−1.5%、大城约+1.5%（如成都2.55×0.72≈1.84钱/秒、洛阳2.46×0.72≈1.77、江陵2.29×0.72≈1.65）。同步更新MONEY_BALANCE（规模表、46城逐城值与分钟/月、0.72说明）、CITY_BALANCE、GAME_MECHANICS、TECHNOLOGY、SKILL_FRAMEWORK_DESIGN、README、app.js玩法说明、DEVELOPMENT与本文件；`test-money`、`test-commerce`、`test-engine`中硬编码的`.67`同步为`.72`。不新增存档字段、不改v22与存储键。按玩家要求未运行测试，未做真实浏览器验收。

## 2026-10-26 最新（190孙坚独立科技树：六研究三功业，五家专属树就此全部独立）

玩家要求按“一剧本一独立树”替换最后一个190势力孙坚，本轮完成后190董卓／马腾／公孙瓒／刘焉／孙坚五家全部改用物理独立树，已无势力沿用184树。`technologies.js`新增`factionTrees190.sunjian`共9条：五项184研究复制到190表（ID不变，旧190档进行中研究继续有效），`sj_zhuanzhan`改称转战湘洛，新增`sj_qingjun`轻军疾进（720粮／360钱／120秒，前置驿道，沿道路行军时间−8%，与驿道相加）；功业改为荆南平定（长沙／桂阳／武陵同时归属，1200秒征兵+10%、税收+10%）、破军斩将（≤敌军80%开战兵力野战取胜，触发队士气+20，600秒普攻+4%）、传国玉玺（首次攻占洛阳，800钱优先入洛阳，民心自然恢复永久+5%，1200秒新研究−15%）。184的破贼先登／百战之师／江淮破贼不在190出现，190三项也不进184。`factionTreeInfo190.sunjian`标记190剧本，184树保持8条不变。引擎侧五处：`awardFactionControlTechs`加荆南平定（受`eventTechActive`限制）、`awardFactionCaptureTech`加传国玉玺（190门控＋洛阳）、`awardFactionBattleVictories`加破军斩将（`own≤enemy*0.8`）、`fieldBattles`的`eventWatch`守卫拆成`youzhouWatch`与`sunjianWatch`两段（190附加快照，184百战之师仍按累计三胜后停止记录）、`validate`在部队校验前清除190档残留的`army.sjRaidBonus`（`pruneCoalitionResearch`运行在部队校验之后，覆盖不到该字段）。旧190档沿用`pruneCoalitionResearch`剔除184孙坚功业与`sjGloryAt`/`sjVeteranWins`/`sjVeteranAt`/`sjTwoAt`/`sjRaids`；不新增必填字段、v22与存储键不变。新增`tests/test-scenario-190-sunjian-tech.cjs`；`test-scenario-190-gongsun-tech.cjs`、`test-scenario-190-faction-tech.cjs`、`test-scenario-190-mateng-tech.cjs`、`test-scenario-190-liuyan-tech.cjs`、`test-scenario-190.cjs`、`test-scenario-play.cjs`、`test-faction-tech-runtime.cjs`、`test-technology-catalogue.cjs`、`test-engine.cjs`117项、`test-faction-events-184.cjs`21项、`test-scenario-main-engine.cjs`、`test-scenario-184.cjs`、`test-scenario-war.cjs`、`test-battle-ui.cjs`15项、`test-army-strategy.cjs`40项、`test-observer-mode.cjs`通过；190旁观seed 987654321 600秒逐60秒`validate`与JSON往返通过（孙坚由长沙出兵柴桑，观察期内未自然触发三项功业）。已同步TECHNOLOGY、GAME_MECHANICS、README、更新日志与DEVELOPMENT。未跑全量，未做真实浏览器验收。

## 2026-10-26 最新（AI前线补将：承压可调后方最后治理者）

玩家要求继续修复“有武将却无将出兵、好将滞留后方做内政”，本轮做上一轮分析的第二个修复。`engine.js`的`aiGovernancePlan`在治理空缺之前新增“前线补将”：普通城市无人能领兵（无`kind!=='civilian'`的驻将、也无同为非内政型的在途人选）且目标在前线或承压时，从其他未被围据点调一名军事潜力≥50、无远程治理关联的将领过去；来源自身为关口／前线／承压时须保留两名能领兵的驻将。承压前线可调走来源的最后一名治理者，原城内政职位暂缺；安静前线只在派出者不是治理者、或来源仍有其他可治理驻将时调人。评分承压1050／普通700加目标价值与军事潜力，扣路程；关口作为目的地仍走富余释放；君主与其他将领一视同仁，调遣与换防都正常参与，君主任命与性格不随驻地改变。不新增存档字段、不改v22与存储键。`test-ai-governance.cjs`27项（新增4项）、`test-army-strategy.cjs`40项、`test-engine.cjs`117项、`test-station-ai.cjs`8项、`test-ai-stationed.cjs`8项、`test-scenario-main-engine.cjs`通过。固定种子987654321旁观：有主将／无主将出征184 122／64、190 115／94；调遣分别67次（35次补无主将前线、12次紧急）与51次（20次补无主将前线、4次紧急）。剩余无主将前线来自后方只有纯内政官、唯一将领已在其他无主将前线或关口、无合法友方道路，以及安静前线主动等待替补。已同步GAME_MECHANICS、README、app.js玩法说明、DEVELOPMENT与更新日志。未跑全量，未做真实浏览器验收。

## 2026-10-26 最新（190刘焉独立科技树：六研究三功业）

玩家要求按“一剧本一独立树”继续逐个替换190势力，本轮为刘焉。`technologies.js`新增`factionTrees190.liuyan`共9条：四项184研究复制到190表（ID不变，旧190档进行中研究继续有效），`ly_jizhou`改称州牧总揽、`ly_hebei`改称天府积谷并把产粮+10%换成粮仓与金库容量各+20%（前置扩为井田／仓廪／府库）；新增`ly_yantie`益州盐铁（720粮／360钱／120秒，前置市肆，税收+10%）、`ly_dongzhou`东州募兵（900粮／450钱／150秒，前置州牧总揽＋练兵台，征兵+15%）；功业改为益州全境（≥7座普通城市，1200秒征兵+10%、产粮+10%）、汉中归附（首次攻占汉中，800钱优先入成都，1200秒新研究−15%、民心恢复+10%）、据险守境（成都／梓潼／剑阁／白水关击溃≥300人攻城队，立即修复15%、600秒损耗−10%／和平修复+10%）。`factionTreeInfo190.liuyan`标记190剧本；184树保持7条不变。引擎侧：`awardFactionControlTechs`加益州全境控城判定（受`eventTechActive`限制）；`awardFactionCaptureTech`加汉中归附（190门控，复用`moneyGrantPriority`）；攻城快照`capitalSiegeStart`守卫加入刘焉四据点，攻城结算加据险守境，`validate`白名单同步。`app.js`研究面板前置名改为优先取当前剧本目录，修复190预览把“保境自守”前置显示成184“冀州刺史”。旧190档沿用`pruneCoalitionResearch`剔除184刘焉功业与`liuyanCities`/`liuyanReignAt`/`lyHoldAt`，已完成`ly_hebei`的旧档按新容量效果计算、不补发库存；不新增必填字段、v22与存储键不变。新增`tests/test-scenario-190-liuyan-tech.cjs`；`test-scenario-190-gongsun-tech.cjs`、`test-scenario-190-faction-tech.cjs`、`test-scenario-190-mateng-tech.cjs`、`test-scenario-190.cjs`、`test-scenario-play.cjs`、`test-faction-tech-runtime.cjs`、`test-technology-catalogue.cjs`、`test-engine.cjs`117项、`test-faction-events-184.cjs`、`test-scenario-main-engine.cjs`、`test-battle-ui.cjs`15项、`test-scenario-184.cjs`、`test-scenario-war.cjs`通过（`test-ai-governance.cjs`仍有2项与本轮无关的旧夹具失败）；190旁观seed 987654321 600秒逐60秒`validate`与JSON往返通过，刘焉自然达到8城并触发益州全境与汉中归附。已同步TECHNOLOGY、GAME_MECHANICS、README、更新日志与DEVELOPMENT。剩余待复制为190独立树的势力只有孙坚（已于同日完成，见上一条）。未跑全量，未做真实浏览器验收。

## 2026-10-26 最新（190公孙瓒独立科技树：六研究四功业）

玩家要求按“一剧本一独立树”继续逐个替换190势力，本轮为公孙瓒。`technologies.js`新增`factionTrees190.youzhou`共10条：五项184研究复制到190表（ID不变，旧190档进行中研究继续有效），新增`gs_strikers`幽州突骑（900粮／700钱／150秒，前置白马义从＋练兵台，白马义从行军+50%→+60%、首击冲撞+20%→+25%，本势力出兵军费−5%）；功业改为幽州合众（北平／蓟／晋阳，1200秒征兵+10%、民心恢复+10%）、白马破阵（白马义从≥150且开战兵力≤敌军85%野战获胜，触发队士气+15、600秒普攻+3%）、燕北守成（北平／蓟击溃≥300人攻城队，立即修复15%、1200秒损耗−10%／和平修复+10%）、河北一统（南皮／邺／平原，800钱优先入邺、产粮永久+5%、1200秒征兵+10%）。`factionTreeInfo190.youzhou`标记190剧本；184树保持8条不变。引擎侧：`awardEventTech`的`moneyGrant`支持可选`moneyGrantPriority`；`awardFactionControlTechs`新增幽州合众与河北一统两处控城判定（均受`eventTechActive`限制）；`fieldBattles`的`eventWatch`守卫扩展youzhou并附可选`whiteHorse`快照，`awardFactionBattleVictories`新增白马破阵；燕北守成复用`capitalSiegeStart`围城快照，`validate`白名单同步。旧190档沿用`pruneCoalitionResearch`剔除184公孙瓒功业与计时字段，不新增必填字段、v22与存储键不变。新增`tests/test-scenario-190-gongsun-tech.cjs`；`test-scenario-190-faction-tech.cjs`、`test-scenario-190-mateng-tech.cjs`、`test-scenario-190.cjs`、`test-scenario-play.cjs`、`test-faction-tech-runtime.cjs`、`test-technology-catalogue.cjs`、`test-engine.cjs`117项、`test-faction-events-184.cjs`、`test-scenario-main-engine.cjs`、`test-battle-ui.cjs`15项、`test-scenario-184.cjs`、`test-scenario-war.cjs`通过；190旁观seed 987654321 600秒逐60秒`validate`与JSON往返通过，自然触发幽州合众与燕北守成。已同步TECHNOLOGY、GAME_MECHANICS、README、更新日志与DEVELOPMENT。剩余待复制为190独立树的势力为刘焉、孙坚（均已完成，见前两条）。未跑全量，未做真实浏览器验收。

## 2026-10-26 最新（AI出征主将资格统一为军事潜力）

玩家反馈“明明有武将却不用”。固定种子旁观探针确认184 900秒73/187、190 600秒118/224支出征无主将，其中37/55支出征城唯一统兵官是正被留在城里的内政官。根因是`aiExpeditionPlan`与`optimizeAiOfficers`对治理者的带兵豁免写成`heroEffectiveStats(h).command>=75`（单看统率），与`aiOfficerRole(h).military`（max(统率,武力×0.9,智力×0.95)）口径不一致，统率69/军事潜力79的黄权一类文武治理者因此不出征。现两处过滤统一为`(h!==governor||!(h.injuryRemaining>0)&&aiOfficerRole(h).military>=75)`，内政型仍由`kind!=='civilian'`排除；`injuryRemaining`判断用于维持既有“受伤治理者留守”（受伤只扣统率0.9、武力0.8，高智力治理者军事潜力仍可能≥75）。不新增存档字段、不改v22与存储键。`test-ai-governance.cjs`22→23项（新增军事潜力口径回归，原受伤治理者用例仍通过）、`test-army-strategy.cjs`40项、`test-engine.cjs`117项、`test-scenario-main-engine.cjs`通过。改后固定种子无主将出征计数未复测（探针已删）；其余问题（前线补将优先级、无将攻势、双统兵官上限、关口驻军、君主调动）仍待定。未跑全量，未做真实浏览器验收。已同步GAME_MECHANICS与DEVELOPMENT。

## 2026-10-26 最新（灭国武将流亡：半年内固定地点现身）

玩家要求“灭国后此国家所有武将在半年内随机时间出现在被灭掉的那个城市里，时间随机，地点一定”。`engine.js`新增`CONFIG.defeatExileWindow=600`与三个可选字段：`state.factionFall[faction]={cityId,at}`（占城时由`recordFactionFall`更新最后失守据点，势力真正灭亡时写入`at`）、`hero.exileFrom`（失去最后据点但本势力仍有在外部队时只记旧主）、`hero.exile={readyAt,city}`（流亡排期）。`settleFactionDefeats`在势力首次无城无兵时由`scheduleFactionExiles`把全部`owner`/`exileFrom`为该势力的武将清空主人、驻城、部队、调遣与败退，按`fall.at+floor(combatRandom()×601)`排期，城市固定为`fall.cityId`；`advanceExiles`在`tickStep`到期写回`arrival.status='available'`（世界剧本按日历、荆襄按208/1回推），可直接招募；城市之后易手不改地点。`tick`切分点计入`exile.readyAt`，`validate`链新增`validateExiles`。无`factionFall`的旧档不追溯补排；不新增必填字段、v22与存储键不变。新增`test-faction-exile.cjs`7项，`test-engine.cjs`117项、`test-army-strategy.cjs`40项、`test-ai-alliance.cjs`19项、`test-skill-yingshi.cjs`14项、`test-scenario-main-engine.cjs`、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-observer-mode.cjs`、`test-alliance.cjs`15项、`test-city-capacity.cjs`17项通过；`test-ai-governance.cjs`20/22，失败2项是既有`s.time<90`断言与长安—汉中96.97秒行程不符的过期断言，与本轮无关。已同步GAME_MECHANICS、README、app.js玩法说明、DEVELOPMENT与更新日志。未跑全量，未做真实浏览器验收。

## 2026-10-26 最新（AI调遣第二步：抵达后90秒冷却）

玩家要求给调遣加90秒冷却，但不禁止调回刚离开的城。实现：`engine.js`新增`CONFIG.aiOfficerCooldown=90`与内存态`WeakMap<战局,Map<武将,{until,from,returned}>>`，`markOfficerDispatch`在`aiManageOfficers`实际下达后记录（换防两段各记一次），`aiSettleCooldowns`在每次规划开始时把已驻城的在途记录结算为“抵达时间+90”（最初按出发计时，但长安—汉中实测行程已超90秒，长途一落地即可再动，故改为抵达后计时），`aiDispatchAllowed`在冷却中只放行目的地等于`from`的调回，且每个冷却期只能返回一次（`returned`）以防两城拉锯。驻城技能、治理空缺/替补、换防两名武将、富余释放四个出队点全部接入，冷却中的武将跳过候选但规划继续找其他人。冷却不写存档、读档归零，与7秒调遣节拍一致；不改v22与存储键。`test-ai-governance.cjs`20→22项（可调回原城、其他目的地被阻并在到期后恢复），`test-station-ai`8项、`test-engine`117项、`test-army-strategy`40项及其余AI/剧本/界面专项通过。固定种子987654321旁观：184 900秒震荡21→9、调遣55→44、前线无统兵官城池·秒786→580；190 600秒震荡8→6、调遣53→54、无统兵官秒3228→3342（基本持平），190敌人在途秒数上升待复测。第三步（规划优先级重排）与三个策略问题（君主是否可调、关口增援策略、50～74资格线）仍待定；冷却是否入档已按本轮实现为不入档。未跑全量，未做真实浏览器验收。

## 2026-10-26 最新（AI调遣第一步：统兵官口径与来源保护）

玩家反馈AI调遣仍会抽走前线唯一能带兵的武将、把将领堆进已有两名统兵官的城市，且大量55～74的中层武将滞留后方、关口收不到人。上一轮分析把修复拆成三步，本轮只做第一步。核心是把“缺将/富余”从总驻将数改为**统兵官人数**（军事潜力≥50，出征/调遣/败退不计），并让承压判定包含仍在途的敌军纵队。`engine.js`新增`CONFIG.aiCommanderMilitary=50`、`aiCommanderSupportMilitary=65`、`aiOfficerThreatWindow=60`与只读`aiRoleLookup`/`aiOfficerThreats`/`aiCommanderCounter`（按本次规划缓存）。驻城技能（`aiStationPlan`）不得抽走关口/前线/承压据点的最后一名统兵官，也不向非承压且已有两名统兵官的目标叠加；治理空缺分支在前线/承压来源只剩一名统兵官时跳过；前后换防改为属性比较（后方治理者军事潜力≥50即可，不再要求civilian/versatile标签，军事差≥15，前线治理分最多−20、后方最多−15，君主仍不参与）；富余释放军事门槛75→50，目标按缺将程度分层（普通城市0名统兵官40＞1名12；关口仅0名且驻军≥100时接收18），已有≥2名统兵官的目标不再调入，目标仅1名时要求来源≥3名且派出者≥65，关口/前线/承压来源保留两名，其余保留一人；释放仍是优先级最低的一步。不新增存档字段、不改v22与存储键。`test-ai-governance.cjs`15→20项、`test-station-ai.cjs`7→8项，其余引擎/AI/剧本/界面专项通过。固定种子旁观对照：调走前线最后一名统兵官184 7→1、190 11→4；敌人已在途仍调走守将8→7、14→7；调入已堆两名统兵官的目标7→8、18→3；前线无统兵官的城池·秒1827→786、6594→3228；300秒内反向调回184 15→21、190 29→8，184上升来自同一批武将在缺将城市间连续补位，属第二步“每将冷却/迟滞”范围。第一步当轮未做第二步与第三步，也未处理上一轮提出的四个策略问题（君主是否可调、关口增援策略、50～74资格线、冷却是否入档）。第二步已于同日随后完成（见上一条），冷却不入档；第三步与其余三个策略问题仍待定。未跑全量，未做真实浏览器验收。

## 2026-10-25 最新（富余驻将释放：关口与城市）

玩家反馈有富余驻将的关口（如武关积压19将）从不放人。原先`aiGovernancePlan`最后一步只把“后方非前线城”的多余军事人才调往“已有治理人员的前线城”，前线关口与前线城市都因`frontline(source)`被排除。现改为通用释放：来源为任意已方据点（关口与城市同样适用），要求驻将≥2（保留至少一人）、未被围（`besiegers`为空）；放出对象跳过内政官、带`skillGovernance`远程治理关联者与军事潜力<75者；目标须为普通城市（非关口）、无在途人选，且缺将（无军事潜力≥75统帅）或位于前线，缺将程度越高优先（空城40＞仅文职25），再按军事潜力与路程择优。前线来源不放出自己最后一名统帅（关口与后方城只需保留一人）。不新增存档字段、不改v22与存储键。`test-ai-governance.cjs`新增三项回归共15项（含被围不放、关口释放留一人、城市同样释放），`test-engine.cjs`117项、`test-army-strategy.cjs`40项、`test-station-ai.cjs`7项、`test-ai-stationed.cjs`8项、`test-ai-opportunity-strike.cjs`8项、`test-ai-target-scoring.cjs`5项、`test-ai-alliance.cjs`19项、`test-supply-transport.cjs`8项、`test-scenario-main-engine.cjs`、`test-scenario-184/190/play.cjs`、`test-observer-mode.cjs`通过；未跑全量，未做真实浏览器验收。

## 2026-10-25 最新（过期测试修正）

按当前实现修正9个测试文件，只改测试，未动引擎、数值、存档与存储键。原有6项陈旧断言：`test-commerce`河运−10%出兵粮草后报价58→56；`test-ruler-personality`“民心0仍可防守增援”改用均势夹具（魏600兵对蜀1500，避免占优满编按设计忽略民心下限）；`test-scenario-190-faction-tech`京师却敌前把洛阳民心置0，防止守军半路出击打断围城；`test-skill-changqu/chiyuan/jiewei`按“城下解围野战先清场、下一tick才入城”重排断言并同步临时状态，未放宽任何规则。另因并行提交的7秒调遣在首个tick即执行，补修3处：`test-ai-alliance`用`transfer.route[0]`证明武将已先回城结算（之后可能被同一tick调走）；`test-engine`三处与`test-governor`在夹具中移除第二个魏将（或把汉中、宛改属蜀），让关口到达、关口内政与长安任命保持可观察。9个文件单跑退出码均为0（`test-engine`117项、`test-governor`8项、`test-ai-alliance`19项、`test-ruler-personality`17项、`test-skill-changqu`12项、`test-skill-jiewei`8项、`test-skill-chiyuan`5项、`test-commerce`10项、`test-scenario-190-faction-tech`通过）；其间已启动的后台全量209/209通过。未做真实浏览器验收。

## 2026-10-25 最新（武将卡技能快照补齐四将）

玩家反馈陈宫在《武将编辑表.xlsx》有两个技能、游戏武将卡只有一个。核对结论是**已实装、卡片旧**：`skills.js`绑定`chengong:['chengong.jijiaozhishi','chengong.shece']`（犄角之势＋设策），展示快照`src/hero-library-data.js`只有设策。以工作簿G～J列逐将比对快照，只有4将不一致：周泰缺奋身卫主、陈宫缺犄角之势、高顺旧名陷阵且缺整甲厉兵、马腾缺镇抚西陲；四人运行时技能都在目录中。旧快照只同步过新增武将，这四行停留在更早文本（10-21的备份工作簿已含两条）。本轮只更新`sourceDate`与这四将的技能名/描述，不改技能、引擎、存档与存储键。`test-hero-library.cjs`3项通过；`test-skill-catalogue.cjs`未重跑。未跑全量，未做真实浏览器验收。

同轮按去空白与标点比对工作簿H/J列与快照`description`，另补10条滞后文本：张飞万人敌阈值50%→60%、燕人咆哮“充值冷却”→“重置冷却”，张辽辽来辽来25→15秒、太史慈神射30→15秒、阎行折矛奋击30→18秒、文丑追骑劲射35→20秒、李儒鸩谋35→18秒、郭汜逞凶35→18秒、张宝地公将军35→18秒、陈珪离间合兵35→18秒（均与`skills.js`的`cooldown`一致）；邓芝和合二国工作簿有“成功成功”笔误，快照保留正确文本。按用户要求本轮未跑测试，仅`node --check`。

## 2026-10-25 最新（AI调遣独立7秒节拍与前后换防）

玩家反馈AI宁可无将出兵，大量将领滞留不动。原先调遣与AI出兵共用`CONFIG.aiInterval`（9秒）且单势力每轮只发一次。现新增`CONFIG.aiOfficerInterval=7`与`aiOfficerRound`：调遣使用独立时钟（`WeakMap<战局,Map<势力,下次可调遣时间>>`，不写存档），每7游戏秒对每个AI势力至多执行一次`aiManageOfficers`；`aiManageOfficers`已从9秒AI块移出，避免同一tick内重复调遣。其他AI（外交、技能、招募、防守、研究、运输、拦截、进攻）仍为9秒。无存档字段、v22与存储键不变；读档后首次tick各势力会立即进行一次调遣检查。

同批新增`aiGovernancePlan`前后换防：前线城由纯内政官（`aiOfficerRole`为civilian）治理、后方非前线城由文武兼备将领（versatile）治理时，两人互换职位，避免“后方唯一内政官不能调走”把高统将困在后方。要求军事潜力差≥15、回任者治理分不低于将领15分、前线治理分下降≤20分、将领治理分>0、两城均未被围且两段友方道路合法，君主不参与；换防评分600+，低于空缺1000、高于内政接替与余将调前线。`aiManageOfficers`先启动回任者再启动将领，任意一段不可行则整组放弃（`canStartTransfer`预检）。`test-ai-governance.cjs`新增两项回归共12项，`test-engine.cjs`114项、`test-army-strategy.cjs`40项、`test-ai-stationed.cjs`8项、`test-station-ai.cjs`7项、`test-ai-opportunity-strike.cjs`8项通过；184/190旁观seed 777 600秒逐50秒`validate`与JSON往返通过（该时段未触发换防，换防由构造局回归覆盖）。未跑全量，未做真实浏览器验收。

## 2026-10-25 最新（多路围攻）

新增通用多路围攻规则：同一据点被来自不同道路的敌军同时攻城时，只把每支≥150人的攻城队计为一路（同一`from`道路多支只算一路，不足150既不增路也不使他人加成失效），来路数X＞1时每多一路，所有攻城队对该城伤害+5%、攻城阶段民心下降速率+10%。`engine.js`新增`CONFIG.multiRoadSiegeMinimum/Damage/Support`、只读导出`multiRoadSiegeRoads(s,c)`；`publicSupportBaseRate`攻城分支乘`1+10%×(X−1)`后仍走`EFFECTS.modify`；tick攻城段用`sieges`快照路数，`combatHit`后、`settleHits`前只放大以该城为目标的伤害并受现兵截断。不新增存档字段、不改v22与存储键、不新增随机数消耗。`scenario-play.js`城市详情在受攻且X＞1时列出来路数与加成；同步GAME_MECHANICS、README、DEVELOPMENT与本文件。新增`test-multi-road-siege.cjs`6项；`test-engine.cjs`117项、`test-army-strategy.cjs`40项、`test-scenario-main-engine.cjs`、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-scenario-play.cjs`、`test-battle-ui.cjs`15项、`test-ai-target-scoring.cjs`5项通过。未跑全量，未做真实浏览器验收。

## 2026-10-25 最新（AI运输扩编与前线备货）

玩家反馈旁观时后方城市不往前方运粮钱。根因三点：`aiSupplyTransportLimit`固定`min(3, ceil(据点数/3))`，31城也只有3队在途；每轮只发1队；前线粮草目标仅1600，而城市不被动耗粮（只在研究、出征与技能付费时扣），缺口常不足400而不发车。现上限改`min(8, max(3, ceil(据点数/3)))`；前线粮草目标改`max(2400, min(驻军,800)×2＋2400)`（约两次满编出兵、不超粮仓上限）、金钱目标改金库60%，非前线仍800粮加君主粮备与45%金钱；AI日常发车与到货不再写进军情（仍在部队面板与地图显示），保留玩家自己的战报和全势力通用的“运输队道路失守”提示。单队1600粮/1000钱、触发缺口400粮/200钱、来源保留线、路线与借道、存档v22与存储键不变；征兵上限与驻军上限（`征兵上限×1.5`）均未改，运输不参与入城容量。184旁观seed 777 1800秒运输队32→121支、累计粮草9372→116561；190 seed 777 900秒29→172支、13484→166305。已跑`test-supply-transport.cjs`8项、`test-engine.cjs`117项、`test-army-strategy.cjs`40项、`test-scenario-main-engine.cjs`、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-ai-governance.cjs`10项、`test-observer-mode.cjs`、`test-scenario-play.cjs`、`test-battle-ui.cjs`15项通过；未跑全量，未做真实浏览器验收。

## 2026-10-25 最新（联合进攻名额与占优满编）

玩家反馈大国只开2条战线、且被远处战事占满，派出的每队又只有300～350人。现`aiOperationLimit`按控制据点伸缩：不足8个1场、8～15个2场、16～23个3场、24个及以上4场（新增`CONFIG.aiParallelOperationCities=8`，`aiMaximumOperations`2→4表示上限）。新增共享只读`factionStrength`（据点`100+驻军×士气系数`＋在外可战部队折算，`aiAllianceEvaluation`改用它、口径不变）与`factionDominant`；`aiExpedition`在派兵前比较双方实力，行动方≥目标`CONFIG.aiOverwhelmingRatio`(1.5)倍时该次选中的配队整队满编（仍受400带兵上限），否则保留原`0.85～1.0`动员比例与`thresholdShare`补齐。占优时供兵城跳过民心下限（`rulerAllowsOffense`新增可选`ignoreSupport`，用于`aiExpedition`/`aiOpportunityStrike`/`aiHarassment`；耐久与留粮仍检查），民心0的新占城因此可正常出兵。筹兵目标仍是`max(400,预计需求×1.15)`，满编可略超目标。不新增存档字段、不改v22与存储键、未新增随机数消耗点。`test-army-strategy.cjs`40项（8据点攻势数断言改为2，新增名额序列与“占优满编／均势偏少”，以及安民60君主下民心0供兵城占优放行、均势拦截）、`test-engine.cjs`117项（改列队数断言）通过；AI相关专项与184/190/主引擎/界面专项通过。构造局测出民心0新占城改前900秒不落北平，改后140～142秒攻占。未跑全量，未做真实浏览器验收。

## 2026-10-25 最新（胜势AI拒绝停战）

玩家反馈何进已近统一，却长期围不下孙坚最后的建安。复现（184全国、何进31城、孙坚仅建安、刘焉在交趾，900秒）显示何进—孙坚盟约在观察期内续约3次、建安仅239帧处于被攻状态且从未失守。根因是上一轮`hot`只在双方同时进军时禁盟，何进单方压着建安时仍可与被围方缔约，`treatyEnded`随即把攻城部队转为撤离。现`aiAllianceEvaluation`的`hot`改为“行动方仍在进攻（含以该城为目标的集结军令），且对方也在进军行动方、或行动方总实力≥对方`CONFIG.aiDominantAllianceRatio`(1.2)倍”，占优进攻方不再与被压制敌人缔约或接受其提议；实力不占优的进攻方仍可求和。只改AI评估，玩家出使与AI接受玩家邀请的入口不变；不新增存档字段、不改v22与存储键。修改后同种子在600～700秒攻占建安；184旁观seed 777 1800秒、seed 12345 1200秒与190 seed 777 900秒仍正常缔约，终局各剩5/5/10个势力且未出现联盟终局。`test-ai-alliance.cjs`改为19项（1项改写、1项新增）。已跑`test-ai-alliance.cjs`19项、`test-faction-diplomacy.cjs`22项、`test-diplomacy-actions.cjs`14项、`test-alliance.cjs`15项、`test-scenario-alliances.cjs`、`test-han-coalition.cjs`2项、`test-engine.cjs`117项、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-scenario-play.cjs`、`test-scenario-main-engine.cjs`、`test-ai-governance.cjs`10项、`test-army-strategy.cjs`38项、`test-observer-mode.cjs`、`test-battle-ui.cjs`15项通过；未跑全量，未做真实浏览器验收。

## 2026-10-25 最新（AI出兵拦截）

在城下解围野战之外新增“半路迎击”：`engine.js`的`aiInterceptColumns`在有敌军纵队逼近、且守军扣掉其他方向守备后仍能派出威胁1.25倍兵力（≥150）时，从该城沿同一道路直接出城迎战，接战走普通野战，道路清空或被围即返城并入原驻军。关键在于`aiDefensePlan`新增只读`staticReserve`（不含本次来袭纵队的邻接潜力守备），派兵预算改用`驻军−staticReserve−150`，否则同一支敌军既占守备又被要求出战，旁观局几乎不触发；`aiRoadInterception`新增可选敌对过滤，机会出击原行为不变。新增可选存档字段`army.sallyHome`（v22不变，缺失即普通部队），`validate`校验其必须是在途、无军令/支援/撤离/返程/驻扎的部队，`release`与转返程清除。`test-army-strategy.cjs`增至38项（4项新回归）；184旁观1/6次、190旁观2次/1800秒，均打成野战；未跑全量，未做真实浏览器验收。

## 2026-10-25 最新（持续交战好感衰减与AI战时禁盟）

旁观长局中两个大国持续互相出兵却反复结盟、最终直接联盟胜利。根因是`recordFactionAttack`对已在`behavior.wars`中的势力对直接返回，整场战争只扣一次−5，且只扣被攻击方对进攻方；`aiAllianceEvaluation`对数百人进攻的`offensive`折算不足2%，`relief`反而奖励被来袭，双方各投入进攻时意愿仍约0.43～0.53。现`engine.js`新增只读`armyPressuring`，在既有30秒外交时钟上由`erodeWarAffinity`对仍在互相进军的战争对双方各扣2好感（下限0），双方都无在途进攻即停止；`aiAllianceEvaluation`在双方同时进军时返回`chance=0`、`reason='war'`，AI既不提议也不接受，单方进攻仍保留被攻击方的停战倾向。复用`nextBetrayalAt`，不新增存档字段、不改v22与存储键。新增`test-ai-alliance.cjs`两条回归（现18项）。已跑`test-ai-alliance.cjs`18项、`test-diplomacy-actions.cjs`14项、`test-faction-diplomacy.cjs`22项、`test-alliance.cjs`15项、`test-scenario-alliances.cjs`、`test-han-coalition.cjs`2项、`test-engine.cjs`117项、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-scenario-main-engine.cjs`、`test-army-strategy.cjs`38项、`test-ai-governance.cjs`10项通过；未跑全量，未做真实浏览器验收。

## 2026-10-25 最新（190马腾独立科技树）

190反董卓联盟的马腾改用物理独立树`factionTrees190.xiliang`，与184树互不引用：五项研究复制原ID（凉州牧马、西凉铁骑、长驱驰援、抚羌安边、休兵养锐，旧190档进行中研究继续有效），新增河陇屯田（720粮/320钱/120秒，前置抚羌安边＋屯田，本势力城市基础产粮+10%），功业换为关陇归心（武威/天水/安定同属，1200秒征兵+10%、民心恢复+10%）、羌胡归义（≤敌军80%兵力且骑兵合计≥200野战获胜，士气+20、600秒普攻+4%）、铁骑入关（≥150西凉铁骑取长安或潼关，1200秒行军+8%、征兵+10%）；184的威震关陇/羌胡来附/凉州出关在190不再出现，190三项也不进184。`engine.js`在`awardFactionControlTechs`、`awardFactionCaptureTech`、`awardFactionBattleVictories`各加一条190门控分支，限时效果走既有`windowEffects`＋`eventAt`，旧190档读取时剔除184马腾功业记录与`mtGloryAt`/`mtQiangAt`/`mtGateAt`，进行中的复制研究保留。存档仍v22、存储键不变。其余三个190 profile暂回退184树（公孙瓒、刘焉、孙坚）。新增`test-scenario-190-mateng-tech.cjs`；`test-scenario-190-faction-tech.cjs`、`test-scenario-190.cjs`、`test-scenario-play.cjs`、`test-faction-tech-runtime.cjs`、`test-technology-catalogue.cjs`、`test-engine.cjs`117项、`test-faction-events-184.cjs`21项、`test-scenario-main-engine.cjs`、`test-scenario-war.cjs`、`test-battle-ui.cjs`15项通过，未跑全量，未做真实浏览器验收。

## 2026-10-25 更新（城下解围野战）

被围城市的援军抵达后不再直接入城：城内为友方且城下仍有敌对围城军时，`fieldBattles`在道路碰撞分组之后追加“城下战场”，援军与围城军按既有野战规则交战（有效目标、集火折算、士气、伤害技能、伤兵），围城军本轮跳过攻城结算，援军跳过入城；战斗结束后存活的援军入城，围城军仍存则恢复攻城。只用既有的`fieldTarget`/`fieldJoinedAt`/`effectBattle`临时字段，不新增存档字段、不改v22与存储键；带`fieldTarget`的城下部队按既有口径不计为`besiegers`（该口径由`test-engine`“攻城产出减半”用例固定）。实测184旁观600秒城下交战77对、190 61对，逐60秒`validate`与存读档通过，190同种子入城溢出0次。新增`test-army-strategy.cjs`回归（34项通过）。

## 2026-10-25 最新（190董卓独立科技树）

190反董卓联盟的董卓改用物理独立树`factionTrees190.liangzhou`，与184树互不引用：五项研究复制原ID（凉州豪帅、飞熊军、骁骑冲阵、厚赏养士、郿坞积储，旧190档进行中研究继续有效），新增西京营缮（640粮/280钱/120秒，耐久损耗−10%、和平修复+15%），功业换为京师却敌、关东破盟、并吞关东；184的入主京师/收编禁军/西军入援在190不再出现，190三项也不进184。`technologies.js`新增`factionTrees190`、`factionTreeInfo190`，`treeFor/treeInfoFor/forFaction`按`scenarioId`选树，其余四个190 profile暂回退184树待后续逐家替换；`engine.js`新增`scenarioIdOf`、`eventTechActive`、`grantFactionMoney`、`pruneCoalitionResearch`，184功业授予分支全部加场景门，190围城在洛阳/虎牢/函谷记录`capitalSiegeStart`并支持京师却敌立即修复，旧190档读取时只剔除当前树不存在的184功业记录与旧计时/名单字段。存档仍v22、存储键不变。新增`test-scenario-190-faction-tech.cjs`；`test-scenario-190.cjs`、`test-scenario-play.cjs`、`test-faction-tech-runtime.cjs`、`test-technology-catalogue.cjs`、`test-engine.cjs`117项通过，未跑全量，未做真实浏览器验收。

## 2026-10-25 最新（势力专属科技费用下调）

八家势力专属树中，除兵种相关的16项外，其余22项研究科技的粮草与金钱各降20%、耗时与效果不变。主要值：聚众成军/汉室正统/汉庭征调/凉州豪帅/严明军纪/招集劲卒480粮240钱，乡里互助/太仓供军/塞上军屯/保境自守720粮（钱240～320），厚赏养士640/360、抚羌安边640/280、郿坞积储800/400、屯戍轮休800/400、驰援边塞520/280、宗室名望520/240、身先士卒720/480、先登陷阵800/640、转战江淮800/480、部曲同心720/360，其余组合见 `docs/TECHNOLOGY.md`。兵种科技（黄巾众、三十六方、羽林军、禁军精练、飞熊军、骁骑冲阵、凉州牧马、西凉铁骑、长驱驰援、休兵养锐、并州锐士、步骑协同、军械统筹、边郡牧养、白马义从、游骑袭扰）与全部效果、前置、功业不变。存档v22、字段与存储键不变；旧档进行中研究保留原到期时间。本轮只改数值，按用户要求未运行任何测试，仅同步了会因此失败的断言。

## 2026-10-25（粮草科技上调与184开局粮草+200）

只调整通用科技树的粮草效果，按“非终极+1个百分点、叶节点终极+2个百分点”：井田7、梯田8、引水渠8、水车10、屯田10、均田13、代田法10、仓廪26、社仓17、河运出兵粮草10。通用树满研产粮由57%升至66%，粮仓容量由40%升至43%。八家势力专属树（太仓供军、郿坞积储、休兵养锐、塞上军屯、河北积谷、州境无事等）不改，保持原值。184全部19处所属据点开局粮草各+200（黄巾13600、何进30800、全剧本60000），190与荆襄不变；存档v22与存储键不变。本轮只改数值，按用户要求未运行任何测试，仅同步了会因此失败的断言。

## 目录结构（2026-10-22 整理）

- `src/`：全部源码与样式（浏览器与 Node 共用）。
- `tests/`：全部 `test-*.cjs` 回归与 `testing-fixtures.cjs` 公共测试夹具。
- `tools/`：Node 工具脚本（报告生成、关系导出、平衡实验、审计）。
- `data/`：`skill-specifications.json` 机器源与《三国志14+武将资料表.xlsx》人工参考快照。
- `docs/`：除玩家向文档外的全部 Markdown 设计文档。
- 根目录只保留 `index.html`、`README.md`、`agents.md`、`更新日志.md`、`outputs/`，以及性能分析脚本 `perf-analyze.cjs`、`perf-audit.cjs`、`perf-profile.cjs` 与 `perf-profiles/`。
- 移动前整目录备份：上级目录 `小游戏-backup-20261022.tar.gz`。

## 当前基线

- 交接日期：2026-10-24。
- 原生 JavaScript，无服务器、构建流程或 npm 依赖；浏览器直接打开 `index.html`。
- 存档版本 v22，兼容 v1～v21；浏览器存储键仍为 `sanguo-demo-v1`。
- 可玩内容包括荆襄 10 城＋武关、3 势力、11 将，独立存档的黄巾184全国战局（46 城＋10 关、8 势力），以及独立存档的190反董卓全国战局（46 城＋10 关、17 势力，32 城＋9 关有主）。全国地图浏览页仍是预览；三个战局共用主引擎的技能、科技、兵种组成与野战细则。
- 全局人物 237 人。技能规格 326 条：完整 326、部分 0、未启用 0；运行目录为 237 人、326 个逻辑技能。君主性格目录 37 人。
- 2026-10-22 全量 201 个 `test-*.cjs` 通过、0 失败；`report-skill-progress.cjs` 为 326/326。自动逻辑与 DOM 检查不等于真实浏览器验收。
- 2026-10-23 现有 205 个 `test-*.cjs`；招募令每 70 游戏秒补充 1 枚，AI 招募尝试每 60 游戏秒一次。本轮只跑专项，未跑全量。
- 2026-10-23 技能结算热路径（`collect`/`skillContext`）已优化：固定名册与种子下战局状态哈希不变。`perf-audit.cjs` 长局 `validate` 曾报“交战目标记录无效”，根因是无主据点的技能目标以 `null` 归属记录，已修复并补回归。
- 2026-10-24 八家势力各新增一条功业，科技面板单列“功业事件”分类；现有 206 个 `test-*.cjs`，本轮只跑专项，未跑全量。
- 2026-10-24 修复回转军令未清`transitTrail`导致长局存档校验报“借道轨迹无效”；新增`test-allied-passage.cjs`回归与左上角功业提示DOM断言。
- 2026-10-24 修复紧急增援只按“deadline 内抵达”的在途部队记容量导致重复派兵、入城溢出遣散（190旁观1800秒44次/约8157兵）；`aiDefendFronts`现按全部在途友军记容量；现有 206 个 `test-*.cjs`，本轮只跑专项，未跑全量。
- 2026-10-24 第二批十项功业实装（张角3、何进2、董卓/马腾/公孙瓒/刘焉/孙坚各1），势力树规模变为张角9、何进10、董卓8、马腾8、丁原7、公孙瓒8、刘焉7、孙坚8；`test-faction-events-184.cjs` 20项、`test-technology-catalogue.cjs` 12项；未跑全量，未做真实浏览器验收。
- 2026-10-24 旁观模式侧边栏“科技”页改为各势力AI研究总览（已研习数、当前研究与倒计时、进度条、已完成清单），不含研究操作；引擎、存档与版本不变。
- 2026-10-24 通用科技由27项增至35项（内政7、农业9、军事9、商业10），新增学宫、社仓、代田法、军法、军医所、辎重营、驿道、河运；全树26150粮、12850钱、串行4200游戏秒；存档与存储键不变，本轮只跑专项，未跑全量。同日审计确认伤兵恢复为同类科技加法累计，并修复军法误减断粮士气，`test-research.cjs`增至21项。
- 2026-10-24 “功业事件”分类改为横竖混排：每三项首项宽幅横排，其余竖排，自适应双列网格；科技树结构、引擎、存档与存储键不变。
- 2026-10-24 战局结算与AI规划去重：城池容量每tick按签名复用、`collect`减少中间对象、AI队强度/到达时间/防御计划去重；固定种子400 tick的184/190完整状态哈希与优化前一致，190 25.54→19.85、184 14.54→10.54毫秒/tick。
- 2026-10-24 全量复核206个`test-*.cjs`：唯一失败`test-diplomacy-actions.cjs`是联盟索引在无`alliances`字段的最小外交状态上崩溃（真实源码回归，已修）；同时容量/产出快照复用、`travel()`两级索引、军令索引上线，400 tick完整状态哈希仍为184 `67fa8bfd…`、190 `89148efc…`，全量206/206通过。

## 2026-10-24 更新（联盟索引回归修复与结算复用）

全量复核的唯一失败为`allianceIndex`假定`state.alliances`为数组，最小外交状态（仅`factions/cities/heroes`）调用`allied()`抛`list is not iterable`；这是2026-10-23联盟索引化的回归，现回退为`state.alliances??EMPTY_ALLIANCES`（冻结空表），正式战局始终带数组，行为不变。同轮再收敛五处重复计算：`cityCapacityEffects`让一城一tick的容量规则只收集一次（耐久、征兵上限、征兵基数、粮仓、金库共用）；`prodSkill`让钱与粮共用同一`production`快照（征兵仍在粮入库后单独取快照，避免`grainFull`口径变化）；无`capacity`技能来源的势力跳过驻城名单扫描；`world-map.js`的`travel()`改两级`Map`、不再拼道路键；`armyOrderBonuses`改用`armyOrderHeroes`索引。不改玩法、AI决策、随机序列、存档字段、版本与存储键。专项与全量均通过（206/206，264秒），本机wall-clock A/B波动大，交错中位数显示190约−5%、184约−5%～10%。

## 2026-10-24 更新（结算与AI规划去重）

`engine.js`：`baseArmyCombatStats`改为一次`attributes`结算供三处读取；`aiSquadPower`/`aiArrivalTime`在AI段内按输入缓存（段首建立、段末与提前返回清空）；`aiDefensePlan`把目标势力筛选提出循环并按势力缓存钱与军费倍率；新增每tick`cityCapacityEntry`，按归属、君主、内政官、驻城名单与已完成科技数复用城池容量四值。`effects.js`：`collect`改为先展开规则效果再条件写入`value`/`rankCityBonus`（`Object.freeze`与属性顺序不变），去重集合模块级复用。容量规则无冷却且无状态修正，签发条件覆盖归属变更、调动、任命与科技完成，因此缓存结果与逐次结算一致。不改玩法、AI决策、随机序列、存档字段、版本与存储键；固定种子400 tick的184/190状态SHA-1与优化前一致，190旁观25.54→19.85、184旁观14.54→10.54毫秒/tick（AI轮次105.63→66.97、46.01→37.86）。专项20个测试文件通过，未跑全量，未做真实浏览器帧率验收。

## 2026-10-24 更新（军法士气缺陷修复）

审计八项通用科技确认：军法减损原先写在 `moraleLossRate` 内，连带降低了“断粮”状态扣士气；现拆出 `combatMoraleLossRate`，只在交战自然流失处生效，断粮等独立状态不变。伤兵恢复比例按同类科技加法累计：军医所与张角乡里互助、丁原屯戍轮休、孙坚部曲同心同时完成时为12%，未改为取最高值。`test-research.cjs` 新增2项断言（共21项），相关引擎、状态、商业、容量、剧本与界面专项通过。不改存档字段、版本、存储键、数值与随机序列。

## 2026-10-24 更新（通用科技扩充八项）

`src/technologies.js` 通用树由27项增至35项：内政学宫（前置官署、赈济，1200粮/500钱/180秒，新立项研究耗时−6%）；农业社仓（梯田，800/350/120，粮仓容量+15%）、代田法（屯田，1000/500/150，产粮+8%）；军事军法（校尉营，800/400/120，交战自然士气流失−10%）、军医所（校尉营，800/350/120，伤兵恢复提至6%、伤兵转化+5个百分点）、辎重营（牙将府，1000/450/150，出征军费−10%）；商业驿道（客栈，650/300/120，沿道路行军时间−6%）、河运（漕运，1200/500/180，出兵粮草−8%）。军医所以`woundedRecoveryRatio`存绝对值0.06、`extraEffects.woundedRatio`存0.05。

`engine.js` 只新增三条读取：`researchQuote`对未立项项目乘`(1-researchTime)`；`armyTravelTime`在既有倍率后乘`(1-marchSpeed)`；`applyCasualties`转化率加`technologyBonus(...,'woundedRatio')`。其余效果复用`marchMoney`、`sortieGrainReduction`、`combatMoraleLossReduction`、`woundedRecoveryRatio`既有乘区。`app.js`补效果名称与“个百分点”显示。存档仍v22，无新持久化字段；旧档已完成列表为合法子集，进行中研究保留原到期时间。

全树合计26150粮、12850钱、4200游戏秒；全完成后产粮+57%、粮仓容量+40%、行军时间−6%、出征军费−10%、出兵粮草−8%、研究耗时−6%、交战士气流失−10%，伤兵恢复6%、转化+5个百分点。验证：`test-research.cjs`21项（含缺陷修复回归）、`test-technology-catalogue.cjs`20项、`test-commerce.cjs`10项、`test-engine.cjs`117项、`test-army-strategy.cjs`33项、`test-scenario-main-engine.cjs`、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-scenario-war.cjs`、`test-scenario-play.cjs`、`test-battle-ui.cjs`15项通过。未跑全量，未做真实浏览器验收。

## 2026-10-24 更新（旁观科技总览）

旁观模式侧边栏“科技”页由占位说明改为各势力 AI 研究总览：每方一张卡片，显示势力色、已研习数/可研习总数、当前研究与剩余秒数、进度条，展开可看已完成科技名与自动功业。计数只含该势力可研习且已接入的科技（排除 `acquisition:'event'` 功业与 `implementation:'preview'` 的待接入项），功业单独标注；面板不出现研究按钮。`refreshResearchProgress` 的旁观分支用 `observerResearchKey()`（各势力已完成列表＋当前项目）判断是否需要整块重绘，否则只更新倒计时文本。不改引擎、存档字段、版本与存储键。

## 2026-10-24 更新（第二批十项功业）

八套势力树再增十条`acquisition:'event'`：张角`yt_fourSides`四方响应（12城征兵+6%）、`yt_siegeCrowd`围城动众（3队/2队≥150，当次城墙损耗+10%）、`yt_recapture`黄旗不倒（旧城民心+10、整备−10秒）；何进`han_capitalDefense`京畿保卫（≥300黄巾攻城队被击溃，修复15%城防、600秒和平修城+10%）、`han_jointSiege`诸军会师（两家非黄巾同城攻城得手，互好感+5、600秒新军+3士气）；董卓`dz_relief`西军入援（友城解围，增援队+10士气、600秒增援+8%）；马腾`mt_gate`凉州出关（≥100骑兵取长安/潼关，士气+10、600秒骑兵配属−8%）；公孙瓒`gs_south`边骑南下（≥150白马取黄巾城，600秒白马新军+5士气）；刘焉`ly_hold`州郡固守（击退黄巾且民心≥60/城防≥50%，+8民心、600秒恢复+10%）；孙坚`sj_twoCities`江淮破贼（连取两座不同黄巾城，600秒新军普攻+4%，失城清零）。

`engine.js`新增`yellowFourSidesActive`、`syncYellowFormerCities`、`recordYellowRecapture`、`recordHanJointSiege`、`awardDongZhuoRelief`、`recordSunjianCityLoss`等入口，并在围城集合、占城、战斗、修复、民心与行军结算处接入；`capitalSiegeStart`按本次围攻开始兵力判定京畿保卫，`city.siegeCrowd`/`siegeAttackers`为当次围城临时标记，`sjRaidBonus`随部队保留。存档仍v22，新字段可选；`validate`拒绝非法时间戳、旧城/连续占城名单（含关口、重复、错势力）、围攻标记、`capitalSiegeStart`与`sjRaidBonus`。`tests/test-faction-events-184.cjs`新增10条行为与1条校验回归（20项通过），`test-technology-catalogue.cjs`新增目录断言并同步树规模（12项通过）；`test-engine.cjs`117项、`test-scenario-184.cjs`、`test-faction-tech-runtime.cjs`、`test-scenario-main-engine.cjs`、`test-battle-ui.cjs`15项、`test-scenario-play.cjs`、`test-scenario-190.cjs`、`test-ai-governance.cjs`10项、`test-army-strategy.cjs`33项、`test-skill-sunjian.cjs`8项、`test-youzhou-runtime.cjs`12项、`test-liuyan-runtime.cjs`8项通过。`test-battle-ui.cjs`旁观用例因`createGame`按`Date.now()`播种而偶发失败（40个种子中6个在9秒内无蜀军），已在该用例内固定`Date.now`，断言不变，连跑5次通过。未跑全量，未做真实浏览器验收。

## 2026-10-24 更新（增援容量记账）

紧急增援曾把“deadline 内能及时抵达的援军”当作目的地容量占用：攻城进行中 deadline 缩到几秒，50秒级在途援军被当成不存在，AI 每轮重复派兵；190旁观1800秒出现44次入城溢出、约8157兵（41次来自`aiDefendFronts`，3次为后方补兵进城被挤满），溢出部队无将返程，起点满员时直接解散。现`aiDefendFronts` 的 `assigned` 改为统计所有以该城为最终目的地的在途友军（`armyDestination` 判定，排除驻扎与野战中部队），deadline 仍只用于防守需求计时。不改防守需求公式、行军、入城结算、存档字段与版本。`tests/test-army-strategy.cjs` 新增回归（33项通过，回退修复即失败）。

## 2026-10-24 更新（借道轨迹校验）

部队在盟友据点原路返回、支援归队回转或取消联合进攻时只交换`from`/`to`，却保留交换前的`transitTrail`，长局中会触发`validate`的“借道轨迹无效”。三处回转分支现随回转删除`transitTrail`（与`reverseArmyOrder`/`beginWithdrawal`/`receiveArmy`一致）。不改轨迹生成、借道权限、行军结算、存档字段与版本。`test-allied-passage.cjs`新增“盟友目的地原路返回”回归，共16项通过；184旁观777/20261024各1800秒、190旁观777 900秒逐tick校验通过；`test-engine.cjs`117项、`test-alliance.cjs`15项、`test-army-strategy.cjs`32项、`test-ai-governance.cjs`10项、`test-scenario-main-engine.cjs`、`test-faction-events-184.cjs`9项、`test-hero-skills.cjs`21项、`test-skill-force-return.cjs`10项、`test-city-capacity.cjs`17项、`test-camp-wounded.cjs`12项、`test-scenario-play.cjs`通过；未跑全量，未做真实浏览器验收。

## 2026-10-24 更新（八家功业事件）

八套势力树各新增一条`acquisition:'event'`功业：张角`yt_heaven`黄天当立、何进`han_factions`党锢解禁、董卓`dz_guard`收编禁军、马腾`mt_qiang`羌胡来附、丁原`dy_might`并州雄武、公孙瓒`gs_breakSiege`白马解围、刘焉`ly_peace`州境无事、孙坚`sj_veterans`百战之师；均为0粮0钱0秒、无研究前置。持续光环（黄天当立8城、州境无事全境民心/耐久≥85）接入征兵、产粮、民心恢复与新军士气；限时窗口沿用`factionWindow`（600秒研究与征兵、全兵种或两类骑兵配属减免、第3胜士气）；失城授予何进功业；野战以接战快照判定以少胜多、步骑混编与百战累计，并授予部队`banner`军旗；白马解围修复20%城防并永久增援+5%。存档仍为v22，新字段可选（`hanFactionsAt`/`dzGuardAt`/`dzGuardSince`/`mtQiangAt`/`sjVeteranWins`/`sjVeteranAt`/`eventWatch`/`banner`），旧档缺字段合法，读档不重复授予。修复`awardFactionBattleVictories`每tick清空`eventWatch`导致以少胜多条件被重算的问题。`scenario-play.js`新增“功业事件”页，功业从普通分类移出并集中显示条件卡。新增`test-faction-events-184.cjs`9项；`test-engine.cjs`、`test-scenario-184.cjs`、`test-scenario-main-engine.cjs`、`test-scenario-play.cjs`、`test-faction-tech-runtime.cjs`、`test-technology-catalogue.cjs`、`test-youzhou-runtime.cjs`、`test-liuyan-runtime.cjs`、`test-army-strategy.cjs`、`test-field-cast-ai.cjs`、`test-ai-governance.cjs`、`test-battle-ui.cjs`通过；未跑全量，未做真实浏览器验收。

## 2026-10-23 更新（中立据点技能目标校验）

全国战局攻打无主据点时，技能事件目标以`[据点,null]`保存；`validateSkillEvents`此前只接受势力表内的归属，导致`save()`/读档报“交战目标记录无效”。现放宽`row.targets`、`attackTarget`、`timedTarget`接受`null`归属，`openingTargets`仍要求现存敌军的势力归属。不改技能目标、状态生成、战斗结算、存档字段与版本。新增`test-scenario-main-engine.cjs`回归（孙坚攻无主广陵）；`test-engine.cjs`117项、`test-skill-sunjian.cjs`8项、`perf-audit.cjs`通过；未跑全量，未做真实浏览器验收。

## 2026-10-23 更新（技能计算性能）

`effects.js`的`collect`改为按深冻结注册表缓存每个来源在各钩子的规则行（技能、冷却、去重键、是否需要上下文），来源阵营不符时提前跳过，只有规则读取条件/缩放时才合并事实。`engine.js`的`skillContext`来源扫描在`tickStep`内按势力与钩子缓存候选池并按名册顺序合并，被`skillEvents`/状态引用但无该钩子规则的武将按名册下标插回；无冷却武将跳过逐来源沉默检查，冷却武将与产出来源集合按注册表缓存，`setHeroOwner`及 tick 结束/AI 提前返回都会清缓存。不改玩法、存档字段、版本、存储键与随机序列。固定名册与种子下184/190/荆襄完整状态SHA-1与优化前一致；1200 tick交错A/B三轮均更快（best 18.67→14.20毫秒/tick，另两轮约-11%～-12%）。26个专项文件通过（含326条技能目录与652情境），未跑全量，未做真实浏览器帧率验收。`perf-audit.cjs`长局`validate`的“交战目标记录无效”在优化前副本上同样复现，属既有问题，已由同日“中立据点技能目标校验”修复。

## 2026-10-23 更新（联盟查询索引）

`engine.js`的行军、野战、攻城与AI判断此前每次都线性扫描`s.alliances`判断同盟，190开局的120组盟约让单tick重复扫描数十万次。新增内存`allianceIndex`（`Map<势力,Set<同盟>>`，WeakMap按战局缓存，以数组身份、长度、首尾元素和版本号校验），引擎内`push`/`splice`调`touchAlliances`递增版本，外部直接改列表由长度/首尾变化触发重建；`allied`改为O(1)查询，`relationAllied`复用。不写存档，不改版本、存储键、随机序列与玩法。固定名册种子下荆襄1200 tick、184旁观600 tick、190旁观720 tick完整状态SHA-1与优化前一致；190由39.44降至29.34毫秒/tick（-26%），184由13.76降至12.70（-8%）。`test-engine.cjs`117项、`test-alliance.cjs`15项、`test-allied-passage.cjs`15项、`test-faction-diplomacy.cjs`22项、`test-han-coalition.cjs`2项、`test-diplomacy-actions.cjs`13项、`test-scenario-alliances.cjs`、`test-skill-diplomacy.cjs`16项、`test-ai-target-scoring.cjs`5项、`test-scenario-main-engine.cjs`、`test-army-strategy.cjs`32项通过。未跑全量，未做真实浏览器帧率验收。190旁观600游戏秒新建42个攻势、39个进入攻城、8个取消、27个结束、攻占21城；AI决策层后续候选（正式攻势/增援未做路径拦截筛检、兵力需求不计将领强弱）属行为改动，未实施。

## 2026-10-23 更新（190反董卓联盟）

新增`src/scenario-190.js`：17方（董卓＋关东十六路诸侯），有主32城＋9关，14城与壶关无主，41个据点配置压缩后的开局兵粮钱；关东十六方两两结盟共120组、每组3600游戏秒，董卓不在盟内；272条单向好感按人物表立场配置。武将归属与登场状态严格读取`hero-appearances.js`的190/1节点，237人中114名初始所属、77名未登场、22名未发现、13名在野、1名未配置、10名已死亡；114名所属全部驻本势力普通城市。田畴原表属刘虞、刘虞不在237人名录，故以`蓟(野)`保留地点并改为在野，是唯一归属例外。君主显式使用`leaderId`并写入`rulers`，`heroes.js`补入公孙度，君主目录36→37人。

`scenario-war.js`重构为`createApi(S,{legacy})`工厂，默认导出仍是184 API，`forScenario(def)`用`WeakMap`返回各剧本适配层；184旧档迁移、216人补齐、错误文案与既有行为不变。`scenario-play.js`支持切换`S/G/key`并新增`enterScenario190`；`index.html`新增190入口、选势力预览、完整名单弹窗和战局年号标题；`scenario-190-preview.js`与`style.css`负责预览和布局。190存储键为`sanguo-coalition-190-v1`，存档仍为v22 `{player,war}`，与荆襄、黄巾184互不读取。董卓、马腾、公孙瓒、刘焉、孙坚沿用既有五套势力科技与专属兵种，其余十二方用通用科技，面板显示“190年反董卓联盟”。

验证：新增`tests/test-scenario-190.cjs`；`test-hero-appearances.cjs`、`test-hero-arrivals.cjs`、`test-ruler-personality.cjs`（17项）、`test-world-map.cjs`（30项）、`test-technology-catalogue.cjs`、`test-alliance.cjs`（14项）、`test-scenario-main-engine.cjs`（13项）、`test-scenario-play.cjs`、`test-scenario-184.cjs`、`test-scenario-war.cjs`、`test-battle-ui.cjs`（15项）通过。未跑全量，未做真实浏览器验收。190旁观120游戏秒本机Node仿真约13.6秒（184约3.6秒），尚未专门优化17方AI开销。

## 2026-10-23 更新

AI研究不再因任一`critical`城整体停研：只排除60游戏秒内有敌军可抵达的拨款城，优先后方与高粮城；AI轮次改为研究先于运输/出兵，保留原粮钱底线。排序在君主性格分上叠加受攻城市数、低钱粮/低民心与专属兵种`requires`前置链（取自兵种目录），不改玩家规则、存档字段或随机序列。AI内政任命把驻城治理技能的经济/支持分计入`aiGovernor`，并按城市归属、现任、可任职驻将及有效四维、远程治理目标签名缓存`aiAppointGovernors`，人员无变化时不重复全城重算；每步产出仍执行`updateCivil`与耐久钳制。新增`test-ai-stationed.cjs`6项；`test-ai-governance.cjs`、`test-research.cjs`、`test-commerce.cjs`、`test-ruler-personality.cjs`、`test-skill-capacity.cjs`、`test-skill-xuancao.cjs`、`test-skill-weizheng.cjs`、`test-scenario-main-engine.cjs`、`test-army-strategy.cjs`、`test-money.cjs`、`test-liuyan-runtime.cjs`、`test-skill-governance-network.cjs`通过；未跑全量，未做真实浏览器验收。

## 2026-10-23 更新（目标评分）

AI进攻需求现乘只读城防系数`aiTargetDefenseFactor`：完整城墙且无守方减损时为1，耐久损伤按`0.8+0.2×比例`降低，驻城防守技能最多+15%，`siegeWear`相对基础1.6的守方科技、政治、铁壁及技能减损最多+20%，总系数限制0.7～1.45；`aiAttackRequirement`与`aiProjectedAttackRequirement`（驻军＋可入城在途援军）都使用该系数，正式门槛、集结放行、机会出击、补兵与止损一致。目标价值增加君主所在城+0.15、敌方最后一城+0.3、仅余普通城与关口+0.12、盟友已在进攻-0.25；正式攻势评分改为按“总兵力÷max(100,预计守军×系数)×价值”并扣除来源到集结点及集结点到目标的折算行军时间，机会出击也扣直达行军时间。单次决策复用`factors`与共享驻城技能缓存，派兵后清空；不写存档、不改版本、不额外抽签。新增`test-ai-target-scoring.cjs`5项；相关AI、引擎、剧本与联盟专项通过；未跑全量，未做真实浏览器验收。

## 2026-10-19 更新

黄巾全国战局已统一使用 `engine.js` 主引擎：`scenario-war.js` 只负责开局配置、界面适配与旧档迁移，不再独立结算生产、行军、野战、攻守城、AI、外交或胜负。46城＋10关、8势力、216人及原开局钱粮兵保留；中立据点在占领前不生产。技能、伤兵、士气、民心、城防、兵种库存、驻扎、调遣、败退、跨城借道和集结均执行下文主引擎规则，未修改通用平衡系数。

黄巾从184年2月开始，每100游戏秒一月；七家官军的开局3600秒盟约仍是剧本配置，后续交涉、好感、背盟、邀请与撤离执行主引擎。通用27项科技及八家势力专属树均由主引擎执行；专属兵种须先研究解锁，六项功业按战局条件自动获得。武将技能由主引擎按条件生效，出征可选军议集中在出兵面板配置，不另设独立技能页。招募使用主引擎招募令，每将1枚，初始2枚，每60秒补充1枚。

黄巾继续使用独立存储键 `sanguo-yellow-184-v1`，保存 `{player,war}`，其中 `war` 为主引擎v22、`scenario:'world'`。旧简化v1档保留钱粮兵、在途位置与编成、随机种子和盟期，迁移后不会补发历史战损伤兵或重复出征效果；旧仅名册档仍可建立战局。荆襄的11将、数值和存储键保持不变。

## 2026-10-20 更新

六套原预览势力树（张角、何进、董卓、马腾、丁原、孙坚）共35项科技及五种专属兵种已接入黄巾全国主引擎；六项功业按战局事件自动授予，其余科技费用、时间与效果见`TECHNOLOGY.md`。新单位独立兵力/伤兵字段由存档v21保存；v1～v20旧档缺失这些新字段时补0，不赠兵、不改既有编成。八家势力树现都可由profile启用。专项回归包括`test-faction-tech-runtime.cjs`、`test-technology-catalogue.cjs`、`test-unit-catalogue.cjs`、`test-unit-composition.cjs`、`test-scenario-play.cjs`与`test-scenario-war.cjs`。

主引擎据点ID查询与道路相邻判断已改为内存索引，AI同一次防线计算复用敌军到达时间；不写存档、不改变寻路、结算或随机序列。固定种子黄巾旁观首轮全国AI本机冷启动约由474毫秒降至315毫秒。相关引擎、AI治理、军团策略和地图专项通过，未做真实浏览器帧率验收。

## 2026-10-22 更新

黄巾全国战局的AI会独立调度粮钱运输，不依赖联合进攻是否存在：优先补给受攻或缺粮前线，计算已在途货物并为来源城保留出兵储备；后方金库接近满仓时也可向低库存据点转运。运输队上限随据点数为1～3队。荆襄不创建运输队。

黄巾全国战局的基础产粮倍率恢复为`0.9`，缓解小势力因单城产粮不足无法出兵；征兵仍为`0.75`、税收仍为`0.67`。荆襄征兵与产粮均保持`0.75`。原始城市速率、初始库存、容量及存档格式不变。

AI正式攻势现把已在途、可实际入城的守军援军计入目标防御，集结与放行使用`aiProjectedAttackRequirement`；目标评分兼顾据点经济与来源距离。为攻势补兵凑够目标（预计需求的115%，至少400人）后停止追加，已出发部队不撤回。验证记录见DEVELOPMENT.md同日条目。

## 2026-10-22 武将目录扩充

全局目录由216人增至237人，新增皇甫嵩、朱儁、卢植、祖茂、张燕、鲍信、曹纯、陈到、霍峻、邓芝、曹彰、刘封、孟达、孟获、祝融、公孙度、公孙康、貂蝉、夏侯霸、诸葛恪、羊祜。四维参考《三国志14+武将资料表》后按本地梯度调整，技能栏留空、带兵上限400，不进入荆襄11将。公共出场资料同步为237人；黄巾初始所属66人，分类为66名初始所属、125名未登场、41名未发现、4名在野、1名未配置；张燕随张角驻南皮，皇甫嵩、朱儁、卢植、鲍信随何进驻洛阳，祖茂随孙坚驻下邳。关系目录新增21条默认倾向与47条指定君主倾向，编辑表为237人、717条关系规则、6条原有备注，修改前备份见`outputs/heroes-edit-20261003/武将编辑表.20261022-before-21heroes.xlsx`。武将库展示快照（hero-library-data.js）已同步21人的技能名字/效果文字，共26条非空技能栏。

引擎日历恢复为100游戏秒/月、1200游戏秒/年；`createGame`城市对象补齐`moraleRecoveryClock:0`，新局与validate往返一致。荆襄与黄巾存档版本、字段及存储键不变。

验证：`test-hero-appearances.cjs`、`test-hero-arrivals.cjs`、`test-scenario-184.cjs`、`test-scenario-main-engine.cjs`、`test-relationships.cjs`、`test-hero-library.cjs`、`test-skill-annual-growth.cjs`通过；`test-scenario-war.cjs`与`test-engine.cjs`仍有与本批无关的既有旧断言失败，详见DEVELOPMENT.md同日条目。未跑全量，未做真实浏览器验收。

## 2026-10-22 AI技能攻防决策

AI的攻防决策读取技能目录的hook/when/condition/effects做通用评分，不含任何武将特判。驻城/驻关的技能型驻将按效果分桶评分（防御类计入防御分、产粮税收计入经济分），承压关卡/城市优先调入；驻守技能计入防守预留。AI攻击敌对城市时用真实攻城上下文评估将领技能并重排领队，攻城专长将领领最大队。新增`aiCastFieldSkills`：带兵在外的AI武将按`when.unitKind`含`army`的施放规则评估，白名单`AI_FIELD_CAST_HANDLERS`（`castPacket`/`castStrike`）沿用施放适配器，目标由既有`activeTargets`选择器决定；纯自身增益默认等待接战，只有按道路位置与速度估算的接触时间不超过min(9游戏秒,最短效果时长÷2)时才提前施放，让增益覆盖接战而不空烧冷却。`aiCastScore`新增可选`packetWeight`（驻城0.2、野战1）。`归军`（redirectArmy）与`赵云救主`（supportArmy）暂不施放。不改存档字段、存储键与版本；不改荆襄名单、数值与可玩范围。

验证：`test-station-ai.cjs`7项、`test-field-cast-ai.cjs`5项、`test-ai-governance.cjs`10项、`test-army-strategy.cjs`31项、`test-skill-road-cast.cjs`8项、`test-skill-choice.cjs`12项通过；`test-engine.cjs`99项通过、18项既有旧断言失败（与本批无关）。未跑全量，未做真实浏览器验收。

## 2026-10-22 21名新武将26条技能实装

皇甫嵩～羊祜21人的26条技能已按`skill-specifications.json`实装进skills.js运行目录：皇甫嵩（长社火攻、温恤持重）、朱儁（声东击西、名将）、卢植（儒宗、持重）、祖茂（赤帻诱敌）、张燕（黑山飞燕）、鲍信（济北死士）、曹纯（长坂追锋）、陈到（白毦卫）、霍峻（葭萌孤守）、邓芝（和合二国）、曹彰（黄须骁勇）、刘封（副军之勇）、孟达（房陵攻心）、孟获（南蛮王、南中归心）、祝融（飞刀）、公孙度（越海割据）、公孙康（辽东守成）、貂蝉（闭月离间）、夏侯霸（车骑疾驰）、诸葛恪（东兴堤）、羊祜（怀远、平吴之策）。全部走既有公共接口（数值修正、范围光环、命名状态、事件包、主动施法、出征效果等），不新增引擎专用分支；技能总数300→326，运行目录204人→237人。技能值、钩子与条件均在既有目录内，不写存档字段、不改存档版本与存储键。

引擎同步：`skillContext`/`skillEffects`增加可选registry参数并默认用`SKILLS.registry`实时目录，使全国剧本（scenario-war）的建局与读档同样看到这326条技能；城下士气类事实补充到城市被围上下文的`morale`钩子。荆襄11将名单与数值不变。

验证：新增`test-skill-21heroes.cjs`13项覆盖全部26条技能（修正类效果、军议、出征状态、事件包、外交报价、主动施法、研究/容量/运输减免、驻守与野战条件），连同`test-skills.cjs`、`test-skill-framework.cjs`、`test-status-effects.cjs`、`test-scenario-184.cjs`（12项）、`test-scenario-main-engine.cjs`（13项）、`test-hero-library.cjs`（3项）通过。`test-scenario-main-engine.cjs`的通用研究断言同步卢植儒宗：洛阳研究粮耗400→360。荆襄存档名单锁定11名荆襄武将，含21名新武将的测试状态不追求荆襄validate往返（存档迁移兼容由`test-skill-catalogue.cjs`覆盖）。未跑全量，未做真实浏览器验收。

## 2026-10-22 AI机会出击

小势力（据点不足8个）联合进攻上限为1，原逻辑在已有攻势时不再评估其他目标，相邻空城也不打。新增通用`aiOpportunityStrike`：仅在已选中进行中的攻势、且本轮未新建联合进攻时，遍历相邻敌城；预计守军（驻军＋可入城在途援军）对应的需求=max(150,常规需求×1.15)，超过400（单队上限）跳过。源城须未受攻、非明显守城缺口、派出后仍满足守军预留，且有可领队武将和粮钱；同一目标已有本方在途部队时跳过。这是机会规则而非必然行为：每轮最多一支，正式攻势补兵优先，条件不满足则不发动；满足条件时按据点价值与守军数确定性择优，出手再按`aiOffenseChance`（君主扩张值，反黄巾联盟×1.5）由`combatRandom`概率门控，未通过则本轮不派、下轮再评估（未指派君主时概率为1，不消耗随机数）。机会出击不创建`operation`、不占联合进攻名额，沿用攻城技能选将、行军、粮草、战斗与占领结算。此后又补入道路筛检`aiRoadInterception`：到达前会在直接道路上相遇的敌军兵力计入所需兵力，出击队不足以按常规需求应付拦截时该源城本轮不派；弱拦截不阻止出击。不改存档字段、版本与存储键，不改正式攻势的集结与止损规则。

验证：新增`test-ai-opportunity-strike.cjs`8项；`test-army-strategy.cjs`32项、`test-ai-governance.cjs`10项、`test-scenario-main-engine.cjs`、`test-scenario-play.cjs`、`test-station-ai.cjs`7项、`test-field-cast-ai.cjs`6项、`test-skill-21heroes.cjs`13项通过；`test-engine.cjs`99项通过、18项既有旧断言失败（与本批无关）。未跑全量，未做真实浏览器验收。

## 2026-10-22 AI出兵时机、野战抉择与施放优化

三项底层通用调整，均不针对具体武将或城市，不改存档字段、版本与存储键：

- **接敌前预放自身增益**：新增只读`aiArmyRoadState`/`aiArmyContactTime`/`aiContactLead`，按同一路段的位置与速度估算最近敌军接触时间。`aiCastFieldSkills`中的纯自身增益在接触时间不超过`fieldCastLead`时提前施放；`fieldCastLead`取min(`CONFIG.aiInterval`,最短packet/status时长÷2)。攻击类、挂状态类及self+enemy复合技能仍按原评分施放。
- **机会出击道路筛检**：新增只读`aiRoadInterception`，用探针部队按`armyTravelTime`计算到达时刻，汇总此前会相遇的敌队兵力；计划兵力达到目标门槛后，若存在拦截且总兵力低于`aiTroopRequirement(拦截兵力)`，该源城跳过。弱拦截不阻止机会出击，探针不写入state。
- **止损释放攻势名额**：`aiExpedition`只把未判hopeless的战役计入`aiOperationLimit`与"已达需求"开门检查。已止损战役及其部队保持原命令继续攻城，只是不再占用联合进攻上限；守方被削弱后原战役可恢复追加。

验证：`test-field-cast-ai.cjs`6项、`test-ai-opportunity-strike.cjs`8项、`test-army-strategy.cjs`32项、`test-ai-governance.cjs`10项、`test-station-ai.cjs`7项、`test-scenario-main-engine.cjs`、`test-scenario-play.cjs`、`test-scenario-184.cjs`通过；`test-engine.cjs`99项通过、18项既有旧断言失败（与本批无关，失败数不变）。未跑全量，未做真实浏览器验收。

## 文件职责

- `src/engine.js`：纯状态、玩法、AI、存档迁移与校验。禁止加入 DOM、浏览器存储或页面状态。
- `src/app.js`：荆襄战局交互、渲染、存储和页面内玩法说明。
- `src/world-map.js` / `src/world-map-art.js` / `src/atlas.js`：全国底图数据、共用地图绘制层、全国地图浏览交互。黄巾战局与“天下大地图”复用同一绘制层，状态与荆襄战局分开。
- `src/heroes.js` / `src/hero-appearances.js`：237 人属性目录 / 公共出场资料。缺失地点不得猜作君主所在城。
- `src/skills.js` / `src/effects.js`：技能运行目录 / 共用状态效果。先复用公共接口，再考虑专用分支。
- `src/units.js` / `src/technologies.js`：兵种与科技的唯一数值目录；引擎和 UI 不复制另一套常量。
- `src/scenario-184.js` / `src/scenario-preview.js`：黄巾开局数据与选势力预览；`src/scenario-190.js` / `src/scenario-190-preview.js`：190反董卓开局数据与选势力预览；`src/scenario-war.js` / `src/scenario-play.js`：全国战局配置/旧档适配、页面与存档，`scenario-war.js` 的 `forScenario(def)` 返回各剧本适配层；玩法统一调用 engine.js，不得写入荆襄旧档。
- `src/hero-library-data.js` / `src/hero-library.js` / `src/hero-library.css`：武将库展示快照、交互与样式。
- `src/style.css`：主页面布局和样式。仅改样式不必新增镜像玩法测试。

当前 `index.html` 的脚本顺序是：

`heroes.js → relationships.js → world-map.js → world-map-art.js → skills.js → effects.js → units.js → technologies.js → engine.js → app.js → atlas.js → hero-library-data.js → hero-library.js → hero-appearances.js → scenario-184.js → scenario-190.js → scenario-war.js → scenario-play.js → scenario-preview.js → scenario-190-preview.js`

新增跨文件全局依赖时，被依赖文件必须先加载，并同步检查浏览器脚本加载测试。

## 开发约定

- 用户当前请求优先。没有明确要求时，保留现有数值、操作方式、可玩范围和旧档兼容。
- 文件使用 UTF-8，小范围修改，避免无关重排或覆盖其他开发者的工作。
- 新增持久化字段必须同时处理 `createGame()`、`validate()`、旧版本迁移、非法值校验、重复读档幂等和专项测试。沿用 v21 的可选字段缺失时不得猜测历史状态。
- 所有战局道路查询和绘制使用 `roadsFor(state)`；行军时间使用 `world-map.js` 的地理道路数据，不能退回屏幕坐标距离。
- 全国底图共 46 城＋10 关；黄巾模式用 `sanguo-yellow-184-v1`、190反董卓用 `sanguo-coalition-190-v1` 存档，不要把全国城池直接塞进荆襄存档。
- 190剧本的人物归属与登场状态以 `hero-appearances.js` 的190/1节点为准，不得按势力名望自行转属；田畴的 `蓟(野)` 是因刘虞不在237人名录而保留地点的显式例外。
- 存档随机性使用 `rngState`，禁止改用 `Math.random()`。
- 修改玩法后同步更新 `README.md`、`docs/GAME_MECHANICS.md`、`docs/DEVELOPMENT.md` 和 `src/app.js` 内玩法说明；涉及专题时再更新对应 Markdown。
- 城市基础表变化同步 `docs/CITY_BALANCE.md`；税收同步 `docs/MONEY_BALANCE.md`；道路、速度、地形或渡河同步 `docs/MARCH_GEOGRAPHY.md`；兵种同步 `docs/ARMY_COMPOSITION.md`。
- 技能实现状态以 `data/skill-specifications.json` 为机器源，使用 `tools/report-skill-progress.cjs` 核对。已确认规则以其中 `questions.decision` 和 `docs/SKILL_PENDING_DECISIONS.md` 为准，不重复询问已有决定。
- XLSX 是人工编辑快照，不自动导入属性或执行技能文字，也不由游戏代码回写。

## 必须保持的当前规则

- 城市原始 `rate`、`grainRate`、`moneyRate` 不改写。征兵基数统一为 `rate×1.2×CONFIG.cityProductionPace(0.75)`；荆襄产粮乘`0.75`，黄巾全国产粮乘`CONFIG.worldGrainProductionPace(0.9)`；税收乘`CONFIG.moneyProductionPace(0.72)`，之后再算民心、政治、技能、科技、交战与整备。固定技能额外产出不乘基础节奏倍率。
- 关口原始三项产出仍为 0；魏延驻守可由技能派生 1 人/秒征兵基础。库存、容量、初始资源和研究费用不随基础节奏调整，不把倍率写回存档，不在读档时重复削减。
- 普通城市粮仓上限为征兵规模上限×5：小/中/大城 5000/6000/7000；关口 12000。金库小/中/大城 5000/6000/7000，关口 3000。旧档超上限库存保留，停止新增直到降回上限内。
- 入城补粮与补钱均按实际接收的可战兵＋实际移交伤兵，每人各 2，受对应仓库空位限制，只在实际入城时结算一次。经过据点、仅武将调遣、败退归队、征兵和疗伤不触发。
- 多将驻城时，统帅和武力取统帅最高的同一人，智力与城防政治分别取驻城最高者，粮兵税政治只取内政官；属性不累加。
- 每队最多一名新副将。旧档在途多副将原样保留，入城后再次出兵才执行一名上限。副将只补强主将受伤修正后统率/武力/智力的最低一项；政治不参与。
- 普通带兵上限默认 400。张角/何进技能在当前基础上限加 100/200；预览、实际扣费、AI和技能派兵共用查询。旧档在途超额兵力不裁减。
- 普通攻击基础伤害统一走 `troopBaseDamage` 的分段曲线；统帅/武力战斗权重走 `combatWeightedStat`，智力使用独立原曲线。不要混改两个权重函数。
- 城市被敌军实际攻城时，征兵、产粮、税收最终乘 50%；占领整备 45 秒乘 40%，两者可叠乘。敌军只在途中或野战不触发城下减产。
- 联盟基础持续 150 游戏秒，交涉冷却 90 秒，邀请保留 60 秒。旧档已有 `allianceExpiresAt` 不延长、不重置；手动解盟和自然到期共用借道撤离规则。
- 游戏日历从 208 年 1 月起，每 100 游戏秒一个月。季节只展示；黄忠年度成长和吕蒙 210 年成长需要在新局、读档及跨年时幂等补算。
- 城市生产、容量返程、伤兵、士气、兵种组成、技能来源状态及败退归队都有读档幂等要求。改动前先查 GAME_MECHANICS.md 与对应专项测试。
- `relationships.js` 已接入玩家招募官报价与抽签；关系数据中的大部分任职倾向仍是待核设计。`yellowFollowers`（黄巾众）现为黄巾专属runtime兵种，须完成`yt_followers`解锁，不加入荆襄试玩。

## 文档索引

|文档|用途|
|---|---|
|[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)|状态结构、函数职责、迁移细节和历史验收记录|
|[docs/GAME_MECHANICS.md](docs/GAME_MECHANICS.md)|完整玩法公式、结算顺序与例外|
|[README.md](README.md)|玩家操作、保存与主要玩法|
|[docs/CITY_BALANCE.md](docs/CITY_BALANCE.md)|逐城基础值、产出、容量与旧档规则|
|[docs/MARCH_GEOGRAPHY.md](docs/MARCH_GEOGRAPHY.md)|地理道路、地形、渡河和行军时间|
|[docs/MONEY_BALANCE.md](docs/MONEY_BALANCE.md)|逐城税收与金库|
|[docs/ARMY_COMPOSITION.md](docs/ARMY_COMPOSITION.md)|兵种人数、费用、伤兵与存档字段|
|[docs/TECHNOLOGY.md](docs/TECHNOLOGY.md)|科技树、费用、效果和预览边界|
|[docs/SKILLS_API.md](docs/SKILLS_API.md)|技能公共接口与持久化契约|
|[docs/STATUS_EFFECTS.md](docs/STATUS_EFFECTS.md)|命名状态、伤害通道和生命周期|
|[docs/SKILL_SPECIFICATIONS.md](docs/SKILL_SPECIFICATIONS.md)|326 条技能的人读规格|
|[docs/SKILL_PENDING_DECISIONS.md](docs/SKILL_PENDING_DECISIONS.md)|剩余 19 条与已确认默认规则|
|[docs/HERO_APPEARANCES.md](docs/HERO_APPEARANCES.md)|出场快照、日期节点和剧本覆盖|
|[docs/RELATIONSHIPS.md](docs/RELATIONSHIPS.md)|已接入玩家招募的关系系数、私人关系与故主忠诚|
|[更新日志.md](更新日志.md)|玩家向版本更新记录，功能批次完成后同步补充|

## 验证方法

没有统一测试运行器。Node.js 需在 PATH 中；项目本身不安装依赖。

```sh
for f in src/*.js tools/*.cjs; do node --check "$f" || exit 1; done
for f in tests/test-*.cjs; do node --check "$f" || exit 1; done
for f in tests/test-*.cjs; do node "$f" || exit 1; done
```

按改动至少运行下列专项；跨模块、迁移、公共技能接口或交接变更再跑全量：

|改动范围|最低检查|
|---|---|
|引擎、存档、通用数值|`node tests/test-engine.cjs`|
|地图、城市表、道路|`node tests/test-world-map.cjs`；道路变化再跑 `tests/test-terrain.cjs`|
|AI 治理、出兵、集结|`node tests/test-ai-governance.cjs`、`node tests/test-army-strategy.cjs`|
|联盟、借道、外交|`node tests/test-alliance.cjs`、`node tests/test-allied-passage.cjs`、`node tests/test-faction-diplomacy.cjs`|
|城市容量、驻扎、伤兵|`node tests/test-city-capacity.cjs`、`node tests/test-camp-wounded.cjs`、`node tests/test-camp-grain.cjs`|
|金钱、科技、商业|`node tests/test-money.cjs`、`node tests/test-research.cjs`、`node tests/test-commerce.cjs`|
|兵种与组成|`node tests/test-unit-composition.cjs`、`node tests/test-attachments.cjs`、`node tests/test-unit-catalogue.cjs`|
|技能或状态|对应 `tests/test-skill-*.cjs`，并跑 `tests/test-skills.cjs`、`tests/test-skill-framework.cjs`、`tests/test-status-effects.cjs`|
|出场资料与黄巾战局|`node tests/test-hero-appearances.cjs`、`node tests/test-hero-arrivals.cjs`、对应 `tests/test-scenario-*.cjs`|
|浏览器交互|`node tests/test-battle-ui.cjs`、`node tests/test-world-map.cjs`，并按 docs/DEVELOPMENT.md 做真实浏览器人工检查|

测试失败时先判断源码、断言、运行环境或过期诊断脚本，不能为了通过而放宽正式规则。

## 本次验证

2026-10-27（苍天已死新增普攻+10%）：只改`src/technologies.js`的`yt_deadSky.windowEffects`（duration仍220，recruit .45→.55、grain .4→.5、money .15→.2、新增attack .1）与`description`/`details`，引擎零改动；`attack`走`technologyBonus`同一通道，只提高普通攻击。同步README、GAME_MECHANICS、TECHNOLOGY、app.js玩法说明、DEVELOPMENT、更新日志与本文件；`test-scenario-184-deadsky.cjs`更新目录`deepEqual`与×1.55/×1.5/×1.2，并在原用例内补攻击加成0.1与到期归零断言（未新增用例）。实测`test-scenario-184-deadsky.cjs`7项、`test-technology-catalogue.cjs`、`test-faction-events-184.cjs`21项、`test-scenario-play.cjs`、`test-scenario-184.cjs`退出码0；未跑全量，未做真实浏览器验收，未做新数值的固定种子长局对照。

2026-10-26（苍天已死三项各+5、窗口220秒、其他势力×0.5）：改`src/technologies.js`的`yt_deadSky.windowEffects`（duration 200→220，recruit .4→.45、grain .35→.4、money .1→.15）与`description`/`details`文案，改`src/engine.js`的`aiOffenseChance`窗口乘区`?2:.7`→`?2:.5`及其注释；窗口长度由目录驱动，`eventWindow`与何进方向候选救援自动跟随，不改`CONFIG`、不新增存档字段、不改v22与三个存储键、不新增随机数消耗点。同步`tests/test-scenario-184-deadsky.cjs`（目录`deepEqual`、×1.45/×1.4/×1.15、219秒仍生效与220秒到期、其他势力`base*.5`、两条用例标题）与`test-faction-events-184.cjs`“四方响应”剔除已完成功业时同时删除`eventAt`键。实测`node --check`与专项退出码见顶部交接条目。已同步README、GAME_MECHANICS、TECHNOLOGY、app.js玩法说明、DEVELOPMENT、更新日志与本文件。未跑全量，未做真实浏览器验收，未做新数值的固定种子长局存续对照。

2026-10-26（苍天已死+5个百分点）：只改`src/technologies.js`的`yt_deadSky.windowEffects.effects`（recruit .35→.4、grain .3→.35，money .1不变）与`description`文案，同步`tests/test-scenario-184-deadsky.cjs`三处数值与用例标题；不改`src/engine.js`、不改`CONFIG`、不新增存档字段、不改v22与三个存储键、不新增随机数消耗点。实测：`node --check`通过；`test-scenario-184-deadsky.cjs`7项退出码0（目录`deepEqual`、窗口内1.4/1.35/1.1、199秒仍生效与200秒到期、何进×2与其他×0.7、1.2权重、旁观seed777集结与陈留交战、旧档不补发且190/荆襄隔离）。已同步README、GAME_MECHANICS、TECHNOLOGY、app.js玩法说明、DEVELOPMENT、更新日志与本文件。未跑全量，未做真实浏览器验收，未做新数值的固定种子长局存续对照。

2026-10-26（张角开局粮草+300）：只改`src/scenario-184.js`的`initialResources`六行与`resourceNotes.张角`一句文案，同步`tests/test-scenario-resources.cjs`（张角合计15400）、`tests/test-scenario-184.cjs`（预览合计）、`tests/test-scenario-war.cjs`（南皮2900）三处断言。不新增存档字段、不改v22与三个存储键、不改`CONFIG`、道路、容量表与随机数消耗点。实测：四文件`node --check`通过；`test-scenario-resources.cjs`（含逐城`grain<=storage`不溢出与`grain<2×troops`黄巾补给约束）、`test-scenario-184.cjs`8项、`test-scenario-war.cjs`、`test-scenario-play.cjs`、`test-scenario-184-deadsky.cjs`7项退出码0。已同步CITY_BALANCE逐城表与新段、DEVELOPMENT、更新日志与本文件；README／GAME_MECHANICS／app.js玩法说明未列逐城开局库存数值，无需改动。未跑全量，未做真实浏览器验收，未做+300粮草对旁观局张角存续时长的固定种子对照。

2026-10-26（184张角开局功业苍天已死）：改`src/technologies.js`（新增`yt_deadSky`）、`src/engine.js`（新增只读`eventWindow`、`createWorldGame`建局授予、`aiOffenseChance`窗口乘区）并新增`tests/test-scenario-184-deadsky.cjs`；不新增必填存档字段、不改v22与三个存储键、不新增随机数消耗点、不改`CONFIG`数值。实测：新测试6项全部通过（开局自动完成＋`eventAt===0`＋validate与JSON往返；征兵1.35／产粮1.3／税收1.1且200秒整点到期；`aiOffenseChance`何进1／公孙瓒0.67025／无主据点与`null`0.9575／到期恢复／何进自身不受影响；`factionAttackWeight`1.2倾向不变；旧档不补发、190与荆襄不受影响）。同步三处既有断言：`test-technology-catalogue.cjs`44→45两处、`test-scenario-play.cjs`旁观`功业 2`＋苍天已死、`test-faction-events-184.cjs`“四方响应”改为剔除`yt_deadSky`后仍按`base×1.06`断言（同类加成加法累计，规则未放宽）。`test-faction-events-184.cjs`20项、`test-engine.cjs`117项、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-scenario-main-engine.cjs`、`test-scenario-war.cjs`、`test-scenario-play.cjs`、`test-battle-ui.cjs`15项、`test-observer-mode.cjs`、`test-faction-tech-runtime.cjs`、`test-research.cjs`21项、`test-army-strategy.cjs`40项、`test-ai-alliance.cjs`22项、`test-ruler-personality.cjs`、`test-technology-catalogue.cjs`退出码0。`test-money.cjs`15/16，唯一失败`0.59 != 0.6`属同日税收基准批次的既有静态断言漂移（`src/world-map.js` 16:18、`tests/test-money.cjs` 16:24，均早于本轮数小时），与本次改动无关，未修改。已同步TECHNOLOGY、GAME_MECHANICS、README、app.js玩法说明、DEVELOPMENT、更新日志与本文件。未跑全量，未做真实浏览器验收，未做200秒窗口对AI实际出兵节奏的固定种子长局统计。

2026-10-26（AI行为优化B0）：改`src/engine.js`（新增只读`armyOrderedAgainst`、`aiAllianceEvaluation`叠加集结军令判定）与`tests/test-ai-alliance.cjs`（19→22项），新增`tools/audit-ai-behavior.cjs`、`tools/compare-ai-behavior.cjs`与`outputs/ai-audit/B0-20261026/`（184/190/荆襄固定种子基线、源码哈希、复现命令、回退点副本）。不新增存档字段、不改v22与三个存储键、不改`CONFIG`数值与随机数消耗点。本轮实测：两工具`node --check`通过；`test-ai-alliance.cjs`22项、`test-ai-governance.cjs`27项、`test-army-strategy.cjs`40项、`test-engine.cjs`117项、`test-station-ai.cjs`8项、`test-ai-stationed.cjs`8项、`test-alliance.cjs`15项、`test-faction-diplomacy.cjs`22项、`test-scenario-main-engine.cjs`、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-observer-mode.cjs`退出码0；新增禁盟用例在`engine.before-a01.js`副本上失败（可判别）；基线报告全部`validationErrors=0`、玩家模式`playerInitiated=0`。未跑全量、未做真实浏览器验收、未做交错A/B性能测量；技能施放与内部拒绝原因码未纳入诊断。未跑测试的此前批次见下方同日其他条目。

2026-10-26（税收基准下调0.1与节奏改0.72）：只改`src/world-map.js`的`moneyBase`（0.70/1.10/1.70）与`src/engine.js`的`CONFIG.moneyProductionPace`（0.67→0.72），逐城`moneyRate`仍按规模×富裕系数派生；不新增存档字段、不改v22与存储键、不改初始金钱与入城补钱。同步MONEY_BALANCE（规模表、46城逐城值与分钟/月）、CITY_BALANCE、GAME_MECHANICS、TECHNOLOGY、SKILL_FRAMEWORK_DESIGN、README、app.js玩法说明、DEVELOPMENT与更新日志；`test-money.cjs`、`test-commerce.cjs`、`test-engine.cjs`中硬编码`.67`改为`.72`。按玩家要求未运行任何测试，未做真实浏览器验收。

2026-10-26（190孙坚独立科技树）：只改`src/technologies.js`与`src/engine.js`并新增`tests/test-scenario-190-sunjian-tech.cjs`，复制5研究＋新增轻军疾进（转战江淮改称转战湘洛）、3功业（荆南平定／破军斩将／传国玉玺），不新增持久化字段、不改v22与存储键。新回归覆盖树隔离（9对8、44对43）、改名与轻军疾进行军−8%（含驿道叠加后的`.94`→`.86`行程）、前置基线后六科技精确增量、荆南平定正负例与到期、破军斩将正例（士气110、普攻4%、600秒到期）与两个负例、传国玉玺800钱入洛阳且不分摊、重复攻占不双发、旧档清理（含`army.sjRaidBonus`与缺`eventAt`时抛错）、184百战之师仍可触发、预览隔离；`test-scenario-190-gongsun-tech.cjs`、`test-scenario-190-faction-tech.cjs`、`test-scenario-190-mateng-tech.cjs`、`test-scenario-190-liuyan-tech.cjs`、`test-scenario-190.cjs`、`test-scenario-play.cjs`、`test-faction-tech-runtime.cjs`、`test-technology-catalogue.cjs`、`test-engine.cjs`117项、`test-faction-events-184.cjs`21项、`test-scenario-main-engine.cjs`、`test-scenario-184.cjs`、`test-scenario-war.cjs`、`test-battle-ui.cjs`15项、`test-army-strategy.cjs`40项、`test-observer-mode.cjs`通过。190旁观seed 987654321 600秒逐60秒`validate`与JSON往返通过，孙坚由长沙出兵柴桑，观察期内三项功业均未自然触发（条件未满足）。未跑全量，未做真实浏览器验收。

2026-10-26（AI前线补将）：只改`src/engine.js`的`aiGovernancePlan`（新增前线补将分支与承压最后治理者例外），不新增存档字段、不改v22与存储键。`test-ai-governance.cjs`27项（新增4项：承压可调后方最后治理者并验证原城职位暂缺、安静前线只在后方有人接任时调人、不抽走另一前线最后统兵官、君主正常参与换防）、`test-army-strategy.cjs`40项、`test-engine.cjs`117项、`test-station-ai.cjs`8项、`test-ai-stationed.cjs`8项、`test-scenario-main-engine.cjs`通过。固定种子987654321旁观探针（已删除）：184 900秒有主将／无主将122／64、67次调遣（35次补无主将前线、12次紧急）；190 600秒115／94、51次调遣（20次补无主将前线、4次紧急）。剩余缺口来自后方只有纯内政官、唯一将领已在其他无主将前线或关口、无合法友方道路，以及安静前线主动等待替补。未跑全量，未做真实浏览器验收。

2026-10-26（190刘焉独立科技树）：改`src/technologies.js`、`src/engine.js`、`src/app.js`并新增`tests/test-scenario-190-liuyan-tech.cjs`，复制4研究＋新增益州盐铁与东州募兵（州牧总揽改自冀州刺史，天府积谷改自河北积谷的容量效果）、3功业（益州全境／汉中归附／据险守境），不新增必填字段、不改v22与存储键。新回归覆盖树隔离（9对7、44对42）、改名与效果、六科技合计加成、天府积谷容量比、益州全境6→7、汉中归附（解盟攻占、800钱入成都、新立项102秒、重复攻占不刷新）、据险守境正负例、旧档清理与预览隔离；`test-scenario-190-gongsun-tech.cjs`、`test-scenario-190-faction-tech.cjs`、`test-scenario-190-mateng-tech.cjs`、`test-scenario-190.cjs`、`test-scenario-play.cjs`、`test-faction-tech-runtime.cjs`、`test-technology-catalogue.cjs`、`test-engine.cjs`117项、`test-faction-events-184.cjs`、`test-scenario-main-engine.cjs`、`test-battle-ui.cjs`15项、`test-scenario-184.cjs`、`test-scenario-war.cjs`通过；`test-ai-governance.cjs`仍有2项与本轮无关的旧夹具失败。190旁观seed 987654321 600秒逐60秒`validate`与JSON往返通过，刘焉自然触发益州全境与汉中归附。未跑全量，未做真实浏览器验收。

2026-10-26（190公孙瓒独立科技树）：只改`src/technologies.js`与`src/engine.js`并新增`tests/test-scenario-190-gongsun-tech.cjs`，复制6研究＋新增幽州突骑、4功业（幽州合众／白马破阵／燕北守成／河北一统），不新增持久化字段、不改v22与存储键。新回归覆盖树隔离（10对8、45对43）、幽州突骑速度/冲撞/军费、四项功业正负例、旧档清理与预览隔离；`test-scenario-190-faction-tech.cjs`、`test-scenario-190-mateng-tech.cjs`、`test-scenario-190.cjs`、`test-scenario-play.cjs`、`test-faction-tech-runtime.cjs`、`test-technology-catalogue.cjs`、`test-engine.cjs`117项、`test-faction-events-184.cjs`、`test-scenario-main-engine.cjs`、`test-battle-ui.cjs`15项、`test-scenario-184.cjs`、`test-scenario-war.cjs`通过。190旁观seed 987654321 600秒逐60秒`validate`与JSON往返通过，自然触发幽州合众与燕北守成。未跑全量，未做真实浏览器验收。

2026-10-26（AI出征主将资格）：只改`src/engine.js`两处治理者带兵豁免（`optimizeAiOfficers`、`aiExpeditionPlan`）为`aiOfficerRole(h).military>=75`并保留受伤治理者留守，不新增存档字段、不改v22与存储键。`test-ai-governance.cjs`23项（新增军事潜力口径回归）、`test-army-strategy.cjs`40项、`test-engine.cjs`117项、`test-scenario-main-engine.cjs`通过；改前固定种子无主将出征为184 73/187、190 118/224（其中因治理者豁免37/55），改后未复测。未跑全量，未做真实浏览器验收。

2026-10-26（灭国武将流亡）：只改`src/engine.js`并新增`tests/test-faction-exile.cjs`，新增可选`factionFall`/`exileFrom`/`exile`与`validateExiles`，不新增必填字段、不改v22与存储键。`test-faction-exile.cjs`7项（灭亡地点与全员排期、精确到期与招募报价、固定种子存读档等价、在外残将补排、仍有在外部队时不排期、城市易手后地点不变、非法字段拒绝）、`test-engine.cjs`117项、`test-army-strategy.cjs`40项、`test-ai-alliance.cjs`19项、`test-skill-yingshi.cjs`14项、`test-scenario-main-engine.cjs`、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-observer-mode.cjs`、`test-alliance.cjs`15项、`test-city-capacity.cjs`17项通过；`test-ai-governance.cjs`20/22，2项既有过期断言（长安—汉中96.97秒对`s.time<90`）失败，与本轮无关。旁观冒烟184 seed 777 1800秒、190 seed 777 1800秒，灭亡武将均在最后失守城现身或仍在600秒窗口内，逐60秒`validate`与JSON往返通过。未跑全量，未做真实浏览器验收。

2026-10-26（AI调遣第二步）：只改`src/engine.js`AI调遣段，新增`aiOfficerCooldown=90`与内存态冷却（抵达后计时、调回原城每期一次、四个出队点统一接入），不新增存档字段、不改v22与存储键。`test-ai-governance.cjs`22项（新增2项）、`test-station-ai.cjs`8项、`test-engine.cjs`117项、`test-army-strategy.cjs`40项、`test-ai-stationed.cjs`8项、`test-ai-opportunity-strike.cjs`8项、`test-ai-target-scoring.cjs`5项、`test-ai-alliance.cjs`19项、`test-scenario-main-engine.cjs`、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-scenario-play.cjs`、`test-battle-ui.cjs`15项、`test-observer-mode.cjs`通过。固定种子987654321旁观：184 900秒震荡21→9、调遣55→44、无统兵官秒786→580；190 600秒震荡8→6、调遣53→54、无统兵官秒3228→3342，敌人在途秒数769→1054待复测。未跑全量，未跑`test-skill-catalogue.cjs`，未做真实浏览器验收。

2026-10-26（AI调遣第一步）：只改`src/engine.js`AI调遣段（统兵官计数、承压集合、驻城/治理来源保护、换防放宽、释放分层与关口目标），不新增存档字段、不改v22与存储键。`test-ai-governance.cjs`20项（新增5项）、`test-station-ai.cjs`8项（新增1项）、`test-engine.cjs`117项、`test-army-strategy.cjs`40项、`test-ai-stationed.cjs`8项、`test-ai-opportunity-strike.cjs`8项、`test-ai-target-scoring.cjs`5项、`test-ai-alliance.cjs`19项、`test-scenario-main-engine.cjs`、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-scenario-play.cjs`、`test-battle-ui.cjs`15项、`test-observer-mode.cjs`通过。固定种子987654321旁观：184 900秒调走前线最后一名统兵官7→1、敌人已在途仍调走守将8→7、调入已有≥2名统兵官目标7→8、前线无统兵官城池·秒1827→786、震荡15→21；190 600秒分别为11→4、14→7、18→3、6594→3228、29→8。未跑全量，未跑`test-skill-catalogue.cjs`，未做真实浏览器验收。

2026-10-25（武将卡技能快照补齐四将）：只改`src/hero-library-data.js`，补齐周泰奋身卫主、陈宫犄角之势、高顺陷阵营/整甲厉兵、马腾镇抚西陲并按工作簿原文更新描述；运行时技能原本已实装（`skills.js`绑定齐全）。`test-hero-library.cjs`3项通过；工作簿逐将对比仅剩表头行差异。未跑全量，未做真实浏览器验收。

2026-10-25（多路围攻）：`engine.js`新增`CONFIG.multiRoadSiegeMinimum=150`、`multiRoadSiegeDamage=.05`、`multiRoadSiegeSupport=.1`与只读`multiRoadSiegeRoads`；`publicSupportBaseRate`攻城分支乘`1+10%×(X−1)`（两路0.44、三路0.48），tick攻城段在`combatHit`后放大对城伤害`1+5%×(X−1)`。路数只统计已抵达、未野战、敌对且≥150人的攻城队并按`from`去重；不新增存档字段、不改v22与存储键、不新增随机数消耗。`scenario-play.js`城市详情列出X与加成。`test-multi-road-siege.cjs`6项、`test-engine.cjs`117项、`test-army-strategy.cjs`40项、`test-scenario-main-engine.cjs`、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-scenario-play.cjs`、`test-battle-ui.cjs`15项、`test-ai-target-scoring.cjs`5项通过；旁观冒烟184 seed 777 1200秒2路围攻125帧、190 seed 777 600秒23帧，逐20～40秒`validate`通过。未跑全量，未做真实浏览器验收。

2026-10-25（AI运输扩编与前线备货）：`aiSupplyTransportLimit`改为`min(8,max(3,ceil(据点数/3)))`；`aiSupplyTransport`前线城粮草目标改为`max(2400, min(驻军,800)×2＋2400)`、钱目标为金库60%（后方45%）；运输队发车与到货日志只对玩家势力写入军情（道路失守仍全势力记录）。单队1600粮/1000钱、触发线400粮/200钱、保留底线、路线与存档v22/存储键均不变，运输仍只运粮钱，兵力调动仍受驻军上限约束。`test-supply-transport.cjs`8项、`test-engine.cjs`117项、`test-army-strategy.cjs`40项、`test-ai-governance.cjs`10项、`test-battle-ui.cjs`15项、`test-scenario-main-engine.cjs`14项、`test-scenario-184.cjs`8项、`test-scenario-190.cjs`、`test-observer-mode.cjs`、`test-scenario-play.cjs`通过。184旁观seed 777 1800秒运输队32→121支、运粮9372→116561；190旁观seed 777 900秒29→172支、13484→166305；逐60秒`validate`通过。未跑全量，未做真实浏览器验收。

2026-10-25（联合进攻名额与占优满编）：`engine.js`新增`factionStrength`/`factionDominant`与`CONFIG.aiParallelOperationCities=8`、`aiOverwhelmingRatio=1.5`，`aiOperationLimit`按据点数1/2/3/4伸缩（上限4），`aiExpedition`仅占优时整队满编，且占优时供兵城跳过民心下限（`rulerAllowsOffense`新增可选`ignoreSupport`，用于联合进攻、机会出击与试探）。不新增存档字段、不改v22与存储键。`test-army-strategy.cjs`40项、`test-engine.cjs`117项、`test-ai-governance.cjs`10项、`test-ai-opportunity-strike.cjs`8项、`test-ai-target-scoring.cjs`5项、`test-ai-stationed.cjs`8项、`test-ai-alliance.cjs`19项、`test-scenario-main-engine.cjs`14项、`test-scenario-play.cjs`、`test-battle-ui.cjs`15项、`test-scenario-184.cjs`8项、`test-scenario-190.cjs`通过。构造局：蓟民心0/驻939兵时改前900秒不落北平，改后140～142秒攻占；184旁观seed 777 1800秒逐60秒`validate`通过，北平期内由刘焉夺取。未跑全量，未做真实浏览器验收。

2026-10-25（胜势AI拒绝停战）：`engine.js`新增`CONFIG.aiDominantAllianceRatio=1.2`，`aiAllianceEvaluation`的`hot`改为“行动方仍在进攻（含集结军令）且对方同时进军、或行动方总实力≥对方1.2倍”；占优进攻方不再与被压制敌人缔约，弱势进攻方仍可求和。不新增存档字段、不改v22与存储键。`test-ai-alliance.cjs`改写1项、新增1项共19项通过；`test-faction-diplomacy.cjs`22项、`test-diplomacy-actions.cjs`14项、`test-alliance.cjs`15项、`test-scenario-alliances.cjs`、`test-han-coalition.cjs`2项、`test-engine.cjs`117项、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-scenario-play.cjs`、`test-scenario-main-engine.cjs`、`test-ai-governance.cjs`10项、`test-army-strategy.cjs`38项通过。南线复现（何进31城、孙坚仅建安、刘焉交趾）改前900秒建安未失守且盟约续约3次，改后600～700秒攻占；184旁观seed 777/12345与190旁观seed 777正常缔约，终局剩5/5/10势力，无联盟终局。未跑全量，未做真实浏览器验收。

2026-10-25（AI出兵拦截）：`engine.js`新增`aiInterceptColumns`与`recallSallies`，`aiDefensePlan`增加只读`staticReserve`（`reserve`数值不变），`aiRoadInterception`增加可选敌对过滤，`sallyHome`为可选存档字段并通过`validate`；AI段顺序为紧急增援→研究→运输→拦截→联合进攻/机会出击。`test-army-strategy.cjs`38项（4项新回归）、`test-engine.cjs`117项、`test-ai-governance.cjs`10项、`test-ai-opportunity-strike.cjs`8项、`test-ai-stationed.cjs`8项、`test-ai-target-scoring.cjs`5项、`test-station-ai.cjs`7项、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-scenario-main-engine.cjs`、`test-scenario-play.cjs`、`test-battle-ui.cjs`15项通过。184旁观seed 777/20261024各1800秒发起1/6次拦截、190 seed 777 1800秒2次，全部打成野战；每60秒`validate`与JSON往返通过，入城溢出0次；单次拦截计算约0.21毫秒/势力/轮。未跑全量，未做真实浏览器验收。

2026-10-25（持续交战好感衰减与AI战时禁盟）：`engine.js`新增`CONFIG.warAffinityLoss=2`、只读`armyPressuring`与30秒时钟上的`erodeWarAffinity`，并在`aiAllianceEvaluation`对双方同时进军返回`chance=0`、`reason='war'`；复用`nextBetrayalAt`，不新增存档字段、不改v22与存储键。`test-ai-alliance.cjs`新增2项共18项通过；`test-diplomacy-actions.cjs`14项、`test-faction-diplomacy.cjs`22项、`test-alliance.cjs`15项、`test-scenario-alliances.cjs`、`test-han-coalition.cjs`2项、`test-engine.cjs`117项、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-scenario-main-engine.cjs`、`test-army-strategy.cjs`38项、`test-ai-governance.cjs`10项、`test-scenario-play.cjs`、`test-battle-ui.cjs`15项、`test-status-effects.cjs`14项通过。荆襄三势力复现魏吴互攻60秒未结盟、未联盟终局、好感100→94/89；184旁观seed 777跑3600秒未以联盟结束，结束时0组有效盟约，双方同时进军期间新缔结盟约0次。未跑全量，未做真实浏览器验收。

2026-10-25（新野显示坐标校正）：玩家反馈宛—新野距离异常。`world-map.js`路距为62公里（平原道路、无渡河），与宛—襄阳130、新野—襄阳68自洽；问题在示意坐标，新野`y=850`导致该段约3.0像素/公里，高于相邻道路。按纬度把`xinye`的`y`改为806、x保持845，两段约2.28/2.19像素/公里。只改显示坐标，不动`geography`、地形、渡河、道路、行军时间、存档与版本。`test-world-map.cjs`30项、`test-scenario-play.cjs`、`test-battle-ui.cjs`15项、`test-scenario-184.cjs`、`test-scenario-190.cjs`通过；无头Chrome检查大地图近景。未跑全量。

2026-10-25（190马腾独立科技树）：`technologies.js`新增`factionTrees190.xiliang`（6研究＋3功业）与`factionTreeInfo190.xiliang`，`engine.js`补关陇归心/铁骑入关/羌胡归义三处授予，旧190档清理沿用`pruneCoalitionResearch`。新增`tests/test-scenario-190-mateng-tech.cjs`通过；`test-scenario-190-faction-tech.cjs`（选树断言改为马腾独立、公孙瓒仍回退）、`test-scenario-190.cjs`、`test-scenario-play.cjs`、`test-faction-tech-runtime.cjs`、`test-technology-catalogue.cjs`、`test-engine.cjs`117项、`test-faction-events-184.cjs`21项、`test-scenario-main-engine.cjs`、`test-scenario-war.cjs`、`test-battle-ui.cjs`15项通过。未跑全量，未做真实浏览器验收。

2026-10-25（城下解围野战）：`fieldBattles`新增城下战场，援军先与围城军野战再入城；不新增存档字段、不改v22与存储键。`test-army-strategy.cjs`新增回归并34项通过；`test-engine.cjs`117项、`test-scenario-main-engine.cjs`、`test-faction-events-184.cjs`21项、`test-scenario-184/190/play.cjs`、`test-battle-ui.cjs`15项、`test-city-capacity.cjs`17项通过。184旁观seed 987654321 600秒城下交战77对、逐60秒`validate`与存读档通过；190同种子600秒61对、入城溢出0次。未跑全量，未做真实浏览器验收。

2026-10-25（190董卓独立科技树）：`technologies.js`新增190专属表与选树函数，`engine.js`补场景门、限时/一次性功业结算、旧档清理与校验，`scenario-play.js`/`app.js`按剧本取目录与元数据；同步TECHNOLOGY、GAME_MECHANICS、DEVELOPMENT、README、更新日志。新增`test-scenario-190-faction-tech.cjs`通过；`test-scenario-190.cjs`、`test-scenario-play.cjs`、`test-faction-tech-runtime.cjs`、`test-technology-catalogue.cjs`、`test-engine.cjs`117项通过。未跑全量，未做真实浏览器验收。

2026-10-25（部队详情显示当前状态）：`scenario-play.js`在军势详情卡行程下方新增“当前状态”，显示命名状态、剩余秒数与护盾值，负面标签分色，无状态显示“无附加状态”；`engine.js`抽出只读`statusEntries`并保持`statusNames`原输出，`style.css`补标签样式。`test-scenario-play.cjs`新增有/无状态两条DOM断言；`test-status-effects.cjs`14项、`test-engine.cjs`117项、`test-battle-ui.cjs`15项、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-scenario-main-engine.cjs`及四个`statusNames`相关技能专项通过。未跑全量，未做真实浏览器验收。

2026-10-25（势力专属科技费用下调）：`technologies.js`把22项非兵种专属研究的粮草与金钱各降20%（耗时、效果、前置不变），兵种相关16项保持原价；`docs/TECHNOLOGY.md`三处费用表同步并新增费用段。按用户要求未运行任何测试，仅同步会因报价而失败的断言：`test-liuyan-runtime.cjs`（480/240/90与扣费）、`test-scenario-play.cjs`（何进480粮·240钱·90秒）、`test-technology-catalogue.cjs`（张角、丁原、刘焉、孙坚预览卡片）；`src/technologies.js`与相关测试文件均`node --check`通过，另用node打印全部专属研究报价核对。未做真实浏览器验收。

2026-10-25（通用粮草科技与184开局粮草）：只上调通用树10项粮草科技（井田7、梯田8、引水渠8、水车10、屯田10、均田13、代田法10、仓廪26、社仓17、河运10），通用树满研产粮57%→66%、粮仓容量40%→43%；八家势力专属科技保持原值。184全部19处所属据点初始粮草+200（黄巾13600、何进30800、全剧本60000），190与荆襄初始资源不变。存档v22、字段、费用与耗时均未改。按用户要求未运行任何测试，仅同步会因数值而失败的断言（`test-scenario-184.cjs`、`test-scenario-resources.cjs`、`test-scenario-war.cjs`、`test-research.cjs`、`test-commerce.cjs`、`test-tech-capacity.cjs`、`test-technology-catalogue.cjs`），改动文件均`node --check`通过；未做真实浏览器验收。

2026-10-25（黄巾开局加强、盟期1000秒与对何进倾向）：`scenario-184.js`六座黄巾城各+200兵（合计7800→9000），粮钱不变；七家官军开局互盟3600→1000秒，预览月数改按`duration/100`显示；`engine.js`新增永久`YELLOW_TURBAN_HAN_BIAS=1.2`，仅在`factionAttackWeight`对`yellowTurbans→hanCourt`生效（按科技档案判定，荆襄与190不变），不写存档、不改版本与随机序列。`test-scenario-184.cjs`、`test-scenario-resources.cjs`、`test-scenario-alliances.cjs`、`test-scenario-war.cjs`（新增倍率回归）、`test-scenario-play.cjs`、`test-scenario-main-engine.cjs`、`test-scenario-190.cjs`、`test-faction-diplomacy.cjs`22项、`test-han-coalition.cjs`2项、`test-engine.cjs`117项、`test-army-strategy.cjs`33项、`test-ai-target-scoring.cjs`5项、`test-ai-governance.cjs`10项、`test-faction-events-184.cjs`21项、`test-battle-ui.cjs`15项通过。8种子×3600秒固定名册A/B：改前5/8灭亡（中位死亡1235秒），改后6/8灭亡（中位1877秒），崩溃整体后移但仍多数灭亡；去掉1.2倍率的对照几乎相同。未跑全量，未做真实浏览器验收。

2026-10-25（AI研究粮草底线与全境受敌回退）：旁观黄巾时小势力与张角长期不研究，探针确认瓶颈是支付城留粮`max(1200, 驻军×2＋800)＋G`（千兵城约2800）而非金钱，其次是全部城市受敌时无可用拨款城。`aiResearch`改为保一次满编出兵的粮草`max(600, min(驻军,400)×2)`，`aiResearchHosts`在全部城市受敌时回退到无`critical`缺口的城市；不改存档字段、版本与随机序列。`test-ai-stationed.cjs`新增2项共8项通过，`test-research.cjs`21项、`test-ai-governance.cjs`10项、`test-ruler-personality.cjs`17项、`test-skill-capacity.cjs`16项、`test-engine.cjs`117项、`test-scenario-184.cjs`、`test-scenario-main-engine.cjs`、`test-ai-target-scoring.cjs`、`test-army-strategy.cjs`33项、`test-scenario-play.cjs`、`test-ai-opportunity-strike.cjs`8项、`test-station-ai.cjs`7项通过；184旁观三种子1800秒与190旁观600秒逐60秒`validate`通过，改后1200秒内八家全部立项，1800秒张角10、何进20～23。未跑全量，未做真实浏览器验收。

2026-10-24（全量复核与结算复用）：全量运行206个`test-*.cjs`，唯一失败`test-diplomacy-actions.cjs`源自2026-10-23联盟索引化在无`alliances`字段的最小外交状态上崩溃，属真实源码回归；已修为`state.alliances??EMPTY_ALLIANCES`后全量206/206通过（264秒，最慢`test-skill-catalogue.cjs` 103秒）。同轮复用容量与产出快照、`travel()`两级索引、军令武将索引；固定名册与种子`rngState=987654321`下400 tick完整状态SHA-1仍为184 `67fa8bfd…`、190 `89148efc…`。本机wall-clock A/B受负载影响波动大（14.76～28.28毫秒/tick），交错中位数显示190约−5%、184约−5%～10%，仅供参考。未做真实浏览器帧率验收。

2026-10-24（结算与AI规划去重）：固定名册与种子`rngState=987654321`下400 tick的184/190完整状态SHA-1与优化前一致（184 `67fa8bfd80e0915346e61328c3b5b3c360de1828`、190 `89148efcb611bf638cf7773eb1af35afd2df6eeb`）；600 tick基准三轮190为19.85/21.04/21.74毫秒、184为10.54/10.97/12.00毫秒。`test-engine.cjs`117项、`test-city-capacity.cjs`17项、`test-tech-capacity.cjs`7项、`test-commerce.cjs`10项、`test-research.cjs`21项、`test-skill-framework.cjs`17项、`test-skills.cjs`12项、`test-status-effects.cjs`14项、`test-ai-governance.cjs`10项、`test-army-strategy.cjs`33项、`test-ai-target-scoring.cjs`5项、`test-scenario-main-engine.cjs`、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-scenario-play.cjs`、`test-hero-skills.cjs`21项、`test-skill-21heroes.cjs`13项、`test-unit-composition.cjs`13项、`test-attachments.cjs`17项、`test-alliance.cjs`15项通过。未跑全量，未做真实浏览器帧率验收。

2026-10-24（长局审计与伤兵恢复口径）：开启AI的184旁观3种子×1200秒（每4 tick校验）、190旁观2种子×900秒（每20 tick校验）均无 `validate` 失败、无越权或越期研究、无负数钱粮兵；唯一问题是伤兵恢复说明仍写“由5%提高至6%”，与两项科技相加为12%不符，已统一为“提至6%（同类科技相加）”，`app.js`标签改为“伤兵恢复比例”，同步TECHNOLOGY/ARMY_COMPOSITION文档；`test-scenario-play.cjs` 补功业卡网格与宽幅卡断言。`test-research.cjs`21项、`test-technology-catalogue.cjs`13项、`test-scenario-play.cjs`、`test-scenario-184.cjs`、`test-scenario-190.cjs`通过。未跑全量，未做真实浏览器验收。

2026-10-24（功业事件横竖混排）：`scenario-play.js` 新增 `eventCard`，功业事件每三项首项宽幅横排、其余竖排；`style.css` 新增 `.scenario-event-grid`/`.scenario-event-card` 双列自适应样式，≤420px 宽幅卡改为堆叠。`test-scenario-play.cjs`、`test-scenario-184.cjs`、`test-scenario-190.cjs`通过；本地静态服务实测184何进战局宽幅卡336px、竖排卡164px交替。未跑全量。

2026-10-24（军法士气缺陷修复）：`moraleLossRate` 拆出 `combatMoraleLossRate`，军法只作用于交战自然士气流失，断粮扣点不变；伤兵恢复比例确认按同类科技加法累计，军医所与势力同类科技同时完成为12%。`test-research.cjs` 新增2项断言共21项通过；`test-engine.cjs`117项、`test-status-effects.cjs`14项、`test-skill-kuneryoumou.cjs`8项、`test-commerce.cjs`10项、`test-tech-capacity.cjs`7项、`test-technology-catalogue.cjs`20项、`test-faction-tech-runtime.cjs`、`test-camp-wounded.cjs`12项、`test-skill-capacity.cjs`16项、`test-scenario-main-engine.cjs`、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-battle-ui.cjs`15项通过。未跑全量，未做真实浏览器验收。

2026-10-24（通用科技扩充八项）：`technologies.js` 通用树增至35项，`engine.js` 补 `researchTime`、`marchSpeed`、`woundedRatio` 三条读取，`app.js` 补效果名与“个百分点”；`test-research.cjs`21项（含学宫仅影响新立项、军医所转化35→40、驿道行军×0.94及缺陷修复回归）、`test-technology-catalogue.cjs`20项、`test-commerce.cjs`10项（含河运后出兵粮草报价58）、`test-tech-capacity.cjs`7项（含社仓后粮仓9800）、`test-engine.cjs`117项、`test-army-strategy.cjs`33项、`test-scenario-main-engine.cjs`、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-scenario-war.cjs`、`test-scenario-play.cjs`、`test-battle-ui.cjs`15项通过。未跑全量，未做真实浏览器验收。

2026-10-24（旁观科技总览）：`scenario-play.js` 旁观分支新增各势力科技卡片、倒计时原地刷新与整块重绘判定，`style.css` 补对应样式；`test-scenario-play.cjs` 扩展旁观断言（全部势力卡片、`研习 1/31`、当前研究倒计时、功业、无研究按钮、完成后重绘）。`test-scenario-play.cjs`、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-scenario-war.cjs`、`test-scenario-main-engine.cjs`、`test-battle-ui.cjs`15项通过。未跑全量，未做真实浏览器验收。

2026-10-24（功业事件审计）：修复`dz_relief`把董卓过境部队误判为实际增援（快照只收最终目的地为该城的友军，排除撤回/溢出返程）；`han_jointSiege`的`siegeAttackers`只记录真正落在城市的攻击；`mt_gate`统计参战骑兵排除撤回与溢出返程；`gs_south`补黄巾关口不计回归。`test-faction-events-184.cjs`21项（新增过境增援回归，临时回退修复即失败）、`test-engine.cjs`117项、`test-scenario-184.cjs`、`test-scenario-main-engine.cjs`、`test-battle-ui.cjs`15项通过；184旁观`rngState=20261024`180秒逐30秒`validate`通过。未跑全量，未做真实浏览器验收。

2026-10-24（增援容量记账）：`aiDefendFronts` 的 `assigned` 改按全部在途友军统计目的地容量；`test-army-strategy.cjs` 新增“在途部队迟到也占用目的地容量”回归，33项通过（临时回退修复后该回归失败）。修复后190旁观900秒（seed 987654321）入城溢出日志为0、`validate` 与资源不变量通过（修复前同seed 1200秒10次/约1582兵、1800秒44次/约8157兵）；`test-ai-governance.cjs`10项、`test-ai-opportunity-strike.cjs`8项、`test-station-ai.cjs`7项、`test-city-capacity.cjs`17项、`test-scenario-main-engine.cjs`、`test-allied-passage.cjs`16项、`test-engine.cjs`117项通过。未跑全量，未做真实浏览器验收。

2026-10-24（功业事件审计与借道轨迹）：确认功业触发后经`renderMapResearch`在左上角`scenario-184-map-achievement`显示10游戏秒（含旁观模式），新增DOM断言；修复回转军令未清`transitTrail`的长局校验错误。`test-allied-passage.cjs`16项、`test-scenario-play.cjs`、`test-engine.cjs`117项、`test-alliance.cjs`15项、`test-army-strategy.cjs`32项、`test-ai-governance.cjs`10项、`test-scenario-main-engine.cjs`、`test-faction-events-184.cjs`9项、`test-hero-skills.cjs`21项、`test-skill-force-return.cjs`10项、`test-city-capacity.cjs`17项、`test-camp-wounded.cjs`12项通过；184旁观777/20261024各1800秒、190旁观777 900秒逐tick校验通过。未跑全量，未做真实浏览器验收。

2026-10-23（联盟查询索引）：固定名册种子987654321下荆襄1200 tick、184旁观600 tick、190旁观720 tick完整状态SHA-1与优化前逐项一致；190 39.44→29.34毫秒/tick、184 13.76→12.70。`test-engine.cjs`117项、`test-alliance.cjs`15项、`test-allied-passage.cjs`15项、`test-faction-diplomacy.cjs`22项、`test-han-coalition.cjs`2项、`test-diplomacy-actions.cjs`13项、`test-scenario-alliances.cjs`、`test-skill-diplomacy.cjs`16项、`test-ai-target-scoring.cjs`5项、`test-scenario-main-engine.cjs`、`test-army-strategy.cjs`32项通过。未跑全量，未做真实浏览器帧率验收。

2026-10-23（中立据点技能目标校验）：修复全国战局攻打无主据点后技能目标`[据点,null]`被`validateSkillEvents`拒绝、导致`save()`/读档报“交战目标记录无效”的问题；新增`test-scenario-main-engine.cjs`回归（孙坚攻无主广陵），`test-engine.cjs`117项、`test-skill-sunjian.cjs`8项、`perf-audit.cjs`通过。未跑全量，未做真实浏览器验收。

2026-10-23（技能计算性能）：`effects.js`规则行缓存与`engine.js`单tick来源池优化；固定名册/种子下184、190、荆襄完整状态SHA-1与优化前一致，1200 tick交错A/B三轮均更快（best 18.67→14.20毫秒/tick）。`test-engine.cjs`117项、`test-skills.cjs`12项、`test-skill-framework.cjs`17项、`test-status-effects.cjs`14项、`test-skill-contexts.cjs`15项、`test-skill-confirmed-conditions.cjs`19项、`test-skill-21heroes.cjs`13项、`test-skill-catalogue.cjs`326条/652情境、`test-scenario-main-engine.cjs`、`test-scenario-war.cjs`、`test-scenario-play.cjs`、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-battle-ui.cjs`15项、`test-world-map.cjs`30项、`test-alliance.cjs`14项、`test-ai-governance.cjs`10项、`test-army-strategy.cjs`32项、`test-ai-target-scoring.cjs`5项、`test-ai-stationed.cjs`6项、`test-station-ai.cjs`7项、`test-field-cast-ai.cjs`6项、`test-ai-opportunity-strike.cjs`8项、`test-city-capacity.cjs`17项、`test-unit-composition.cjs`13项、`test-camp-wounded.cjs`12项通过。未跑全量，未做真实浏览器帧率验收。

2026-10-23（190反董卓联盟）：新增`test-scenario-190.cjs`；`test-hero-appearances.cjs`、`test-hero-arrivals.cjs`、`test-ruler-personality.cjs`17项、`test-world-map.cjs`30项、`test-technology-catalogue.cjs`、`test-alliance.cjs`14项、`test-scenario-main-engine.cjs`13项、`test-scenario-play.cjs`、`test-scenario-184.cjs`、`test-scenario-war.cjs`、`test-battle-ui.cjs`15项通过。未跑全量，未做真实浏览器验收。

2026-10-23（AI目标价值与守备战评分）：新增`test-ai-target-scoring.cjs`5项；`test-ai-stationed.cjs`6项、`test-ai-opportunity-strike.cjs`8项、`test-army-strategy.cjs`32项、`test-ai-governance.cjs`10项、`test-engine.cjs`117项、`test-han-coalition.cjs`2项、`test-ruler-personality.cjs`17项、`test-station-ai.cjs`7项、`test-field-cast-ai.cjs`6项、`test-scenario-main-engine.cjs`13项、`test-scenario-play.cjs`、`test-alliance.cjs`14项通过。未跑全量，未做真实浏览器验收。

2026-10-23（AI研究调度与内政任命）：新增`test-ai-stationed.cjs`6项；`test-ai-governance.cjs`10项、`test-research.cjs`17项、`test-commerce.cjs`10项、`test-ruler-personality.cjs`17项、`test-skill-capacity.cjs`16项、`test-skill-xuancao.cjs`8项、`test-skill-weizheng.cjs`7项、`test-scenario-main-engine.cjs`13项、`test-army-strategy.cjs`32项、`test-money.cjs`16项、`test-liuyan-runtime.cjs`8项、`test-skill-governance-network.cjs`20项通过。未跑全量，未做真实浏览器验收。

2026-10-23（河流样式）：`src/world-map-art.js`、`src/style.css`重绘共用河流层：主河道暗岸＋渐变水色＋水纹图案，支流三层细流，黄河/长江/汉水独立河名样式并移动长江名避开江陵城名；河流几何、渡河、道路、行军、玩法与存档不变。验证：`test-world-map.cjs`30项、`test-scenario-play.cjs`、`test-battle-ui.cjs`15项通过；无头Chrome检查总览与近景，未跑全量，未做多设备视觉验收。

2026-10-23（城池标记样式）：`src/atlas.js`、`src/scenario-play.js`、`src/style.css`统一城池/关口外观：径向渐变光晕与地面落影（不使用CSS滤镜）、墙基阴影、大城旗标、默认隐藏的圆环（悬停/选中/相邻/起点/目标时显示）、黄巾势力方形印记、中立灰褐圆环及带描边的城名；城池坐标、道路、行军、玩法与存档v22不变。验证：两文件`node --check`；`test-world-map.cjs`30项、`test-scenario-play.cjs`、`test-battle-ui.cjs`15项通过；无头Chrome检查总览、近景与黄巾选中态，未跑全量，未做多设备视觉验收。

2026-10-23（山东结构）：山东段补出莱州湾、东端海岬与圆润岸线；`world-map-art.js`在半岛内新增泰山、沂蒙示意山丘和地名，并把他处渤海小岛链移到海岬以北。仅共用底图，不改城池坐标、道路、行军或存档。`test-world-map.cjs`新增莱州湾海陆点、北海离岸及地名断言，30项通过；`test-scenario-play.cjs`、`test-battle-ui.cjs`15项通过。无头 Chrome 总览与山东近景截图检查；未跑全量，未做多设备视觉验收。

2026-10-23（地图东南海岸与小岛）：`world-map.js`重绘东岸杭州湾及南岸珠江口、雷州半岛、北部湾；`world-map-art.js`增加两层浅海描边与渤海、东海、珠江口七座示意小岛。仅共用底图绘制，不改城池坐标、道路、行军、存档或版本。`test-world-map.cjs`新增两组海陆点与图标离岸断言，29项通过；`test-scenario-play.cjs`、`test-battle-ui.cjs`15项通过。应用内浏览器在136%总览及杭州湾、珠江口、渤海近景截图检查；未跑全量，未做多设备视觉验收。

2026-10-23（攻城基础耐久1.6）：`CONFIG.siegeWearPerRound`由1.8改为1.6；公式、K队加成、守方修正与结算顺序不变，无存档字段或版本变化。同步README、GAME_MECHANICS、DEVELOPMENT参数表、技能决策/框架文档及`data/skill-specifications.json`现值，页面说明两处同步；另把页面说明中普通攻击400/500/600/700人的旧基础值改为乘0.85后的8.5/9.775/11.475/13.6。验证：`test-engine.cjs`117项、`test-skill-lijue.cjs`4项、`test-skill-siege-council.cjs`9项、`test-skill-departure.cjs`12项、`test-skill-capacity.cjs`16项、`test-status-effects.cjs`14项、`test-skill-confirmed-conditions.cjs`19项、`test-skill-contexts.cjs`15项、`test-battle-ui.cjs`15项通过；未跑全量，未做真实浏览器验收。

2026-10-23（玩法文案与文档对齐）：`index.html` 招募令改为70秒；`src/app.js` 玩法说明按当前实现改写带兵上限、移速、产出/税收/征兵倍率、伤害与减伤、暴击、科技费用、人物计数及黄巾与势力科技状态，删除两处已失效的运行时`replaceAll`补丁；`CITY_BALANCE.md`删除过期驻扎产出示例，`GAME_MECHANICS.md`改掉势力专属“只读预览”旧说法。验证：`src/app.js`语法检查通过，`test-battle-ui.cjs`15项、`test-scenario-play.cjs`、`test-world-map.cjs`27项通过；未跑全量，未做真实浏览器验收。

2026-10-22（测试与文档同步现行版本）：38个此前失败的测试文件按当前实现更新（0.85伤害节奏、0.75/0.9/0.67生产倍率、6公里/游戏秒移速、5秒城内士气恢复、70秒招募令、120人AI试探、v22兵种字段及validate改编非运行时配属兵），未放宽正式规则。同步8条循环技能冷却与规格/决策文档，修正各文档当前参数及页面内说明；技能计数统一为237人326条，README/机制文档伤害示例改为乘0.85后的8.5/9.775/11.475/13.6，历史日期条目保持原样。全量201个`test-*.cjs`全部通过、0失败；`test-skill-catalogue.cjs`复跑326条全接入、652个情境通过；`report-skill-progress.cjs`仍为326/326；页面文案修改后`test-battle-ui.cjs`、`test-scenario-play.cjs`复跑通过。未做真实浏览器验收。

2026-10-22（目录整理）：源码→`src/`、测试→`tests/`、工具→`tools/`、数据→`data/`、设计文档→`docs/`，index.html 与全部 require/readFileSync/工具相对路径同步更新；整目录备份见上级目录`小游戏-backup-20261022.tar.gz`。全量201个测试文件163通过、38失败，失败清单与备份逐一比对一致，均为既有玩法断言漂移，整理零回归；详见 docs/DEVELOPMENT.md 同日条目。

2026-10-22（AI机会出击）：`test-ai-opportunity-strike.cjs`6项通过（含君主侵略性掷骰通过与失败两条）；`test-army-strategy.cjs`31项、`test-ai-governance.cjs`10项、`test-scenario-main-engine.cjs`、`test-scenario-play.cjs`、`test-station-ai.cjs`7项、`test-field-cast-ai.cjs`5项、`test-skill-21heroes.cjs`13项通过；`test-engine.cjs`99项通过、18项既有旧断言失败（与本批无关）。未跑全量，未做真实浏览器验收。

2026-10-22（21名新武将技能实装）：`test-skill-21heroes.cjs`13项通过（覆盖全部26条技能）；`test-skills.cjs`、`test-skill-framework.cjs`、`test-status-effects.cjs`、`test-scenario-184.cjs`12项、`test-scenario-main-engine.cjs`13项、`test-hero-library.cjs`3项通过；`SKILL_SPECIFICATIONS.md`统计段已由`report-skill-progress.cjs --write`刷新为326/326。未跑全量，未做真实浏览器验收。

2026-10-22（AI技能攻防决策）：新增`test-station-ai.cjs`7项与`test-field-cast-ai.cjs`5项通过；`test-ai-governance.cjs`10项、`test-army-strategy.cjs`31项、`test-skill-road-cast.cjs`8项、`test-skill-choice.cjs`12项通过；`test-engine.cjs`99项通过、18项既有旧断言失败（伤害曲线、节奏、招募令、道路、士气等），与本批无关。未跑全量，未做真实浏览器验收。

2026-10-22（21名武将目录扩充）：专项通过，包括`test-hero-appearances.cjs`、`test-hero-arrivals.cjs`、`test-scenario-184.cjs`、`test-scenario-main-engine.cjs`、`test-relationships.cjs`（237人×45君主）、`test-hero-library.cjs`与`test-skill-annual-growth.cjs`。`test-scenario-war.cjs`仍失败于既有“15秒后应进入field”断言，`test-engine.cjs`99项通过、18项既有旧断言失败；均与本批无关。未跑全量，未做真实浏览器验收。

2026-10-19：黄巾主引擎迁移的相关专项与修改文件语法检查通过；新增12项全国主引擎回归，80游戏秒全国AI仿真及浏览器技能/研究/出兵/驻扎验收通过。未重跑全量；下述全量记录仍是2026-10-18历史基线。

## 验证基线

2026-10-22：`tests/`下201个`test-*.cjs`全量运行全部通过、0失败；`tools/report-skill-progress.cjs`为326/326。未做真实浏览器验收。

2026-10-18：根目录 207 个 `.js` / `.cjs` 已通过 `node --check`；187 个 `test-*.cjs` 全部通过。`test-skill-tonghao.cjs` 的旧断言已同步当前 150 秒盟期及单向好感对基础概率的影响，仍严格验证通好额外增加 10＋5 个百分点；未修改玩法实现。本次没有完成真实浏览器视觉与交互验收。

## 脚本和清理边界

- `tests/test-*.cjs` 是回归资产，不因数量多而删除；`tests/testing-fixtures.cjs` 被大量测试复用。
- `tools/report-skill-progress.cjs`、`tools/report-skill-decisions.cjs`、`tools/export-relationships.cjs` 是报告或 Markdown 生成器。
- `tools/simulate-whitehorse.cjs` 是只读的 preview 平衡实验，不修改游戏状态。
- `outputs/` 和 `data/` 下 XLSX 是人工参考快照，不是构建产物；未经明确确认不得删除。
- 当前目录不是 Git 仓库，没有提交历史可恢复误删内容。只有同时满足“不被源码、测试或文档引用”“不是人工数据”“已被替代或无法适配当前机制”才可清理。

本次已删除 `benchmark-pace.cjs`：它只适配已经废弃的平方根伤害源码，当前运行会直接报错，且未被代码或文档引用。其他脚本都有明确用途，保留。

## 交付要求

说明改了什么、为何改、运行了哪些测试、是否做过真实浏览器检查、仍有哪些限制。不要把 DOM 测试写成视觉验收，也不要把尚属 preview 的专属科技或兵种写成已实装。

## 协作偏好

- 回复简要：一句话结论＋几条要点＋关键文件；不堆大表格和标题。
- 验证按改动只跑相关 `test-*.cjs` 专项，**不默认跑全量**（全量约 9 分钟，`test-skill-catalogue.cjs` 单文件约 5 分钟）；改动最小化、省 token。
- 不擅自改荆襄试玩名单、数值、可玩范围；黄巾全国战局与荆襄存档分离，全国地图浏览页仍是预览。
- 同内容技能已装到用户级 `~/.codex/skills/sanguo-demo-dev/`，任意对话自动生效。
