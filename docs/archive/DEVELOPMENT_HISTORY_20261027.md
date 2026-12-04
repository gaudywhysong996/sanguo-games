# 开发交接：三国 · 山河试局

## 2026-10-27：苍天已死新增普攻+10%，征兵55%、产粮50%、税收20%

需求：给黄巾功业“苍天已死”增加一个效果——势力出兵普攻伤害+10%，同时征兵与征粮各加10个百分点、税收加5个百分点，窗口时间不变。

实现：只改`src/technologies.js`的`yt_deadSky.windowEffects`，由`{duration:220,effects:{recruit:.45,grain:.4,money:.15}}`改为`{duration:220,effects:{recruit:.55,grain:.5,money:.2,attack:.1}}`，`description`/`details`文案同步为55%／50%／20%／普攻+10%，并说明到期五项效果同时消失、普攻只作用于普通攻击且不提高技能直接伤害、冲撞与城防损耗。引擎零改动：`attack`是既有`windowEffects`→`technologyBonus`通道，普通攻击在`engine.js:870`以`1+technologyBonus(s,owner,'attack')`乘入，与并吞关东、羌胡归义、白马破阵、破军斩将同一路径。窗口长度、`acquisition:'event'`、`trigger.type:'scenarioStart'`、0粮0钱0秒、对何进×2与其他有主势力×0.5均不变；不新增存档字段、不改v22与存储键，数值不落盘，旧档已完成的功业在剩余窗口内直接按新值结算。

断言同步：`tests/test-scenario-184-deadsky.cjs`目录`deepEqual`改为新四效果，产能倍率×1.55／×1.5／×1.2，并在同一用例内补`technologyBonus(w,'张角','attack')===.1`、219秒仍生效与220秒归零两处断言（未新增用例）。实测`test-scenario-184-deadsky.cjs`7项、`test-technology-catalogue.cjs`、`test-faction-events-184.cjs`21项、`test-scenario-play.cjs`、`test-scenario-184.cjs`退出码0；未跑全量，未做真实浏览器验收，未做新数值的固定种子长局对照。

## 2026-10-26：税收规模基准下调0.1与基础税收倍率改为0.72

需求：玩家先要求“初始数值整体减0.1”，随后明确“基础税率改成乘0.72”，两步均只调数值。前者理解为小/中/大城规模税收基准各降0.1。

实现：

- `src/world-map.js`的`moneyBase`由`{small:.8,medium:1.2,large:1.8,pass:0}`改为`{small:.7,medium:1.1,large:1.7,pass:0}`；逐城`moneyRate`仍按`Number((moneyBase[size]*wealthFactor).toFixed(2))`派生，富裕系数、`docs/MONEY_BALANCE.md`的设定依据与关口0产出均不变。
- `src/engine.js`的`CONFIG.moneyProductionPace`由`.67`改为`.72`；`moneyProduction`公式、民心分段、政治加成、交界产出系数、科技税收、`levy`×0.8、固定额外产出与金库上限均未改。
- 净效果（未计民心、政治、科技、交战）：小城0.70×0.72=0.504钱/秒（原0.536）、中城0.792（原0.804）、大城1.224（原1.206）。示例城市：成都2.55×0.72≈1.84钱/秒、洛阳2.46×0.72≈1.77、江陵2.29×0.72≈1.65。
- 存档仍v22，三个存储键不变，无新增字段，不改变初始金钱（每兵0.5，向上取50）与入城补钱（每人2）。

同步：`README.md`、`docs/GAME_MECHANICS.md`、`docs/CITY_BALANCE.md`、`docs/MONEY_BALANCE.md`（新增历史说明并逐城重算46城基础钱/分钟/月）、`docs/TECHNOLOGY.md`、`docs/SKILL_FRAMEWORK_DESIGN.md`、`src/app.js`页面玩法说明；`tests/test-money.cjs`、`tests/test-commerce.cjs`、`tests/test-engine.cjs`中硬编码的`.67`字面量改为`.72`（其余测试按`moneyRate`动态派生，不需改）。按玩家要求未运行任何测试，未做真实浏览器验收。

## 2026-10-26：苍天已死三项各+5、窗口延长至220秒、其他势力进攻意愿改为×0.5

需求：在上一条基础上“征兵、产粮、税收再各加5%，持续时间多20s，对其他势力的进攻意向修正成×0.5”。

- `src/technologies.js`：`yt_deadSky.windowEffects` 改为 `{duration:220,effects:{recruit:.45,grain:.4,money:.15}}`，`description`／`details` 文案同步为“220游戏秒内征兵45%、产粮40%、税收15%”“对其他势力发动攻势的意愿降至五成”。`acquisition:'event'`、`trigger.type:'scenarioStart'`、0粮0钱0秒、无前置均不变。
- `src/engine.js`：只改 `aiOffenseChance`（约1270行）的窗口乘区字面量 `?2:.7`→`?2:.5`，并同步上方注释。窗口长度与到期完全由目录驱动——`eventWindow` 读 `windowEffects.duration`＋`research[owner].eventAt[id]`，正式攻势的何进方向候选救援（约4518行）同样调用 `eventWindow`，因此220秒在两处自动生效，不需要第二处改动。
- 数值通道不变：三项产出仍走 `technologyBonus(s,owner,'recruit'|'grain'|'money')`→`recruitmentRate`／`grainProduction`／`moneyProduction`，同类加成加法累计；何进方向×2（封顶1）、无主据点与 `target` 为空不修正、反黄巾联盟×1.5可叠乘、`factionAttackWeight` 的永久1.2权重、集结兵力门槛与行军战斗数值全部不变。不新增随机数消耗点。
- 存档：效果数值与窗口长度都不落盘，存档只记科技ID与开窗时刻 `eventAt`，所以已建184旧档在剩余窗口内直接按新值与新长度结算，无需迁移；不新增字段、不改 v22 与三个存储键。
- 断言同步：`tests/test-scenario-184-deadsky.cjs` 目录 `deepEqual(windowEffects)`、`recruitmentRate×1.45`／`grainProduction×1.4`／`moneyProduction×1.15`、边界改为219仍在窗口／220到期、`aiOffenseChance(其他势力)＝base×0.5`，两条用例标题同步。`test-faction-events-184.cjs` 的“四方响应”剔除 `yt_deadSky` 后仍按 `base×1.06` 断言（规则未放宽）。
- 并发会话提示：本轮改动曾被另一会话按更早的引擎/科技快照回滚过一次，因此最终值是按累计需求（45/40/15、220、×0.5）重新落盘，而不是对回滚后的基线做差量；提交前须以 `grep` 复核磁盘现值。
- 验证：`tests/test-scenario-184-deadsky.cjs` 7项、`test-faction-events-184.cjs` 21项、`test-technology-catalogue.cjs`、`test-research.cjs` 21项、`test-scenario-resources.cjs`、`test-scenario-184.cjs`、`test-scenario-war.cjs`、`test-scenario-play.cjs` 退出码0；`src/technologies.js`、`src/engine.js`、`src/app.js` `node --check` 通过。未跑全量，未做真实浏览器验收，未做新数值对184旁观局张角存续时长的固定种子对照。

## 2026-10-26：苍天已死征兵+40%、产粮+35%

需求：给张角的“苍天已死”征兵速度加5个百分点、征粮速度加5个百分点（税收不变）。

- `src/technologies.js`：`yt_deadSky` 的 `windowEffects.effects` 改为 `{recruit:.4,grain:.35,money:.1}`，`description` 文案同步为“征兵速度提高40%、基础产粮提高35%、税收提高10%”。窗口 `duration:200`、`acquisition:'event'`、`trigger.type:'scenarioStart'`、费用与前置均不变。
- 引擎无改动：三项加成继续走既有 `windowEffects`→`technologyBonus(s,owner,'recruit'|'grain'|'money')` 乘区（`recruitmentRate`/`grainProduction`/`moneyProduction`），`eventWindow` 与 `aiOffenseChance` 的×2／×0.7 门控不变，不新增随机数消耗点。
- 存档：科技效果值不落盘，存档只记完成的科技ID与 `eventAt`，因此旧184档在剩余窗口内自动按新值结算，无需迁移；不新增字段、不改 v22 与三个存储键。同类加成仍按加法累计。
- 断言同步：`tests/test-scenario-184-deadsky.cjs` 目录 `deepEqual(windowEffects)` 与用例标题、`recruitmentRate×1.4`、`grainProduction×1.35`（税收×1.1与到期检查不变）。`test-faction-events-184.cjs` 的“四方响应”用例本就同时剔除 `yt_deadSky`，不受影响。
- 同批改写该用例的一处过期夹具：它按 `completed.filter(...)` 剔除 `yt_heaven`/`yt_deadSky` 却留下 `eventAt` 对应键，现行 `validateResearch`（engine.js:312）要求 `eventAt` 每项都在 `completed` 中，用例末尾的 `E.validate` 因此抛“功业时间记录无效”。现剔除时一并 `delete eventAt[id]`，未放宽任何校验规则；该失败与本轮数值无关（引擎只按科技ID判定，不读效果数值），`test-faction-events-184.cjs` 现21项退出码0。
- 文案同步：`README.md`、`docs/GAME_MECHANICS.md`、`docs/TECHNOLOGY.md`（表与新段）、`src/app.js` 玩法说明、`更新日志.md`、`agents.md`。

验证：`node --check` 通过；`test-scenario-184-deadsky.cjs` 7项退出码0。未跑全量，未做真实浏览器验收，未做新数值对旁观局张角存续时长的固定种子对照。

## 2026-10-26：黄巾剧本张角六城开局粮草各+300

需求：调一下基础城市数值，黄巾剧本张角势力的初始城市开局粮草各加 300，且不能溢出粮仓。

- `src/scenario-184.js`：`initialResources` 中张角六城改值南皮2600→2900、平原2000→2300、濮阳2400→2700、小沛1800→2100、许昌2600→2900、汝南2200→2500（黄巾合计13600→15400，全剧本60000→61800）；兵力、金钱及其余七家与虎牢/函谷/潼关不变。`resourceNotes.张角`的“多200粮草”更正为“多500粮草”（相对初版方案累计）。
- 容量核对：小城粮仓5000、中城6000、大城7000，六城新值最大2900，全部在基础容量内，`test-scenario-resources.cjs`的逐城 `grain<=storage[size]` 断言天然覆盖“不溢出”，无需额外钳制；`grain<2×troops`（征兵粮草门槛＝`c.grain/CONFIG.grainPerSoldier`，grainPerSoldier=2）在加粮后仍成立，因此开局征兵速率仍为0，属数值余量而非机制改动。
- 存档：不新增字段、不改 v22 与三个存储键；已有黄巾旧档沿用存档内库存，不回溯补粮；190 与荆襄初始资源不变。
- 断言同步：`test-scenario-resources.cjs`（张角合计15400）、`test-scenario-184.cjs`（预览合计字符串）、`test-scenario-war.cjs`（南皮2900）。文档同步 `docs/CITY_BALANCE.md` 逐城表与新段、`更新日志.md`、`agents.md`。

验证：`node --check` 通过；`test-scenario-resources.cjs`、`test-scenario-184.cjs`、`test-scenario-war.cjs`、`test-scenario-play.cjs`、`test-scenario-184-deadsky.cjs` 退出码 0。未跑全量，未做真实浏览器验收。

## 2026-10-26：修复苍天已死窗口内不主动打何进

旁观局反馈张角似乎不出兵、与何进不交战。复现区分了两件事：当前 B2 引擎在184旁观固定种子中一直有出兵，未复现“完全不派兵”；但 seed 777 的前400秒张角没有一支部队指向何进。开局第9秒陈留、邺都满足正式攻势兵力门槛，候选评分却只有约0.83、0.61，附近中立城最高5.47，原30%高分候选截断先排除了何进，随后`aiOffenseChance`的×2根本没有机会执行。

`src/engine.js`保留原评分、兵力门槛及概率门控，只在`yt_deadSky`的200秒窗口且存在可行方案时，把评分最高的何进方向补入正式攻势候选，并使何进方向的合计抽选权重至少等于其他方向（50%下限）；正常候选、机会出击和窗口到期后的规则不变。不修改`factionAttackWeight`中永久1.2倾向，不增存档字段或版本。新增`test-scenario-184-deadsky.cjs`旁观 seed 777 对照：第9秒有功业时对陈留集结、无功业时先进攻中立宛城；第60秒陈留守军与城防均已受损，确认实际交战，JSON往返校验通过。固定种子777／12345／987654321各推进200秒，张角均有出兵，分别有3／1／4支新部队指向何进；其中12345的1支为机会出击。`test-scenario-184-deadsky`7项、`test-ai-officer-priority`11项、`test-scenario-war`、`test-army-strategy`40项通过。尚未拿到用户那局的存档和时间点，无法解释该局所见的“完全不派兵”；如果仍可复现需用原存档追查。

## 2026-10-26：184张角开局功业“苍天已死”

需求：给黄巾剧本张角加一条开局自动完成的功业，200游戏秒内征兵+35%、募粮+30%、税收+10%，同期对何进的进攻欲望×2、对其他势力的出兵意愿×0.7，到期全部消失。

- `src/technologies.js`：`factionTrees.yellowTurbans`在`yt_mutualAid`之后新增`yt_deadSky`（`acquisition:'event'`、`trigger.type:'scenarioStart'`、0粮0钱0秒、`effects:{}`、`windowEffects:{duration:200,effects:{recruit:.35,grain:.3,money:.1}}`）。张角树9→10项，`forFaction(yellowTurbans)`44→45项；190各树不含该功业。
- `src/engine.js`：新增只读`eventWindow(s,owner,id)`（`factionWindow`之后），按目录里的`windowEffects.duration`与`research[owner].eventAt[id`判断窗口是否仍在，避免窗口长度散落在代码里。`createWorldGame`在建局阶段（`initialResearch`／年度成长之后）对全部势力执行`eventTechActive`＋`awardEventTech`，使窗口从`s.time===0`起算而不是等首轮AI；旧档不追溯补发。
- 三项产出直接复用既有乘区：`recruitmentRate`→`'recruit'`、`grainProduction`→`'grain'`、`moneyProduction`→`'money'`，未新增读取点。
- 进攻意愿改在真正的概率门`aiOffenseChance(s,owner,target)`：目标有归属且窗口内时，按`s.factionTechnologyProfiles[target.owner]==='hanCourt'`决定×2或×0.7，无主据点与`null`目标不修正，最后仍`Math.min(1,…)`，与反黄巾联盟×1.5相乘后封顶。没有改`factionAttackWeight`／`offenseTargetBias`——那里只是候选目标的相对权重且已归一化，统一×0.7等于无效改动，也会破坏`test-scenario-war.cjs`对1.2倾向的断言。
- 不新增必填存档字段（`eventAt`是既有的可选映射）、不改v22与三个存储键、不新增随机数消耗点；`validateResearch`对`eventAt`的既有校验与`pruneCoalitionResearch`的当前树白名单都自动覆盖，无需改校验。

验证：新增`tests/test-scenario-184-deadsky.cjs`6项（目录形状；开局自动完成＋`eventAt.yt_deadSky===0`＋军情＋`researchQuote`拒绝＋validate往返；产出1.35／1.3／1.1与200秒整点到期；`aiOffenseChance`何进1／公孙瓒0.67025／无主与`null`0.9575／到期恢复／何进自身不受影响；`factionAttackWeight`1.2倾向不变；旧档不补发且190／荆襄不受影响），全部通过。同步三处既有断言：`test-technology-catalogue.cjs`（44→45两处）、`test-scenario-play.cjs`（旁观功业计数`功业 2`＋苍天已死）、`test-faction-events-184.cjs`的“四方响应”用例——征兵科技加成是同类加法累计（`.35+.06`／`.35`＝1.044而非1.06），该用例改为同时剔除`yt_deadSky`后仍按1.06断言，规则本身未放宽。其余回归通过：`test-engine.cjs`117项、`test-faction-events-184.cjs`20项、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-scenario-main-engine.cjs`、`test-scenario-war.cjs`、`test-scenario-play.cjs`、`test-battle-ui.cjs`15项、`test-observer-mode.cjs`、`test-faction-tech-runtime.cjs`、`test-research.cjs`21项、`test-army-strategy.cjs`40项、`test-ai-alliance.cjs`22项、`test-ruler-personality.cjs`；`test-money.cjs`15/16，唯一失败`0.59 != 0.6`是同日税收基准批次的既有静态断言漂移（`src/world-map.js` 16:18、`tests/test-money.cjs` 16:24，均早于本轮数小时），与本次改动无关，未修改。未跑全量，未做真实浏览器验收；200秒窗口对AI实际出兵节奏的影响未做固定种子长局统计。

## 2026-10-26：AI 行为优化 B0（诊断工具、固定种子基线、A01 集结军令禁盟）

需求：接手 `docs/AI_BEHAVIOR_OPTIMIZATION_PLAN.md`，本轮只做 B0——建立默认不影响战局的可复用 AI 行为诊断工具、保存 184／190／荆襄固定种子基线，并修复 A01（外交势力 ID 与军令目标城市 ID 混比）。其他 AI 策略、数值、v22 与存储键不变。

源码确认的缺陷与修改：

- `src/engine.js:1131`新增只读`armyOrderedAgainst(s,from,to)`：遍历`from`势力仍存活、未撤离、未驻扎、未溢出返程且带`operation`的部队，按`city(s,a.operation.target)?.owner===to`判断军令当前指向。`aiAllianceEvaluation`（`engine.js:1368`）的`pressing`改为`armyPressuring(...)||armyOrderedAgainst(...)`。原写法把城市ID与势力ID直接比较，且`armyPressuring`排除`armyGathering`，导致全部兵力仍在集结点等待时优势禁盟失效。
- 只改 AI 意愿：`erodeWarAffinity`（好感衰减仍按抵达压力的`armyPressuring`）与玩家出使／接受接口不变，`docs/GAME_MECHANICS.md`第418行既有描述（"或以对方据点为目标的集结军令"）由本轮起才真正成立，文档无需改写。不新增存档字段、不改`CONFIG`数值、v22 与三个存储键，不新增随机数消耗点。

新增工具（不改玩法、不写战局）：

- `tools/audit-ai-behavior.cjs`：`--scenario 184|190|jingxiang --mode observer|player --seeds a,b --seconds N [--out dir] [--label]`，按`dt=0.25`推进，tick 后用公共只读接口（`localHeroes`／`aiOfficerRole`／`armyDestination`／`aiProjectedAttackRequirement`／`cityGovernor`／`linked`／`isPass`）差分状态。计数覆盖出征（含无将原因码`no_eligible_leader`／`governor_retained_only_leader`／`eligible_leader_not_assigned`）、调遣（任务分桶／调走后无统兵官／300秒往返）、城池·秒（关口与城市 × 承压／前线／后方 × 无将／单将／多将）、联合进攻、运输、研究、结盟、城市易手、每60秒存档往返校验与 tick 耗时；输出 JSON＋`.md`摘要＋`index-*.json`（四份源码哈希）。190 与 184 分别走`scenario-war.js`的`forScenario(...)`适配层，`tick`与`validate`都用同一 `api`。
- `tools/compare-ai-behavior.cjs`：比较同场景／种子／模式两份报告的计数差、统兵官覆盖与终局，`summary.realSeconds`与`tickCostMs`不参与差异表（本机噪声）。
- 工具内两处口径修正：调遣识别改为按目的城市而非整条 route（每段走完引擎重建剩余路线，见`engine.js:559`，按 route 记账会把同一道命令数两次）；战役需求对无主／中立据点同样报价（原先只给有主目标算，导致"达需求"计数恒为0）。

实测结果（`outputs/ai-audit/B0-20261026/`，engine 哈希`4307a61f88afb235…`，Node v24.18.0，全部报告`validationErrors=0`、玩家模式`playerInitiated=0`）：

|运行|出征（无将）|无将主因|调遣（后／前线／关／承压）|战役开／占城／取消／达需求|300秒内往返|
|---|---|---|---|---|---|
|184 observer seed 777 900s|174（65）|全部`no_eligible_leader`|62（46／14／2／0）|47／24／19／11|17|
|184 observer seed 12345 900s|169（68）|67`no_eligible_leader`＋1`governor_retained_only_leader`|57（37／19／0／1）|44／26／19／11|12|
|184 observer seed 987654321 900s|190（80）|78`no_eligible_leader`＋2`governor_retained_only_leader`|65（42／22／1／0）|51／27／20／11|12|
|190 observer seed 777 600s|247（113）|112＋1|77（50／19／7／1）|54／25／20／13|9|
|190 observer seed 987654321 600s|236（116）|全部|65（48／10／7／0）|56／25／21／15|7|
|荆襄 observer seed 777 600s|34（21）|20＋1|3（3／0／0／0）|7／1／4／0|0|

荆襄 600 秒出现`city.rear.noCommander` 4839.5 城池·秒，184／190 的最大缺口集中在`pass.rear.noCommander`（3112／4158／4284 秒）与`city.rear.oneCommander`；A01 修复前 190 的基线在 120 秒短局未出现新增禁盟行为差异，说明该缺陷在固定种子短局里未被触发（属外部条件缺口，不是修复无效）。

实际执行：`node --check`（两份工具）；`tests/test-ai-alliance.cjs` 22 项、`test-ai-governance.cjs` 27 项、`test-army-strategy.cjs` 40 项、`test-engine.cjs` 117 项、`test-station-ai.cjs` 8 项、`test-ai-stationed.cjs` 8 项、`test-alliance.cjs` 15 项、`test-faction-diplomacy.cjs` 22 项、`test-scenario-main-engine.cjs`、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-observer-mode.cjs` 全部退出码 0；新增用例已用 `engine.before-a01.js` 副本回退验证会失败（2 项优势禁盟相关）。未跑全量，未做真实浏览器验收，未做 A/B 交错性能测量（诊断报告只给单机 p50/p95/max）。

边界与后续：技能实际施放与内部拒绝原因码仍无记录，需要引擎内的开发观察接口；`outputs/ai-audit/B0-20261026/README.md` 记录复现命令与回退方法。B1（A03 资格口径＋A05 保留口径）与 B2（A02 调遣优先级＋A04 ETA）待 B0 验收后分批实施。

## 2026-10-26：AI 行为优化 B1（A03 统一资格事实、A05 来源保留按调出后）

需求：接续 B0，只实施 B1。把"统兵官／非内政型／实际可出征者"三套口径收敛为一套共享事实，并把来源保留写成"调出之后的状态"。第一步不放宽"纯内政型不出征"，不全局把 75 改为 50。

源码确认的修改（`src/engine.js`）：

- 新增只读 `aiCanLeadSortie(h,governor,roleOf)`：内政型（`aiOfficerRole.kind==='civilian'`）直接否；非治理者一律合格；治理者须`injuryRemaining<=0`且`role.military>=CONFIG.aiGovernorSortieMilitary`(75)。这是`aiExpeditionPlan`/`optimizeAiOfficers`原先用单看统率的`command>=75`之处，两处口径现已与治理规划同源。
- 新增按据点缓存的 `aiOfficerFacts(s,c,cache,roleOf)`，返回 `{governor,leadable,commanders,leads}`：`leadable`＝驻城（非部队、非调遣、非败退）中的真实可领兵者；`commanders`＝`leadable` 中军事潜力 ≥`aiCommanderMilitary`(50)，即缺将／富余统计用的"统兵官"；`leads(h)`＝同一函数的按人版本，供来源保留判断。原 `aiCommanderCounter` 已被 `facts.commanders` 取代。
- `aiRoleLookup(cache)` 让同一次规划内每个武将的角色只算一次；`aiOfficerFacts` 与防守用的 `stationedProfile`／`defenseContribution` 保持分离——高智力或高政治但带不了兵的人仍有守城价值，不并入主将人数。
- 新增 `aiSourceKeepsLeader(facts,hero,guarded)`：`!guarded || !facts.leads(hero) || facts.leadable.length>=2`。即关口／前线／承压来源只在"派出的这位确实能领兵、且走后本城再无能领兵者"时拦截；纯内政官或治理者本人离城不触发保护。治理空缺、前后换防、富余释放、前线补将四个出队点统一调用，删除各分支原先的调出前阈值。
- `aiCommanderSupportMilitary`(65) 仍是富余释放的加档条件，未改策略。

实测：`tests/test-ai-officer-facts.cjs` 新增 8 项（军事 49／50／65／74／75 ×政治 49／50、兼任治理者、受伤、其他主将、技能禁任职、远程治理关联，断言"治理规划认为有人"＝"出征规划真能选到领队"）；`test-ai-governance.cjs`、`test-army-strategy.cjs` 等既有专项同步后通过（见下）。

B0→B1 固定种子对照（`tools/audit-ai-behavior.cjs` 同参数，`outputs/ai-audit/B1-20261026/`，均为 observer）：

|场景|出征（无将）|调遣|调走最后统兵官|300秒震荡|战役 开／占|
|---|---|---|---|---|---|
|184 三 seed 合计（B0→B1）|533（213）→517（213）|184→223|3→9|41→69|142／77→140／83|
|190 两 seed 合计|483（229）→478（235）|142→141|2→4|16→21|110／50→116／56|
|荆襄 两 seed 合计|71（43）→71（43）|6→6|0→0|0→0|14／3→14／3|

严格口径把过去被"名义有人"掩盖的真实缺将暴露出来：184 的"调走最后一名统兵官"3→9、震荡 41→69、后方无统兵官城池·秒 4296→5223。这是口径纠正而非新缺陷，其回收由 B2 的类别排队与 ETA 预订完成。荆襄两 seed 全程与 B0 完全相同（该剧本 11 将不触发新分支）。`validate` 与 JSON 往返在全部报告中失败 0 次。回退点 `outputs/ai-audit/B1-20261026/engine.before-b1.js`（`4307a61f…`），B1 完成后副本 `engine.after-b1.js`（`0b4d0f4d…`）。

## 2026-10-26：AI 行为优化 B2（A02 类别化调遣、A04 按角色与 ETA 预订）

需求：接续 B1，只实施 B2。候选生成与候选选择分开，先比任务类别再比同类收益；在途预订按任务角色与抵达时间判定；冷却与每 7 秒一项调遣保持现状。

源码确认的修改（`src/engine.js`）：

- `AI_OFFICER_TIER`＝`{urgentLeader:1,pressedStation:2,quietLeader:3,vacancy:4,relay:5,station:6,release:7}`；`aiOfficerRanked(rows)` 按 `tier → score → hero → to` 稳定排序，同分不依赖遍历顺序。
- 生成与选择拆分：`aiStationPlan`→`aiStationCandidates`（保留同名薄封装返回首项），`aiGovernancePlan`→`aiGovernanceCandidates`；新增只读导出 `aiOfficerCandidates(s,owner,cache)` 合并两表并排序，`aiManageOfficers` 取首项执行。旧的 `station && station.score>=12 ? station : ...` 抢占门已删除——12 分与 1050 分不再同场竞价，承压技能补强作为类别 2 仍高于安静前线补将（3），常规技能安置（6）则退到治理空缺与换防之后。
- `aiOfficerDeadlines(s,owner,cache)` 给出每座己方据点的最早威胁抵达时刻（已被围记 0，否则取 ≤`aiOfficerThreatWindow`(60) 内 `aiArrivalTime` 最小值，按规划缓存），`aiOfficerThreats` 为其键集，承压口径与 B0 一致。
- 前线补将的在途预订改为按角色与 ETA：`inboundLeaders` 只数 `aiCanLeadSortie` 合格的在途者（内政官不抵主将需求）；有来将 `eta<=deadline` 视为已覆盖；在途 ≥2 名主将不再补；否则只允许行程严格更短（`eta<min(在途 eta)`）的近处补位。安静前线（无即时威胁，`deadline=Infinity`）只要已有在途人选就等待。
- 行程折算统一用科技后的调遣速度：新增 `transferEta(s,h,route)`＝`routeDistance/heroTransferSpeed(s,h)`，`heroTransferSpeed`＝`CONFIG.travelSpeed/(1-technologyBonus(owner,'transferTime'))`；在途剩余用同一口径的 `transferRemaining`。客栈等科技同时改变抵达时间与评分里的路程惩罚。
- 换防仍是一项任务：主候选带 `swap:{hero,from,to,eta}` 子段，`aiManageOfficers` 先起回任段再起赴前线段，任一段 `canStartTransfer` 不合法则整组放弃；两段各记一次 90 秒冷却。类别 1／3 命中即结束本轮治理生成（低类别不可能出价更高），类别为空时自然落到下一类别，因此不存在"紧急人选不合法就整轮空转"。
- 未改动：`aiOfficerInterval`(7)、`aiOfficerCooldown`(90) 的内存态与"抵达后计时／可调回原城一次／读档归零"、`aiInterval`(9)、驻城技能估值公式、出兵与集结规则。不新增存档字段，v22 与三个存储键不变，规划只读、不消耗 `rngState`。

实测：新增 `tests/test-ai-officer-priority.cjs` 11 项，全部通过真实 `tick` 路径派发并多数附带 `E.validate`——候选元数据齐备与类别先于收益（含规划不改战局的深比较）、紧急缺将压过技能援将（旧门限下该技能会抢本轮）、承压技能补强压过安静前线、在途文官不抵主将需求、及时主将已覆盖、迟来主将允许一名更近补位、两名在途即止、安静前线等待、换防只动两人且两段各带独立 ETA、抵达时间随客栈科技变化（28 秒→22 秒）、无合法紧急人选时仍执行类别 4 补位。`test-ai-governance.cjs` 两项换防断言由 `deepEqual(plan.swap,...)` 改为逐字段（新增 `from`/`eta`），27 项通过。

既有专项全部退出码 0：`test-ai-officer-facts.cjs` 8、`test-ai-governance.cjs` 27、`test-army-strategy.cjs` 40、`test-station-ai.cjs` 8、`test-ai-stationed.cjs` 8、`test-ai-opportunity-strike.cjs` 8、`test-ai-target-scoring.cjs` 5、`test-ai-alliance.cjs` 22、`test-engine.cjs` 117、`test-city-capacity.cjs` 17、`test-supply-transport.cjs` 8、`test-faction-exile.cjs` 7、`test-scenario-main-engine.cjs`、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-scenario-play.cjs`、`test-battle-ui.cjs` 15、`test-observer-mode.cjs`。未跑全量。

B1→B2 固定种子对照（`outputs/ai-audit/B2-20261026/`，同 seeds 与时长）：

|场景|出征（无将）|调遣|调走最后统兵官|300秒震荡|战役 开／占|城易手 占／失|
|---|---|---|---|---|---|---|
|184 三 seed 合计|517（213）→616（268）|223→224|9→4|69→64|140／83→134／69|92／50→83／41|
|190 两 seed 合计|478（235）→459（220）|141→142|4→4|21→19|116／56→113／54|62／33→61／32|
|荆襄 两 seed 合计|71（43）→71（43）|6→6|0→0|0→0|14／3→14／3|3／3→3／3|

184 三 seed 合计：前线无统兵官城池·秒 2885→2388（−17%）、后方无统兵官城池·秒 5223→4305（−18%）、"调走最后一名统兵官"9→4、震荡 69→64，调遣总量持平；出兵总量 517→616（有将 304→348、无将 213→268，无将占比 41%→44%），战役占用与占领数下降但失守同步下降（占领−失守净差 42→42）。190 基本持平且无将出征略降，荆襄完全未变。`validate` 与存读档往返在全部报告中失败 0 次。

性能：`tools/audit-ai-behavior.cjs` 报告的 p50 在不同批次间由 6.79ms 涨到 28.21ms（184 seed 777），但该轮终局存活势力由 4 变为 7，轨迹完全不同，不能归因于代码。同一 seed 987654321、400 tick 后 B1／B2 两份引擎副本交错各 3 轮 300 tick 实测中位为 20.50／21.00ms/tick，差异在噪声内；单势力单轮的 `aiOfficerCandidates` 约 1.12ms，低于分别调用 `aiGovernancePlan`＋`aiStationPlan` 的 0.63＋0.89ms，合并生成没有额外开销。

未验证内容与限制：真实浏览器未做人工验收；无主将出征占比小幅上升、184 占领数下降在 3 seed×900 秒下无法与随机轨迹漂移分离（AI 决策顺序改变会重排 `combatRandom` 消耗），需更长局或多 seed 复测；关口无统兵官城池·秒在 184 三 seed 合计 10252→11152 属类别 6 常规技能安置退后的直接后果，是否要为关口单独加档留待 B4（A12 关口需求与后勤）；技能实际施放与内部拒绝原因码仍无引擎内记录接口。回退点：`outputs/ai-audit/B2-20261026/engine.before-b2.js`（`4199a069…`，含同日其他会话的"苍天已死"改动）与 `engine.after-b2.js`（`520fda38…`）；本批测试副本同目录。注意 B2 开工前发现 `engine.js` 已被并行会话写入 `eventWindow`/`yt_deadSky`，故 B2 的"改前"副本按当时现状重新快照，B1 的 `engine.after-b1.js` 不是 B2 的直接父版本。


## 2026-10-26：税收规模基准下调0.1与基础税收倍率改为0.72

需求：玩家先要求“初始数值整体减0.1”，随后明确“基础税率改成乘0.72”，两步均只调数值。前者理解为小/中/大城规模税收基准各降0.1。

实现：

- `src/world-map.js`的`moneyBase`由`{small:.8,medium:1.2,large:1.8,pass:0}`改为`{small:.7,medium:1.1,large:1.7,pass:0}`；逐城`moneyRate`仍按`Number((moneyBase[size]*wealthFactor).toFixed(2))`派生，富裕系数、`docs/MONEY_BALANCE.md`的设定依据与关口0产出均不变。
- `src/engine.js`的`CONFIG.moneyProductionPace`由`.67`改为`.72`；`moneyProduction`公式、民心分段、政治加成、交界产出系数、科技税收、`levy`×0.8、固定额外产出与金库上限均未改。
- 净效果（未计民心、政治、科技、交战）：小城0.70×0.72=0.504钱/秒（原0.536）、中城0.792（原0.804）、大城1.224（原1.206）。示例城市：成都2.55×0.72≈1.84钱/秒、洛阳2.46×0.72≈1.77、江陵2.29×0.72≈1.65。
- 存档仍v22，三个存储键不变，无新增字段，不改变初始金钱（每兵0.5，向上取50）与入城补钱（每人2）。

同步：`README.md`、`docs/GAME_MECHANICS.md`、`docs/CITY_BALANCE.md`、`docs/MONEY_BALANCE.md`（新增历史说明并逐城重算46城基础钱/分钟/月）、`docs/TECHNOLOGY.md`、`docs/SKILL_FRAMEWORK_DESIGN.md`、`src/app.js`页面玩法说明；`tests/test-money.cjs`、`tests/test-commerce.cjs`、`tests/test-engine.cjs`中硬编码的`.67`字面量改为`.72`（其余测试按`moneyRate`动态派生，不需改）。按玩家要求未运行任何测试，未做真实浏览器验收。

## 2026-10-26：190孙坚独立科技树（六研究三功业）

需求：按“一剧本一独立树”替换最后一个190势力孙坚，完成五家专属树全部落地。孙坚在190仅据长沙一城，与刘表（盟内）、桂阳、武陵、柴桑接壤，原有184树的“江淮破贼”依赖黄巾城市，在190无从触发，因此功业需按荆南与洛阳重做。

实现：

- `src/technologies.js`新增`factionTrees190.sunjian`共9条：五项184研究复制到190表（`sj_zhaomu`招集劲卒、`sj_shenxian`身先士卒、`sj_xiandeng`先登陷阵、`sj_zhuanzhan`改称“转战湘洛”、`sj_buqu`部曲同心，ID不变，旧190档进行中研究继续有效），新增`sj_qingjun`轻军疾进（720粮／360钱／120秒，前置驿道，`marchSpeed:.08`）；功业改为`sj_jingnan`荆南平定（长沙／桂阳／武陵同时归属，1200秒`recruit:.1`/`money:.1`）、`sj_pojun`破军斩将（`maxTroopRatio:.8`野战取胜，`armyMorale:20`，600秒`attack:.04`）、`sj_yuxi`传国玉玺（首次攻占洛阳，`moneyGrant:800`＋`moneyGrantPriority:'luoyang'`，永久`supportRecovery:.05`，1200秒`researchTime:.15`）。184的破贼先登、百战之师、江淮破贼不进190表，190三项也不进184。
- `factionTreeInfo190.sunjian`标记`scenarioId:'coalition-190'`；`treeFor/treeInfoFor/forFaction`按`scenarioId`选取，184孙坚树保持8条不变。
- `src/engine.js`五处接入：`awardFactionControlTechs`加荆南平定控城判定（受`eventTechActive`限制）；`awardFactionCaptureTech`加传国玉玺（`scenarioIdOf(s)===COALITION_190`门控且`c.id==='luoyang'`）；`awardFactionBattleVictories`加破军斩将（`own≤enemy*0.8`时授予并给触发队`min(110,+20)`士气）；`fieldBattles`的`eventWatch`守卫拆成`youzhouWatch`与`sunjianWatch`两段，190附加快照但184百战之师仍按“累计三次胜场后停止记录”的原行为；`validate`在部队校验段之前把190存档里残留的`army.sjRaidBonus`清除（`pruneCoalitionResearch`运行在部队校验之后，无法覆盖该字段）。
- 旧190档沿用`pruneCoalitionResearch`剔除184孙坚功业与`sjGloryAt`/`sjVeteranWins`/`sjVeteranAt`/`sjTwoAt`/`sjRaids`，不补发资源；无新增必填字段，存档仍v22，三个存储键不变。

验证：新增`tests/test-scenario-190-sunjian-tech.cjs`（树隔离9对8、目录44/43、转战湘洛改名与轻军疾进行军−8%、六科技合计加成除前置基线后精确等于设计值、荆南平定正负例与到期、破军斩将正例（士气110、普攻4%、600秒到期）与两个负例、传国玉玺800钱入洛阳且不分摊、重复攻占不双发、旧档清理含`army.sjRaidBonus`、184百战之师仍可触发、预览隔离）；`test-scenario-190-gongsun-tech.cjs`、`test-scenario-190-faction-tech.cjs`、`test-scenario-190-mateng-tech.cjs`、`test-scenario-190-liuyan-tech.cjs`、`test-scenario-190.cjs`、`test-scenario-play.cjs`、`test-faction-tech-runtime.cjs`、`test-technology-catalogue.cjs`、`test-engine.cjs`117项、`test-faction-events-184.cjs`21项、`test-scenario-main-engine.cjs`、`test-scenario-184.cjs`、`test-scenario-war.cjs`、`test-battle-ui.cjs`15项、`test-army-strategy.cjs`40项、`test-observer-mode.cjs`通过。190旁观seed 987654321 600秒逐60秒`validate`与JSON往返通过，孙坚由长沙出兵柴桑，观察期内未触发三项功业（条件未满足，属预期）。未跑全量，未做真实浏览器验收。

## 2026-10-26：190刘焉独立科技树（六研究三功业）

需求：按“一剧本一独立树”继续逐个替换190势力，本轮为刘焉，上一轮为公孙瓒。刘焉在190据成都等5城及白水、剑阁、涪水、绵竹4关，是西南唯一与张鲁（盟内诸侯）接壤的势力，功能上需要一个本地化的树。

实现：

- `src/technologies.js`新增`factionTrees190.liuyan`共9条：四项184研究复制到190表（`ly_zongshi`宗室名望、`ly_jizhou`、`ly_baojing`保境自守、`ly_hebei`，ID不变，旧190档进行中研究继续有效），其中`ly_jizhou`改称“州牧总揽”、`ly_hebei`改称“天府积谷”并把`grain:.1`换成`grainCapacity:.2,moneyCapacity:.2`（前置扩为`colonies/granary/treasury`）；新增`ly_yantie`益州盐铁（720粮／360钱／120秒，前置市肆，税收+10%）、`ly_dongzhou`东州募兵（900粮／450钱／150秒，前置州牧总揽＋练兵台，征兵+15%）；功业改为`ly_yizhou`益州全境（≥7座普通城市，1200秒征兵+10%/产粮+10%）、`ly_hanzhong`汉中归附（首次攻占汉中，`moneyGrant:800`＋`moneyGrantPriority:'chengdu'`，1200秒`researchTime:.15`/`supportRecovery:.1`）、`ly_shoucheng`据险守境（成都／梓潼／剑阁／白水关击溃≥300人攻城队，`repairInstant:.15`，600秒`wear:.1`/`repair:.15`）。184的扫清州境、州境无事、州郡固守不进190表，190三项也不进184。
- `factionTreeInfo190.liuyan`标记`scenarioId:'coalition-190'`；`treeFor/treeInfoFor/forFaction`按`scenarioId`选取，184刘焉树保持7条不变。
- `src/engine.js`五处接入：`awardFactionControlTechs`加益州全境控城判定（受`eventTechActive`限制）；`awardFactionCaptureTech`加汉中归附（`scenarioIdOf(s)===COALITION_190`门控）；攻城快照`capitalSiegeStart`的守卫加入刘焉四据点；攻城结算击溃分支加据险守境（沿用开战兵力快照，要求据点仍属刘焉且驻军存活）；`validate`白名单同步加入这四个据点（仅限190且进攻方档案不是`liuyan`）。
- `src/app.js`研究面板的前置名解析改为优先使用当前剧本目录（`catalogueById`），修复190预览里“保境自守”把前置显示成184“冀州刺史”的问题；引擎、存档与版本不变。
- 旧190档沿用`pruneCoalitionResearch`剔除184刘焉功业与`liuyanCities`/`liuyanReignAt`/`lyHoldAt`，不补发资源；已完成`ly_hebei`的旧档按新容量效果计算，不补发库存。无新增必填字段，存档仍v22，三个存储键不变。

验证：新增`tests/test-scenario-190-liuyan-tech.cjs`（树隔离9对7、目录44对42、州牧总揽／天府积谷改名与效果、六科技合计加成、天府积谷容量比、益州全境6→7、汉中归附（解盟后攻占、800钱入成都、`researchTime`后新立项102秒、重复攻占不刷新）、据险守境在成都与剑阁、<300人负例、旧档清理、184不受影响、预览隔离）；`test-scenario-190-gongsun-tech.cjs`、`test-scenario-190-faction-tech.cjs`、`test-scenario-190-mateng-tech.cjs`、`test-scenario-190.cjs`、`test-scenario-play.cjs`、`test-faction-tech-runtime.cjs`、`test-technology-catalogue.cjs`、`test-engine.cjs`117项、`test-faction-events-184.cjs`、`test-scenario-main-engine.cjs`、`test-battle-ui.cjs`15项、`test-scenario-184.cjs`、`test-scenario-war.cjs`通过（`test-ai-governance.cjs`仍有2项与本轮无关的旧夹具失败）。190旁观seed 987654321 600秒逐60秒`validate`与JSON往返通过，刘焉自然达到8城并依次触发益州全境与汉中归附。未跑全量，未做真实浏览器验收。

## 2026-10-26：AI前线补将（调遣第二步之后的第二个修复）

需求：AI经常在有武将的情况下无将出兵；前线城没人能领兵时，后方将领长期留在城里做内政。前一个修复统一了“治理者也能出征”的军事潜力口径，本轮改为让AI主动把将领送到无人领兵的前线。

实现（只改`src/engine.js`的`aiGovernancePlan`，不新增存档字段、不改v22与存储键）：

- 在治理空缺之前插入“前线补将”步骤：遍历本势力普通城市，若目标既非承压也不在前线则跳过（`frontline`沿用既有“邻接非盟据点”口径，`threats`为受攻或60秒内有敌军纵队驶向）；城内没有`kind!=='civilian'`的驻将、也没有同为非内政型的在途人选时才考虑。
- 候选来源为其他未被围的己方据点，派出者须军事潜力≥50、非纯内政型、无`skillGovernance`远程治理关联，并通过调遣冷却（`aiDispatchAllowed`）与友方道路检查；来源自身为关口／前线／承压据点时须至少保留两名能领兵的驻将，避免抽走别的防区最后一名主将。
- 最后一名治理人员的例外只对承压前线开放：目标承压时可调走来源的治理者，即使他是该城唯一有政治的人，原城内政职位随之暂缺。非承压前线只在派出者不是来源治理者、或来源仍有其他可治理驻将时调人，因此安静前线不会掏空安全城市的内政。
- 评分：承压1050、普通前线700，再加目标价值×5、军事潜力×0.5，减去按`CONFIG.travelSpeed`折算的路程惩罚；仍受既有调遣冷却与“单势力每轮一次调遣”限制。关口作为目的地不在本步范围内，仍走富余释放。君主与其他将领一视同仁：既可在前线补将中被调走，也参与前后换防（同时删除换防中`factionRuler`的排除条件）；君主任命与性格按势力保存，不随驻地改变，`validate`无需改动。
- 前线补将优先级高于城市治理空缺，低于既有驻城技能调配（`aiStationPlan`评分≥12时仍优先技能型驻将）；`aiExpeditionPlan`的治理者带兵豁免沿用上一轮的军事潜力口径。

验证：`test-ai-governance.cjs`27项（新增4项：承压前线可调走后方最后治理者并验证原城职位暂缺、安静前线只在后方有人接任时调人、承压前线不抽走另一前线的最后统兵官、君主作为后方将领正常参与换防并实际出发）、`test-army-strategy.cjs`40项、`test-engine.cjs`117项、`test-station-ai.cjs`8项、`test-ai-stationed.cjs`8项、`test-scenario-main-engine.cjs`通过。固定种子987654321旁观探针（临时脚本，已删除）：184 900秒有主将／无主将出征122／64，共67次调遣，其中35次目的地是当时无主将的前线、12次目标城有敌军逼近；190 600秒为115／94，共51次调遣，其中20次补无主将前线、4次为紧急。剩余的无主将前线主要来自后方只剩纯内政官、唯一将领已在其他无主将前线或关口（须保留最后一名主将）、两地之间没有合法友方道路，以及安静前线为保住后方治理主动等待替补。未跑全量，未做真实浏览器验收。

## 2026-10-26：190公孙瓒独立科技树（六研究四功业）

需求：按“一剧本一专属树”原则，为190反董卓联盟的公孙瓒复制独立树，研究不少于5项、功业不少于3项，并新增“一统河北”（南皮、邺、平原）方向功业。只改`src/technologies.js`与`src/engine.js`，新增回归，不改v22与存储键。

实现：

- `technologies.js`新增`factionTrees190.youzhou`共10条：复制边郡牧养、白马义从、游骑袭扰、驰援边塞、塞上军屯（ID不变，旧190档进行中研究继续有效），新增`gs_strikers`幽州突骑（900粮／700钱／150秒，前置白马义从＋练兵台，`unitEffects:{whiteHorse:{speed:.6,charge:.25}}`与`marchMoney:.05`），功业改为`gs_hezhong`幽州合众、`gs_breakLine`白马破阵、`gs_holdNorth`燕北守成、`gs_hebei`河北一统；`factionTreeInfo190.youzhou`标记`scenarioId:'coalition-190'`。184树保持8条不变。
- `awardEventTech`的`moneyGrant`支持可选`moneyGrantPriority`（字符串城市ID），供河北一统优先入邺；既有关陇归心等调用不受影响。
- `awardFactionControlTechs`新增幽州合众（北平／蓟／晋阳）与河北一统（南皮／邺／平原）两个同时控城判定，均受`eventTechActive`限制，只在190树生效。
- `fieldBattles`的`eventWatch`守卫由马腾／丁原／孙坚扩展为可选幽州：仅当`gs_breakLine`未完成且当前为190树时附加快照字段`whiteHorse`，其他势力快照格式不变；`awardFactionBattleVictories`新增白马破阵判定，`own≤enemy*0.85`且白马义从≥150时授予，触发队士气`min(110,+15)`。
- 燕北守成复用围城快照`capitalSiegeStart`：`fieldBattles`在北平／蓟被围时记录攻城队开战兵力（仅190公孙瓒守方）；合击结算时若城池仍属守方、攻城队兵力归零、开战兵力≥300且城市受到实际伤害则授予。`validate`的`capitalSiegeStart`与`eventWatch`白名单加入youzhou与可选`whiteHorse`。
- 旧190档清理沿用`pruneCoalitionResearch`，自动剔除184公孙瓒功业与旧计时字段；未新增持久化字段。

验证：新增`tests/test-scenario-190-gongsun-tech.cjs`（树隔离、45／43目录、幽州突骑数值、四项功业正负例、旧档清理、预览隔离）；`test-scenario-190-faction-tech.cjs`、`test-scenario-190-mateng-tech.cjs`、`test-scenario-190.cjs`、`test-scenario-play.cjs`、`test-faction-tech-runtime.cjs`、`test-technology-catalogue.cjs`、`test-engine.cjs`117项、`test-faction-events-184.cjs`、`test-scenario-main-engine.cjs`、`test-battle-ui.cjs`15项、`test-scenario-184.cjs`、`test-scenario-war.cjs`通过。190旁观seed 987654321 600秒逐60秒`validate`与JSON往返通过，自然触发幽州合众与燕北守成。未跑全量，未做真实浏览器验收。

## 2026-10-26：AI出征主将资格统一为军事潜力

问题来源：玩家反馈“明明有武将却不用”。只读探针在固定种子（987654321）旁观中确认，184 900秒 73/187、190 600秒 118/224 支出征部队无主将；其中 37/55 支出征城当时唯一的统兵官正是内政官，被旧的“统率≥75才可带兵”豁免挡在城里。该豁免只看原始统率，与`aiOfficerRole`的军事潜力（max(统率,武力×0.9,智力×0.95)）口径不一致，高武力或高智力的文武兼备治理者（如江州黄权统率69、军事潜力79）因此长期不出征。

实现：只改`src/engine.js`两处出征候选过滤（`optimizeAiOfficers`与`aiExpeditionPlan`），把`(h!==governor||heroEffectiveStats(h).command>=75)`改为`(h!==governor||!(h.injuryRemaining>0)&&aiOfficerRole(h).military>=75)`。非治理者候选不变；内政型仍被`kind!=='civilian'`排除。保留`injuryRemaining`判断是维持既有“受伤治理者留守”行为：受伤只扣统率0.9与武力0.8，高智力治理者的军事潜力仍可能≥75，不能因此让伤将带兵。不新增存档字段，不改v22与存储键。

验证：`tests/test-ai-governance.cjs`23项（新增“治理者带兵按军事潜力而非原始统率”，统率69/武力90/智力40/政治100、军事潜力81的治理者出现在`aiExpeditionPlan`；原受伤治理者用例仍通过）、`test-army-strategy.cjs`40项、`test-engine.cjs`117项、`test-scenario-main-engine.cjs`通过。未跑全量，未做真实浏览器验收；修改后的固定种子无主将出征计数未复测（探针已删除），其余已知问题（前线补将优先级、无将攻势、双统兵官上限、关口驻军、君主调动）仍待处理。

## 2026-10-26：灭国武将流亡与半年内故地现身

需求：势力灭亡后，其全部武将在半年（600游戏秒）内以随机时点、固定地点重新出现；地点必须是该势力被灭掉的城市。只改`src/engine.js`与新增测试，不新增必填字段、不改v22与存储键。

实现：

- `CONFIG.defeatExileWindow=600`。新增三个可选字段：`state.factionFall[faction]={cityId,at}`保存势力最后失守的据点与实际灭亡时间（未灭亡时`at=null`）；`hero.exileFrom`记录失去最后一处据点的旧主（势力仍有在外部队时只记来源）；`hero.exile={readyAt,city}`保存流亡排期。
- `recordFactionFall(s,old,id)`在任何城池易主时调用，覆盖该势力的`cityId`但保留已有`at`；势力失去非最后一座城时只更新地点。`completeRetreats`、调遣两端失守、`release`遇到无城可归时调用`loseFactionHome`：武将转为无主并记下`exileFrom`，若该势力已无城无兵则立即排期。
- `settleFactionDefeats`在势力首次无城无兵时调用`scheduleFactionExiles`：`fall.at`写入当前时间为灭亡时刻，凡`owner`或`exileFrom`等于该势力的武将统一清除主人、驻城、部队、调遣与败退（并先走`dismissGovernor`），按`Math.max(now, fall.at + floor(combatRandom()*(600+1)))`排期，城市固定为`fall.cityId`；同一势力靠`fall.at`只排一次。无`defeatedFactions`的荆襄旧路径（`!s.defeatedFactions`）同样排期但不写灭亡成长名单，保持原有兼容行为。
- `advanceExiles`随`advanceHeroArrivals`在`tickStep`执行：到期后清`exile`、写回`city`并把`arrival`设为`status:'available'`，年月取当时日历（世界剧本用`startYear/startMonth`，荆襄按208/1回推），`availableAt`为该月起点，因此可直接被招募；城市即使易手也不改。`tick`的时间切分点把`exile.readyAt`与`retreat.readyAt`一起计入，到期事件落在同一tick。
- `validateExiles`接入`validate`链：`factionFall`必须是已知势力、现存据点，`at`为null或0～当前时间；`exileFrom`必须是已知势力且武将在野；`exile`只允许`readyAt`/`city`两个键，且武将必须无主、无城、无部队、无调遣、无败退。
- 势力灭亡时追加军情“残余武将将在半年内陆续在<城>现身”；无城可归的败退日志改为“等待在故地现身”。荆襄、184、190共用同一规则；随机时点沿用`combatRandom`，每名流亡武将灭亡时抽一次，读档不重抽。

验证：新增`tests/test-faction-exile.cjs`7项，覆盖灭亡地点记录与全部武将排期、精确到期与招募报价、固定种子存读档等价、在外残将补排、仍有在外部队时不排期、城市易手后地点不变、非法字段拒绝。`test-engine.cjs`117项、`test-army-strategy.cjs`40项、`test-ai-alliance.cjs`19项、`test-skill-yingshi.cjs`14项、`test-scenario-main-engine.cjs`、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-observer-mode.cjs`、`test-alliance.cjs`15项、`test-city-capacity.cjs`17项通过。`test-ai-governance.cjs`20/22通过，失败的2项（第182、193行附近）是既有的`assert(s.time<90)`断言与长安—汉中96.97秒行程不符，与本轮改动无关。旁观冒烟：184 seed 777 1800秒、190 seed 777 1800秒，灭亡武将均在最后失守城现身（或仍在600秒窗口内），逐60秒`validate`与JSON往返通过。未跑全量，未做真实浏览器验收。

## 2026-10-26：AI调遣第二步——抵达后90秒冷却

第二步目标：给每名被AI调遣的武将加上冷却，限制同一武将在短时间内被反复搬动，同时保留“发现调错后立刻调回原城”的纠错能力。只改`src/engine.js`AI调遣段，不新增存档字段、不改v22与存储键。

实现：

- `CONFIG`新增`aiOfficerCooldown:90`。冷却记录放在与调遣节拍同级的`WeakMap<战局,Map<武将,{until,from,returned}>>`中，键为武将id，不写存档，读档后清空。
- 记录在`aiManageOfficers`实际下达调遣后写入（`markOfficerDispatch`），`from`取本次调遣路线起点；换防两段各自记录。
- 冷却从抵达时起算：`aiSettleCooldowns`在每次规划开始时把“已不在途中且已驻城”的记录结算为`until = 当前时间 + 90`。最初按出发时间计算，但长安—汉中实测行程已超过90秒，长途调遣一落地就能再动，冷却形同虚设，因此改为抵达后计时。
- `aiDispatchAllowed(s,heroId,to)`：无记录、已过期放行；冷却中只放行“目的地等于`from`”（调回刚离开的城），且每个冷却期只能返回一次（返回后`returned=true`，防止两城来回拉锯）。
- 四个出队点全部接入：驻城技能（`aiStationPlan`）、治理空缺/内政替补、前后换防的两名武将、富余释放。冷却中的武将跳过候选，规划继续尝试其他人选，不会让整轮计划作废。
- 存储保持内存态，读档后各武将冷却归零；这与`aiOfficerRound`的每势力7秒时钟一致，未新增`validate`字段。

验证：`tests/test-ai-governance.cjs`20→22项，新增“冷却中可调回刚离开的城”与“冷却阻止其他目的地并在到期后恢复”两项；`test-station-ai.cjs`8项、`test-engine.cjs`117项、`test-army-strategy.cjs`40项、`test-ai-stationed.cjs`8项、`test-ai-opportunity-strike.cjs`8项、`test-ai-target-scoring.cjs`5项、`test-ai-alliance.cjs`19项、`test-scenario-main-engine.cjs`、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-scenario-play.cjs`、`test-battle-ui.cjs`15项、`test-observer-mode.cjs`通过。

固定名册`rngState=987654321`旁观对照（临时探针，已删除；与第一步后同种子比较）：

| 指标 | 184 900秒 第一步→第二步 | 190 600秒 第一步→第二步 |
|---|---|---|
| 调遣次数 / 抵达 | 55/49 → 44/37 | 53/49 → 54/48 |
| 300秒内反向调回（震荡） | 21 → 9 | 8 → 6 |
| 调走前线最后一名统兵官 | 1 → 1 | 4 → 4 |
| 调入已有≥2名统兵官的目标 | 8 → 6 | 3 → 1 |
| 前线无统兵官的城池·秒 | 786 → 580 | 3228 → 3342 |
| 其中敌军在途的城池·秒 | 292 → 195 | 769 → 1054 |

震荡显著下降，184调遣总量与无统兵官秒数继续下降；190这两项基本持平，敌人在途秒数上升（7→14、769→1054），单种子差异较大，尚未判断是冷却导致的补位延迟还是战局分支差异，留待第三步优先级重排后复测。未跑全量，未做真实浏览器验收。

## 2026-10-26：AI调遣第一步——统兵官口径、来源保护与换防放宽

背景：旁观长局里AI调遣仍有三类问题——按“总驻将数”判断富余，导致把前线唯一能带兵的武将调走；目标城已堆了两名统兵官仍继续调入；富余释放只看军事潜力≥75，55～74的中层武将长期滞留后方，而关口几乎收不到人；前后换防只看`aiOfficerRole`的civilian/versatile标签，军事型或治理分偏低的后方将领无法上前线。上一轮分析把修复拆成三步，本轮只做第一步（目标/来源改按统兵官人数判断、来源保护计入在途敌军、关口可作为低优先级接收方、换防改为属性比较）；每将冷却/迟滞（第二步）与规划优先级重排（第三步）当轮未做；冷却已于同日随后完成，见上一条。

改动（只改`src/engine.js`的AI调遣段，不动玩家接口、数值、战场规则、存档字段、版本与存储键）：

- `CONFIG`新增`aiCommanderMilitary:50`（计为统兵官的军事潜力下限）、`aiCommanderSupportMilitary:65`（向仅有一名统兵官的目标增派时的派出者下限）、`aiOfficerThreatWindow:60`（承压判定窗口，游戏秒）。
- 新增三个只读辅助：`aiRoleLookup(cache)`按`id`复用`aiOfficerRole`，避免一次规划重复计算全城属性；`aiOfficerThreats(s,owner,cache)`汇总“正在被围或`aiArrivalTime≤60`的敌军纵队以该城为目的地”的己方据点集合，补上“尚未开始攻城但已在途”的空窗；`aiCommanderCounter(s,roleOf,cache)`按城统计统兵官数，缓存于本次规划的`cache.commanders`。
- `aiStationPlan`：新增两条限制——关口、前线或承压来源不得调走最后一名统兵官；目标非承压且已有两名统兵官时不再叠加驻城技能将。
- `aiGovernancePlan`空缺/替补分支：来源位于前线或承压集合、且该武将是指挥官、城内统兵官≤1时跳过，不再为后方空缺抽走唯一守将。
- 前后换防重写：只要求前线城有治理者且统兵官<2、后方城非前线/非关口/无在途/未被围/不在承压集合；后方治理者军事潜力≥50即可（不再要求versatile，也不再要求`governance>0`），军事潜力差≥15；前线治理分最多下降20，后方回任者最多比原将领低15（取代旧“回任者不低于将领15分”）；两段道路合法；君主仍不参与。
- 富余释放重写：来源驻将≥2且未被围；关口/前线/承压来源须至少保留两名统兵官，其余保留一人；放出者非内政官、无`skillGovernance`、军事潜力≥50。目标按“缺将程度”分层：普通城市0名统兵官（需求分40）优先于仅1名（12），关口只在0名且驻军≥100时接收（18）；目标已有≥2名统兵官时不再调入；目标仅1名统兵官时要求来源≥3名且派出者军事潜力≥65。评分=需求分＋军事潜力−路程耗时×0.1。释放仍是四类计划中优先级最低的一步（空缺→替补→换防→释放）。

验证：`tests/test-ai-governance.cjs`由15项增至20项（新增在途敌军保护、不向双统兵官前线增派、无统兵官关口接收、55～74中层补前线、弱治理后方将换防五项；换防用例改为断言`plan.to`与其治理者，不再写死宛），`tests/test-station-ai.cjs`由7项增至8项（驻城技能不得抽走前线唯一统兵官），全部通过。相关专项：`test-engine.cjs`117项、`test-army-strategy.cjs`40项、`test-ai-stationed.cjs`8项、`test-ai-opportunity-strike.cjs`8项、`test-ai-target-scoring.cjs`5项、`test-ai-alliance.cjs`19项、`test-scenario-main-engine.cjs`、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-scenario-play.cjs`、`test-battle-ui.cjs`15项、`test-observer-mode.cjs`通过。

固定名册`rngState=987654321`旁观对照（临时探针，跑完已删除；统兵官口径与本次实现一致，阈值50）：

| 指标 | 184 900秒 改前→改后 | 190 600秒 改前→改后 |
|---|---|---|
| 调遣次数 / 抵达 | 71/62 → 55/49 | 90/80 → 53/49 |
| 调走前线最后一名统兵官 | 7 → 1 | 11 → 4 |
| 敌人在途时仍调走守将 | 8 → 7 | 14 → 7 |
| 调入已有≥2名统兵官的目标 | 7 → 8 | 18 → 3 |
| 前线无统兵官的城池·秒 | 1827 → 786 | 6594 → 3228 |
| 其中敌军在途的城池·秒 | 253 → 292 | 481 → 769 |
| 300秒内反向调回（震荡） | 15 → 21 | 29 → 8 |

前四项与“前线无统兵官”总量明显改善；184震荡由15升到21，探针显示主要是同几名武将在缺将城市间连续补位（如陶谦在陈留/宛/洛阳之间），属第二步“每将调遣冷却/迟滞”的范围，已在同日第二步降到9。后两行需谨慎解读：探针把“已派出、仍在途”的守将也计为无统兵官，且只剩一名统兵官的城在换防途中会短暂为空，因此承压秒数没有同比例下降，190仍偏高（多数小势力本身只有1～2名武将）。

未跑全量，未跑`test-skill-catalogue.cjs`；未做真实浏览器验收。

## 2026-10-25：武将卡技能快照补齐四将

玩家反馈陈宫在《武将编辑表.xlsx》写了两个技能，游戏中武将卡只有一个，询问是未实装还是卡片未更新。

核对：陈宫两条技能在运行目录均已实装——`chengong.shece`设策、`chengong.jijiaozhishi`犄角之势（`skills.js`绑定`chengong:['chengong.jijiaozhishi','chengong.shece']`）。以当前工作簿G～J列逐将对比展示快照`src/hero-library-data.js`，只有4将不一致：周泰缺奋身卫主、陈宫缺犄角之势、高顺仍是旧名陷阵且缺整甲厉兵、马腾缺镇抚西陲；四人的运行时技能都在`skills.js`中（`zhoutai.fenshenweizhu`、`chengong.jijiaozhishi`、`gaoshun.xianzhenying`+`gaoshun.zhengjialibing`、`mateng.zhenfuxichui`）。快照注释称取自2026-10-22工作簿，但上一版备份（10-21）的这四行已写有两条技能，说明旧快照只同步过新增武将，这四行一直停留在更早文本。

改动：只改`src/hero-library-data.js`，按工作簿原文补齐四将的第二技能并更新旧名（周泰不屈补“免伤提高20%”、马腾驰骋西凉补“作为君主时，本势力骑兵价格减半”），`sourceDate`改为2026-10-25；不改技能实现、数值、引擎、存档与存储键。

验证：逐将比对脚本确认快照与工作簿仅剩表头行差异；`test-hero-library.cjs`3项通过（237人目录、技能名与描述渲染、检索与转义）。四将技能无独立专项，由`test-skill-catalogue.cjs`（326条）与既有技能专项覆盖，本轮未重跑。未跑全量，未做真实浏览器验收。

同轮续查技能描述文本（按去空白与标点比对工作簿H/J列与快照`description`），还剩10条只差文字，已按工作簿同步：张飞万人敌兵力阈值50%→60%、燕人咆哮“充值冷却”→“重置冷却”；张辽辽来辽来25→15秒、太史慈神射30→15秒、阎行折矛奋击30→18秒、文丑追骑劲射35→20秒、李儒鸩谋35→18秒、郭汜逞凶35→18秒、张宝地公将军35→18秒、陈珪离间合兵35→18秒。这些数值与`skills.js`的`cooldown`一致，属快照滞后。邓芝和合二国的工作簿写作“成功成功盟期”，快照保留正确文本、未跟随。本轮按用户要求未运行任何测试，只做`node --check`；未做真实浏览器验收。

## 2026-10-25：多路围攻（攻城伤害与攻城民心加成）

需求：同一城市被X条道路上的敌军围攻时（单支≥150人才算，避免零散部队凑数），每多一路，所有攻城队伤害+5%、该城民心下降速率+10%。

改动（`src/engine.js`）：

- `CONFIG`新增`multiRoadSiegeMinimum:150`、`multiRoadSiegeDamage:.05`、`multiRoadSiegeSupport:.1`。
- 新增只读`multiRoadSiegeRoads(s,c)`：基于`besiegers(s,c)`统计`from`去重路数，仅计`troops>=150`；同一道路多支只算一路。随`publicSupportRate`等一起导出。
- `publicSupportBaseRate`的攻城分支把`0.4`改为`0.4×(1＋10%×(X−1))`，仍走`EFFECTS.modify('publicSupportDecline', ...)`，因此技能减损、黄天当立与恐慌照常生效；和平低城防速率不与攻城叠加的既有优先级不变。
- tick攻城段在`sieges`建立后快照每城路数（用`sieges`的entries，与真实攻城队一致），`combatHit`之后、`settleHits`之前对以该城为目标的伤害乘`1＋5%×(X−1)`并受守军现兵上限截断。守军反击、耐久损耗、城下野战与出征部队不受影响；路数每步重算，攻城队撤离/转入野战/跌破150人即恢复。

不新增存档字段、字段顺序或随机数消耗，存档仍v22与存储键不变，读档后按在途部队自然重算X。

界面：`src/scenario-play.js`城市详情“城市状态与效果”在受攻且X＞1时列出来路数与两项加成；民心每秒数值本来就取`E.publicSupportRate`，自动反映新速率。

验证：新增`tests/test-multi-road-siege.cjs`6项（两路/同路/不足150/野战与友军不计路、每秒−0.44与−0.48、tick内民心实际下降并在回到一路后恢复、两路对城伤害高于一路且`validate`通过）。`test-engine.cjs`117项、`test-army-strategy.cjs`40项、`test-scenario-main-engine.cjs`、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-scenario-play.cjs`、`test-battle-ui.cjs`15项、`test-ai-target-scoring.cjs`5项，以及`test-public-support.cjs`11项等12个民心/技能相关专项通过。旁观冒烟：184 seed 777 1200秒出现2路围攻125帧、seed 987654321 600秒7帧，190 seed 777 600秒23帧，逐20～40秒`validate`通过（两种子均未出现3路）。未跑全量，未做真实浏览器验收。

## 2026-10-25：AI后勤运输扩编与前线提前备货

现象：旁观184/190时，后方城市几乎不派运输队，前线粮草长期停在1200～1700；由于`recruitmentCeiling = min(征兵上限, 粮草/2)`，这些城的可征兵上限被压到600～850，驻军补不满，形成长期拉锯的补给侧原因。

定位三点（`src/engine.js`）：`aiSupplyTransportLimit`固定为`min(3, ceil(据点数/3))`，何进31城也只有3队在途；前线粮草目标只有1600，而城市不会被动耗粮，只有出征（每人2粮）和研究扣款后才短暂跌破，缺口常不足400而不发车；每轮又只派1队。另有一个由扩编引出的问题：AI运输线会把40条军情挤满。

改动：

- 在途上限改为`min(8, max(3, ceil(据点数/3)))`，大势力不再固定3队。
- 前线城目标粮草改为`max(2400, min(驻军,800)×2＋2400)`（约两次满编出兵，且不超过粮仓上限），目标金钱改为金库60%；非前线城维持800粮加君主粮备、金钱45%。目标是“提前备货”而不是“见底再救”。
- AI的日常发车与到货不再写入军情（仍在部队面板与地图上显示），只保留玩家自己的发车/到货战报和全势力通用的“运输队道路失守”损失提示。

未改：单队运量（1600粮/1000钱）、触发缺口（400粮/200钱）、来源保留线（`max(粮备+800, 驻军×2+400/800)`）、路线与借道规则、存档字段、v22与存储键。运输不改变征兵上限或驻军上限（后者仍是`征兵上限×1.5`，只在入城与增援时使用）。

验证：`test-supply-transport.cjs`8项、`test-engine.cjs`117项、`test-army-strategy.cjs`40项、`test-scenario-main-engine.cjs`、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-ai-governance.cjs`10项、`test-observer-mode.cjs`、`test-scenario-play.cjs`、`test-battle-ui.cjs`15项通过。184旁观seed 777跑1800秒：运输队32→121支、累计运送粮草9372→116561；190旁观seed 777跑900秒：29→172支、13484→166305。同时段前线“粮草/2 < 征兵上限”的城池，184为5/10→4/6、190为24/34→21/31（战线不同，只能作方向参考）；交战高峰期仍有前线低于目标线，属消耗快于到货，未进一步加压。未跑全量，未做真实浏览器验收。

## 2026-10-25：联合进攻名额随据点扩张与占优满编出兵

玩家反馈“联合进攻名额只有2个，而且被远处的战事占了”，以及“刘备锁民心导致北平打不下来”。定位：`CONFIG.aiMaximumOperations`固定为2，何进一类大国拿下十几城后仍只能同时推两条线；同时`aiExpedition`的派兵按`0.85+随机×0.15`削减配队，即便毫无防守压力也留两成兵力在城内。

改动（`src/engine.js`，无新增存档字段）：

- `aiOperationLimit`改为按控制据点数伸缩：不足8个为1场，8～15个为2场，16～23个为3场，24个及以上为4场；新增`CONFIG.aiParallelOperationCities=8`，`CONFIG.aiMaximumOperations`由2改为4（上限）。原来的“小势力1场、其余2场”是大势力吃亏的根因。
- 新增共享只读`factionStrength(s,f)`：各据点`100+驻军×士气系数`加上在外可战部队的士气折算兵力；`aiAllianceEvaluation`内的同名闭包改为调用它（口径不变），扩张判定也复用它。
- 新增`CONFIG.aiOverwhelmingRatio=1.5`。`aiExpedition`在派兵前算一次`overwhelming=factionStrength(owner)≥factionStrength(target)×1.5`：达成时该次选中的配队不再削减、整队满编派出（仍受主将带兵上限400约束）；未达成时保持原`0.85～1.0`的动员比例与`thresholdShare`补齐逻辑。这样“没有防守压力”只在实力确实压倒时兑现，均势下仍分批投入。
- 占优时供兵城跳过民心下限：`rulerAllowsOffense(s,c,ignoreSupport=false)`新增可选参数，`aiExpedition`（候选评估与正式派兵）、`aiOpportunityStrike`、`aiHarassment`在`factionDominant`为真时不再要求`publicSupport≥supportFloor`，耐久比例与留粮仍检查。此前何进拿下蓟（民心0）后，这939名驻军不能充当任何进攻来源，是北平久攻不下的直接原因。
- 筹兵目标`goal`仍为`max(400,ceil(预计需求×1.15))`，满编派出后实际兵力可略超目标，达到即停止追加。未改集结放行、机会出击、止损、增援与拦截规则，未改存档v22、存储键与随机数消耗点。

验证：`tests/test-army-strategy.cjs`40项（原8据点夹具的攻势数断言由`aiMaximumOperations`改为实际值2；新增2项：7/8/15/16/23/24/40据点的名额序列1/2/2/3/3/4/4并对比“占优发满编”“均势保留偏少编成”，以及指定君主（安民60）下民心0的宛城——占优时照常供兵、均势时被拦下）；`tests/test-engine.cjs`117项（“AI splits 700 and 900…”改为按目标停止追加、只校验已派出的列队与总数；副将用例的列队数2→1）；`test-ai-governance.cjs`10项、`test-ai-opportunity-strike.cjs`8项、`test-ai-target-scoring.cjs`5项、`test-ai-stationed.cjs`8项、`test-ai-alliance.cjs`19项、`test-scenario-main-engine.cjs`14项、`test-scenario-play.cjs`、`test-battle-ui.cjs`15项、`test-scenario-184.cjs`8项、`test-scenario-190.cjs`通过。构造局复现：蓟民心0、驻939兵时，改前900秒始终不落北平；改后同局面140～142秒攻占。184旁观seed 777跑1800秒，北平在观察期内由刘焉夺取，逐60秒`validate`通过。未跑全量，未做真实浏览器验收。

## 2026-10-25：胜势AI拒绝停战

玩家反馈“何进基本统一了，但南线一直墨迹”：何进只剩孙坚建安一城，围城反复中断，数分钟不落城。

复现（184全国战局，何进31城、孙坚仅建安、刘焉在交趾，900游戏秒）：何进—孙坚盟约在观察期内续约3次，建安仅239帧处于被攻击状态，始终未失守，终局停在“有效盟约、`winner=null`”。根因是上一轮的`hot`要求双方同时进军才禁盟，何进单方压着建安打时仍会与被围方缔约，`treatyEnded`随后把正在攻城的部队转为撤离，围城从头再来。

改动（`src/engine.js`，无新增存档字段）：

- 新增`CONFIG.aiDominantAllianceRatio=1.2`；`aiAllianceEvaluation`的`hot`改为：行动方`armyPressuring`对方（或以该城为目标的`operation`，含集结阶段），且对方也在进军行动方、或行动方总实力≥对方1.2倍时，返回`chance=0`、`reason='war'`。
- 占优进攻方不再与被压制的敌人缔约或接受其提议；实力不占优的进攻方仍可求和，避免消耗战无法脱身。不进攻的双方结盟行为不变。
- 只影响AI评估与提议/应答；玩家出使仍走`factionAllianceQuote`，AI是否接受玩家邀请仍由同一评估决定。
- 未改存档v22、存储键与`validate`结构，不额外消耗随机数。

验证：`test-ai-alliance.cjs`19项（把“双方同时进攻”用例改写为“占优方拒绝、被攻方仍可求和”，新增“占优方不向弱敌提议”）；`test-faction-diplomacy.cjs`22项、`test-diplomacy-actions.cjs`14项、`test-alliance.cjs`15项、`test-scenario-alliances.cjs`、`test-han-coalition.cjs`2项、`test-engine.cjs`117项、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-scenario-main-engine.cjs`、`test-scenario-play.cjs`、`test-ai-governance.cjs`10项、`test-army-strategy.cjs`38项、`test-observer-mode.cjs`、`test-battle-ui.cjs`15项通过。同一复现脚本下建安在600～700秒之间易主（改前900秒始终由孙坚守住）；184旁观seed 777跑1800秒、seed 12345跑1200秒与190旁观seed 777跑900秒仍会正常缔约，终局分别剩5／5／10个势力，未出现联盟终局。未跑全量，未做真实浏览器验收。

## 2026-10-25：AI出兵拦截

需求：玩家提出“研究研究b，在充分情况下出兵拦截”，目标是在不浪费兵力的前提下增加野战。此前的城下解围野战只覆盖“援军抵达被围城”这一种接触，来袭纵队在抵达前无人迎击。

改动：

- 新增`aiInterceptColumns(s,owner,context)`，在AI段的紧急增援与运输之后、联合进攻与机会出击之前运行。对有敌军纵队在途（`to`为该城、`progress<1`）且未受围的己方普通城市，按`aiRoadInterception`计算沿该道路的拦截威胁，再从该城沿同一道路直接迎击（`send(...,direct=true)`）。同一城同时只有一支拦截队；该方向已有本方部队时不重复派；君主政策不允许进攻的城市不出击。
- 兵力判定：`room=max(0,驻军−staticReserve−150)`、`need=max(150,ceil(threat*1.25))`，要求`room≥need`且`aiExpeditionPlan(s,c,room,null)`能凑出`need`；无武将或不足150人时不派。拦截队使用`defense`倾向配属，不建联合进攻、不占攻势名额。
- `aiDefensePlan`新增只读`staticReserve`：仅由邻接敌军潜力折算，不含本次来袭纵队；`reserve`仍取`max(staticReserve,...)`，数值与拆分前一致。之前用`reserve`得出兵预算会把来袭纵队重复计一次，是拦截在旁观局几乎不触发的根因。
- `aiRoadInterception(s,owner,from,to,against=null)`新增可选敌对过滤，拦截威胁只计敌对部队；机会出击的原调用不传`against`，行为不变。
- 新增持久化可选字段`army.sallyHome`（出发城id）。`validate`要求带此标记的部队在途、`march.destination===to`，且无`operation`/`support`/`withdrawal`/`overflowReturn`/`camped`；`release`、读档回转与转返程时清除。`recallSallies`在道路清空或本城被围时把拦截队原地转为返程（交换`from`/`to`、`progress=1-progress`、清`transitTrail`），返抵后正常并入原驻军；本城易主时只删标记，部队按原命令继续。
- 每次AI调用的成本：预建`inbound`/`sallied`/`outgoing`索引与城→防守项Map，避免逐城扫描全部部队。184旁观600秒后约0.21毫秒/势力/轮（8势力、14队在途），约占单tick 0.7%，wall-clock A/B在噪声范围内。
- 存档仍v22、存储键不变，无迁移；`sallyHome`缺失即普通部队。

验证：`tests/test-army-strategy.cjs`38项通过（新增4项：盈余城市出击且保留驻军、薄弱城市不出击、清路后返城并入、本城被围立即返程；第四项以襄阳为围城来源，宛与上庸无直达道路）；`test-engine.cjs`117项、`test-ai-governance.cjs`10项、`test-ai-opportunity-strike.cjs`8项、`test-ai-stationed.cjs`8项、`test-ai-target-scoring.cjs`5项、`test-station-ai.cjs`7项、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-scenario-main-engine.cjs`、`test-scenario-play.cjs`、`test-battle-ui.cjs`15项通过。184旁观seed 777/20261024各1800秒分别发起1/6次拦截、190 seed 777 1800秒2次，全部打成野战；每60秒`validate`与JSON往返通过，入城溢出0次。未跑全量，未做真实浏览器验收。

## 2026-10-25：持续交战降低好感与AI战时禁盟

玩家反馈旁观长局中两个大国一直互相出兵，却仍多次结盟，最终三方两两结盟触发`checkEnd`的直接联盟胜利。定位：`recordFactionAttack`在`behavior.wars`已有该对势力时直接返回，整场战争只在首次进攻扣一次−5，且只扣被攻击方对进攻方；此后好感不再受战事影响。`aiAllianceEvaluation`中`offensive`按目标总实力折算，数百人进攻对数万实力不足2%，`relief`又把“被来袭”当作停战理由，因此双方各投入进攻时魏吴评估仍约0.43～0.53，缔约后旧军令在抵达盟城时才掉头。

改动（`src/engine.js`，无新增存档字段）：

- `CONFIG.warAffinityLoss=2`；新增只读`armyPressuring(s,from,to)`：该势力存在可战、未驻扎、未撤回、非溢出返程、非集结状态的部队，且`armyDestination`属于对方据点。
- 复用的30秒外交时钟（`diplomacy.nextBetrayalAt`）新增`erodeWarAffinity`：对`behavior.wars`中的每一对，只要任一方仍在向对方进军，双方好感各−2（下限0）；双方都无在途进攻后停止。不新增持久化字段，读档沿用原时钟。
- `aiAllianceEvaluation`：双方同时`armyPressuring`时直接返回`chance=0`、`reason='war'`（其余评估字段照常返回），AI因此既不提议也不接受；只有单方进攻时仍保留被攻击方的停战倾向。
- 首次进攻日志补充“持续交战时每30游戏秒继续降低”，不改原有−5与战争记录规则。
- 未改存档v22、存储键、`validate`结构；除既有AI路径外不额外消耗随机数。

验证：`test-ai-alliance.cjs`18项（新增持续进军每30秒双向衰减、双方同时进攻时AI不缔约而单方进攻仍可评估停战）、`test-diplomacy-actions.cjs`14项、`test-faction-diplomacy.cjs`22项、`test-alliance.cjs`15项、`test-scenario-alliances.cjs`、`test-han-coalition.cjs`2项、`test-engine.cjs`117项、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-scenario-main-engine.cjs`、`test-army-strategy.cjs`38项、`test-ai-governance.cjs`10项、`test-scenario-play.cjs`、`test-battle-ui.cjs`15项、`test-status-effects.cjs`14项通过。三势力复现（魏吴各400人互攻、蜀与双方同盟、魏吴双向好感100）跑60游戏秒：评估`chance=0`、`reason='war'`，未结盟，战局未以联盟结束，双向好感降至94/89；184旁观seed 777跑3600游戏秒未以联盟结束，结束时0组有效盟约，双方同时进军期间新缔结盟约0次。未跑全量，未做真实浏览器验收。

## 2026-10-25：新野显示坐标校正

玩家反馈宛—新野距离异常。核对：`W.travel('wan','xinye')`为62公里、平原道路、无渡河，与宛—襄阳130、新野—襄阳68构成`62+68=130`，路距与耗时计算正确；异常在示意坐标，新野原`y=850`使宛—新野画到约3.0像素/公里，明显高于相邻的宛—襄阳2.23与新野—襄阳1.57。按纬度线性插入（宛33.00、新野32.52、襄阳32.01）把`xinye`的`y`由850改为806，x保持845以避开宛—襄阳直连道路；两段变为约2.28与2.19像素/公里，与直连道路一致。只改`world-map.js`城池显示坐标，不动`geography`锚点、地形、渡河、道路集合、行军时间、存档字段与版本。

验证：`test-world-map.cjs`30项、`test-scenario-play.cjs`、`test-battle-ui.cjs`15项、`test-scenario-184.cjs`、`test-scenario-190.cjs`通过；无头Chrome打开“天下大地图”检查宛—新野—襄阳近景。未跑全量。

## 2026-10-25：190 马腾独立科技树与三项功业

190反董卓联盟的马腾改用物理独立树`factionTrees190.xiliang`，与184树互不引用：五项184研究原样复制（ID不变，旧190档进行中研究继续有效），新增研究`mt_farmland`河陇屯田（720粮/320钱/120秒，前置`mt_frontier`＋`colonies`，`effects.grain=.1`），功业换成`mt_sanfu`关陇归心、`mt_qiangyi`羌胡归义、`mt_ironGate`铁骑入关。184的`mt_guanlong`威震关陇、`mt_qiang`羌胡来附、`mt_gate`凉州出关在190不出现，190三项也不进184。

`engine.js`新增三处授予：`awardFactionControlTechs`在`mt_guanlong`分支后检查武威/天水/安定同属马腾并调用`awardEventTech`（`eventAt`记录窗口起点）；`awardFactionCaptureTech`在`mt_gate`之后、`isPass`返回前统计攻占时`to===城`、`progress>=1`的本势力在途部队`xiliangCavalry`合计，≥150授予`mt_ironGate`；`awardFactionBattleVictories`在`mt_qiang`分支后以`eventWatch`开战快照的`own<=enemy*.8`且`cavalry>=200`（含铁骑）授予`mt_qiangyi`，并对触发队加20士气（上限110）。三项限时效果走既有`windowEffects`＋`technologyBonus`动态求和，未新增存档字段；`pruneCoalitionResearch`沿用既有时间字段/列表字段清理，旧190档的`mt_guanlong`/`mt_qiang`/`mt_gate`完成记录与`mtGloryAt`/`mtQiangAt`/`mtGateAt`、`mt_sanfu`以外的`eventAt`条目在读取时剔除，进行中的复制研究保留。存档仍v22、存储键不变。

`mt_ironGate`与184`mt_gate`同口径，按攻占当刻部队兵种判定，攻城损耗会使配属人数按比例下降，因此恰好150人出征可能因战损不足；回归以160人验证。`technologyBonus`基线在190马腾已有5%征兵加成（`recruitAtSupport80`等），断言使用授予前后差值。

验证：新增`tests/test-scenario-190-mateng-tech.cjs`（独立树9项/184树8项、44与43总数、三项功业触发与窗口到期、旧档清理、184隔离、预览隔离与存档不变）；`test-scenario-190-faction-tech.cjs`（选树断言改为马腾独立、公孙瓒仍回退184）、`test-scenario-190.cjs`、`test-scenario-play.cjs`、`test-faction-tech-runtime.cjs`、`test-technology-catalogue.cjs`、`test-engine.cjs`117项、`test-faction-events-184.cjs`21项、`test-scenario-main-engine.cjs`、`test-scenario-war.cjs`、`test-battle-ui.cjs`15项通过。未跑全量，未做真实浏览器验收。

## 2026-10-25：城下解围野战

玩家反馈野战过少。实测184旁观600秒只有1对敌对部队同处一段道路、98.5%的行军时间所在道路无敌军；AI没有截击部队的任务，援军抵达被围城后直接`receiveArmy`入城，与停在来路上的围城军不在同一路段，因此永远不会野战。

改动：`fieldBattles`在道路碰撞分组后追加城下战场。对每座仍由原势力控制、城下存在敌对围城军（`progress>=1`、`to===城`、敌对）的城市，把已抵达且最终目的地为该城的本势力援军与围城军编为一组，走既有野战组结算（有效目标、集火折算、士气、伤害技能、伤兵）；`a.fighting=true`使围城军跳过本轮攻城、援军跳过入城，直到该组不再形成。存活的援军下一tick正常入城；围城军存活则恢复攻城。只使用既有的`fieldTarget`/`fieldJoinedAt`/`effectBattle`临时字段，不新增存档字段、不改v22与存储键。`besiegers`等既有判定保持原口径：带`fieldTarget`的城下部队不算围城，攻城产出减半等规则与`test-engine`原断言一致。

验证：`test-army-strategy.cjs`新增“援军先在城外与围城军野战再入城”（34项通过，回退该段即失败）；`test-engine.cjs`117项、`test-scenario-main-engine.cjs`、`test-faction-events-184.cjs`21项、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-scenario-play.cjs`、`test-battle-ui.cjs`15项、`test-city-capacity.cjs`17项通过。184旁观seed 987654321 600秒城下交战77对、逐60秒`validate`与存读档通过；190同种子600秒61对、入城溢出0次；同种子600秒占有城池184为31（改前31）、190为52（改前54）。未跑全量，未做真实浏览器验收。

## 2026-10-25：190 董卓独立科技树与三项功业

需求：为190剧本逐家设计不少于5项专属研究与不少于3项功业，先做董卓；用户明确“所有专属科技一个剧本一个，不能沿用，就算一样也要复制粘贴过来”，因此190树必须与184树物理分离。

改动：

- `src/technologies.js`新增`factionTrees190`，目前只含`liangzhou`：五项184研究原样复制（`dz_allies/dz_bears/dz_charge/dz_rewards/dz_stores`，ID不变以兼容旧190档进行中研究），新增190研究`dz_xijing`西京营缮（640粮/280钱/120秒，耐久损耗−10%、和平修复+15%），三项功业`dz_defendCapital`京师却敌、`dz_breakCoalition`关东破盟、`dz_swallowEast`并吞关东。新增`factionTreeInfo190`；`treeFor/treeInfoFor/forFaction`按`scenarioId`选树，190只覆盖已有独立表，其余profile暂回退184树；`find`同时搜索184与190表。
- `src/engine.js`新增`scenarioIdOf`（190→`coalition-190`，184→`yellow-turbans-184`）与`eventTechActive`；所有184功业授予分支加场景门，190树收不到184事件，184也不会误得190功业。限时功业沿用`windowEffects`与`research[owner].eventAt`，`technologyBonus`在永久科技和`factionWindow`之后动态追加窗口效果。一次性效果由`awardEventTech`处理：`repairInstant`按最大耐久立即修复，`moneyGrant`经新增`grantFactionMoney`优先入洛阳、余款分入己方金库并受容量限制。
- 触发接入：`awardFactionControlTechs`在`liangzhou`+190下判定控制8座普通城市（`dz_swallowEast`）与关东诸侯灭亡（`dz_breakCoalition`，排除董卓与梁州profile、无城且无存活部队）；`tickStep`围城段为190董卓在洛阳/虎牢/函谷记录`capitalSiegeStart`，战斗结算中攻城队兵力归零、城仍属董卓且有守军时授予`dz_defendCapital`并立即修复。`capitalSiegeStart`校验放宽到190梁州防守方。
- 旧190档兼容：`pruneCoalitionResearch`在读取/校验时删除当前树不存在的`completed`、`active`、旧计时字段（`LEGACY_EVENT_TIME_FIELDS`）与旧名单字段（`LEGACY_EVENT_LIST_FIELDS`）及`eventAt`条目，不补发资源、不改其它字段。`eventAt`校验要求时间戳为有限非负且不晚于当前战局时间。
- 界面：`scenario-play.js`的专属分类、兵种锁定提示按`S.id`取树，科技页标题取`treeInfoFor(profile,S.id)`；`app.js`预览按`preview.scenario.id`取目录与元数据，190预览显示“190年反董卓联盟”且不含184功业。
- 存档仍v22，存储键与字段不变；无新版本迁移。

验证：新增`tests/test-scenario-190-faction-tech.cjs`（独立树9节点/184树8节点、44项目录、西京营缮报价与读档、并吞关东8城门槛与窗口、关东破盟800钱与窗口、京师却敌≥300围攻反击后立即修复、旧档清理与非法`eventAt`拒绝、184董卓不受影响、预览隔离与存档不变）；`test-scenario-190.cjs`、`test-scenario-play.cjs`、`test-faction-tech-runtime.cjs`、`test-technology-catalogue.cjs`、`test-engine.cjs`117项通过。未跑全量，未做真实浏览器验收。

## 2026-10-25：部队详情显示当前状态

黄巾184/190“军势”面板选中部队后的详情卡，在行程下方新增“当前状态”区：列出该部队已生效的命名状态、剩余秒数与护盾值，负面状态用红褐色标签区分，无状态时显示“无附加状态”。`engine.js`把`statusNames`的过滤、去重与命名逻辑抽为只读`statusEntries`并导出；`statusNames`保持原有输出（含减产与护盾文案不变）。

只读展示，不改状态生成与结算、AI决策、行军、存档字段、版本v22与存储键。验证：`test-scenario-play.cjs`新增有状态/无状态两条DOM断言，`test-status-effects.cjs`14项、`test-engine.cjs`117项、`test-battle-ui.cjs`15项、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-scenario-main-engine.cjs`及`test-skill-chengxi.cjs`、`test-skill-evacuation.cjs`、`test-skill-qianmou.cjs`、`test-skill-lianhuan.cjs`通过。未跑全量，未做真实浏览器验收。

## 2026-10-25：势力专属科技费用下调（除兵种相关）

需求：加强八家势力专属科技，但兵种相关的不要动；可用减花费或加强效果。采用“减花费、效果不变”的最小改动。

改动（`src/technologies.js`，只动数值）：

- 22项非兵种专属研究科技的粮草与金钱各降20%，耗时不变：聚众成军480/240/90、乡里互助720/280/120、汉室正统480/240/90、汉庭征调480/240/90、太仓供军720/320/120、凉州豪帅480/240/90、厚赏养士640/360/120、郿坞积储800/400/150、抚羌安边640/280/120、严明军纪480/240/90、屯戍轮休800/400/150、驰援边塞520/280/90、塞上军屯720/320/120、宗室名望520/240/90、冀州刺史480/240/90、保境自守720/280/120、河北积谷720/240/120、招集劲卒480/240/90、身先士卒720/480/150、先登陷阵800/640/150、转战江淮800/480/150、部曲同心720/360/120。
- 兵种相关16项保持原价与效果：黄巾众、三十六方、羽林军、禁军精练、飞熊军、骁骑冲阵、凉州牧马、西凉铁骑、长驱驰援、休兵养锐、并州锐士、步骑协同、军械统筹、边郡牧养、白马义从、游骑袭扰。所有效果数值、条件、前置与功业不变。
- 费用读取自`factionResearchBalance`（六家）与公孙瓒/刘焉的树内联字段；`researchQuote`、面板报价与AI决策共用，因此旧档中已完成项目不退款、进行中项目保留原到期时间，存档仍v22、字段与存储键不变。190反董卓启用`liangzhou/xiliang/youzhou/liuyan/sunjian`五家，自动沿用新费用。
- 文案同步：`docs/TECHNOLOGY.md`（2026-10-25费用段、黄巾六家费用表、公孙瓒与刘焉费用表）、`docs/GAME_MECHANICS.md`、`README.md`、`更新日志.md`。
- 断言同步（按用户要求未执行测试）：`test-liuyan-runtime.cjs`（冀州刺史报价480/240/90与扣费）、`test-scenario-play.cjs`（何进卡片480粮·240钱·90秒）、`test-technology-catalogue.cjs`（张角、丁原、刘焉、孙坚预览卡片）。

未跑任何测试，未做真实浏览器验收。

## 2026-10-25：通用粮草科技百分比上调与184开局粮草+200

需求：所有与粮草相关的科技获得的百分比各加1个百分点，终极科技加2个百分点；所有势力城市的开局粮草+200。用户随后明确：势力专属科技不改。

改动（只动通用树，`src/technologies.js`）：

- 通用农业：井田6→7、梯田7→8、引水渠7→8、水车9→10、屯田9→10、均田11→13（叶节点）、代田法8→10（叶节点）；仓廪25→26、社仓15→17（叶节点）；商业河运出兵粮草8→10（叶节点）。
- 判定口径：“终极”取通用树内没有后续前置的叶节点；其余粮草科技+1个百分点。八家势力专属树（太仓供军、郿坞积储、休兵养锐、塞上军屯、河北积谷、州境无事等）与技能、武将、兵种自带数值均保持原值。
- `src/scenario-184.js`：19处所属据点（8势力，含虎牢/函谷/潼关）初始粮草各+200；黄巾合计12400→13600、何进29400→30800、全剧本56200→60000。190（`scenario-190.js`）与荆襄初始资源、科技费用与耗时、存档字段、版本v22与存储键均不变。
- 文案同步：`README.md`、`docs/GAME_MECHANICS.md`、`docs/TECHNOLOGY.md`、`docs/CITY_BALANCE.md`、`src/app.js`、`更新日志.md`。
- 断言同步（本轮只改数值，按用户要求未执行测试）：`test-scenario-184.cjs`（13600/30800）、`test-scenario-resources.cjs`（势力合计）、`test-scenario-war.cjs`（南皮2600、三关3200/2600/3200）、`test-research.cjs`（井田7%、六项产粮合计1.56、跨过完成点产出切分）、`test-commerce.cjs`（河运10%）、`test-tech-capacity.cjs`（大城粮仓10010、关口17160）、`test-technology-catalogue.cjs`（社仓17、代田法10、河运10）。

未跑任何测试，未做真实浏览器验收。

## 2026-10-25：黄巾开局加强、官军盟期缩短与对何进倾向

现象：旁观184时张角常在1000～2000秒内被何进连下数城直到灭亡，峰值8～12城后单边下滑。探针确认不是钱（每城+800钱无变化），也不是研究修复导致（修复前代码三种子全灭）；张角六城开局`troops > grain/2`，征兵速率从0秒起即为0，而何进约4.98兵/秒，掉城后无法补员。

修改（不改存档字段、版本v22、存储键与随机序列）：

- `src/scenario-184.js`：六座黄巾城各+200兵，合计7800→9000，粮草与金钱不变；`resourceNotes.张角`同步说明。
- `src/scenario-184.js`：`initialAlliances`盟期3600→1000游戏秒（10个月）；`src/scenario-preview.js`按`duration/100`显示月数，不再写死36个月。
- `src/engine.js`：新增`YELLOW_TURBAN_HAN_BIAS=1.2`与`offenseTargetBias`，`factionAttackWeight`在`yellowTurbans → hanCourt`时乘1.2，即张角正式攻势多候选抽选的权重。按`factionTechnologyProfiles`判定，荆襄无该字段、190无`yellowTurbans`，两者数值不变；该倍率永久生效，与州郡合讨的300秒进攻概率×1.5相互独立，不修改目标评分、门槛、守军预留、行军与战斗。

验证：`test-scenario-184.cjs`（合计9000、盟期1000秒/10个月）、`test-scenario-resources.cjs`（势力合计9000，各城仍`grain<2×troops`）、`test-scenario-alliances.cjs`（1000秒到期边界）、`test-scenario-war.cjs`（南皮1700、派兵后1600，新增1.2倍率回归：张角→何进2.4、张角→刘焉与反向不变、空归属为1）、`test-scenario-play.cjs`、`test-scenario-main-engine.cjs`、`test-scenario-190.cjs`、`test-faction-diplomacy.cjs`22项、`test-han-coalition.cjs`2项、`test-engine.cjs`117项、`test-army-strategy.cjs`33项、`test-ai-target-scoring.cjs`5项、`test-ai-governance.cjs`10项、`test-faction-events-184.cjs`21项、`test-battle-ui.cjs`15项通过。

旁观A/B（固定名册种子与`rngState`，8个种子×3600秒，逐120秒`validate`）：改前5/8灭亡，死亡时刻1085/1214/1235/1425/1679（中位1235）；改后6/8灭亡，死亡时刻924/1173/1822/1933/2031/2554（中位1877），存活种子末城数改前9/2/6、改后2/9。即崩溃时间整体后移约600秒，但仍有6/8灭亡，何进在盟期结束后吞并官军（末局最多45城）。只加1.2目标的对照组（去掉倍率、其余不变）8个种子结果几乎相同，说明该倍率对结局影响很小，真正瓶颈是张角开局0征兵与何进在1000秒后的一家独大。夺城统计（8种子合计）：改前黄巾夺取中立37、何进4、孙坚8、刘焉3；改后中立24、何进7、孙坚7、刘焉4、公孙瓒4、马腾3；失去城池改前83、改后85，其中何进59。两臂存活时长不同，不能直接把数字解读为对邻邦压力变大。未跑全量，未做真实浏览器验收。

## 2026-10-25：AI研究粮草底线与全境受敌回退

现象：旁观黄巾战局时，小势力长期不研究科技，张角也常常数百秒不开项目。1200游戏秒、3个种子的实测中，首个项目何进90秒，张角570～1200秒，董卓/丁原/公孙瓒/刘焉在部分种子全程0项。逐轮探针显示原因不是金钱（3种子样本中“势力金钱不足”为0次），而是`aiResearch`扣款后要求支付城保留`max(1200, 驻军×2＋800)＋G`粮：千兵城约需2800粮，而频繁出兵与运输让城池常年在800～2100粮；其次是全部普通城市都有来敌时`aiResearchHosts`返回空表。

修改（`src/engine.js`，不改存档字段、版本v22、存储键与随机序列）：

- `aiResearch`的留粮底线改为`max(600, min(驻军,400)×2)`，即最多一次满编出兵的粮草，另加君主休整留粮G；势力400钱底线、前置、报价与完成时间不变。
- `aiResearchHosts`仍优先60秒内无敌军可抵达的城市；若全部普通城市都受敌，回退到没有`critical`守城缺口的城市，全部告急才停研。`researchQuote`仍拒绝正在被攻城的支付城。

验证：`test-ai-stationed.cjs`新增2项（千兵城2000粮可立项、900粮连最便宜科技也不得立项；唯一城市受敌但未告急时继续研究），8项通过；`test-research.cjs`21项、`test-ai-governance.cjs`10项、`test-ruler-personality.cjs`17项、`test-skill-capacity.cjs`16项、`test-engine.cjs`117项、`test-scenario-184.cjs`、`test-scenario-main-engine.cjs`、`test-ai-target-scoring.cjs`5项、`test-army-strategy.cjs`33项、`test-scenario-play.cjs`、`test-ai-opportunity-strike.cjs`8项、`test-station-ai.cjs`7项通过。旁观仿真：184三种子1800秒逐60秒`validate`无错误，改后1200秒全部势力在90～150秒内立项，1800秒完成张角10、何进20～23、孙坚10～12、马腾5～9、公孙瓒5～11；190旁观600秒17方全部在研，逐60秒`validate`通过。未跑全量，未做真实浏览器验收。

## 2026-10-24：联盟索引回归修复与容量/产出快照复用

全量复核发现唯一失败为`test-diplomacy-actions.cjs`：`allianceIndex`假定`state.alliances`是数组，而“任意剧本ID”用例的最小外交状态只有`factions/cities/heroes`，`allied()`因此抛`list is not iterable`。这是2026-10-23联盟索引优化的回归（当时只跑了专项），现改为`state.alliances??EMPTY_ALLIANCES`（冻结空表）；正式战局始终带数组，行为不变。修复后该文件14项通过，全量206个`test-*.cjs`全部通过。

同一轮再收敛五处重复计算，均不改玩法、AI决策结果、随机序列、存档字段、版本（v22）与存储键：

- `cityCapacityEffects`：每城每tick的`capacity`规则行只收集一次，`maxDurability`、`recruitmentLimit`、`recruitmentBase`、`grainCapacity`、`moneyCapacity`共用；失效沿用`cityCapacityEntry`的归属、君主、内政官、驻城名单与已完成科技数签名。
- `prodSkill`：钱与粮共用同一次`production`结算快照（钱的增减不进入`production`事实）；征兵仍在粮入库后单独取快照，避免`grainFull`阈值在同tick内的口径变化。
- `cityCapacityEntry`在势力没有任何`capacity`技能来源时跳过`localHeroes`扫描（此时驻城名单不可能影响容量）；有来源时保留原签名比较。
- `world-map.js`的`travel()`改为两级`Map`（正反双向登记），不再每次`sort`+`join`拼接道路键；道路数据、地形与行军时间不变。
- `armyOrderBonuses`改用`armyOrderHeroes`索引（发令处递增版本），无军令时不再每tick扫描全部237人。

等价性：冻结`Date.now`/`Math.random`、`rngState=987654321`、400 tick，完整状态哈希（`JSON.stringify({player,war})`）与改动前副本逐位一致：184 `67fa8bfd80e0915346e61328c3b5b3c360de1828`、190 `89148efcb611bf638cf7773eb1af35afd2df6eeb`。本机同时有其它负载，wall-clock A/B波动较大；同一进程内交替三轮的中位数显示190约−5%、184约−5%～10%，仅作方向参考。

验证：全量206个`test-*.cjs`通过（总耗时264秒，`test-skill-catalogue.cjs`约103秒）；其中受影响专项`test-engine.cjs`117项、`test-diplomacy-actions.cjs`14项、`test-world-map.cjs`30项、`test-terrain.cjs`、`test-city-capacity.cjs`17项、`test-tech-capacity.cjs`7项、`test-skill-capacity.cjs`16项、`test-commerce.cjs`10项、`test-money.cjs`16项、`test-research.cjs`21项、`test-army-strategy.cjs`33项、`test-ai-governance.cjs`10项、`test-skill-caofang.cjs`、`test-skill-mingdandujun.cjs`、`test-skill-simazhao.cjs`、`test-scenario-*.cjs`、`test-battle-ui.cjs`15项均通过。未做真实浏览器帧率验收。

## 2026-10-24：战局结算与AI规划的重复运算收敛

目标为减少长局每tick与AI轮次的重复技能结算，不改玩法、AI决策结果、随机序列、存档字段、版本（v22）与存储键。全部改动经固定名册与种子（`rngState=987654321`，400 tick，冻结`Date.now`/`Math.random`）的完整状态SHA-1对照：184 `67fa8bfd…`、190 `89148efc…`，与优化前逐项一致。

- `baseArmyCombatStats`原为`ignoreDeputyAttributes`、`deputyContributionRatio`和`officerContribution`各建一次`attributes`上下文；现改为一次`skillEffects`结果供三处共读，`EFFECTS.modify`语义不变。
- `aiSquadPower`在整轮AI规划内按势力、士气、主将、兵力、副将、目标据点与目标城池缓存；`aiOfficerScore`的每次局部搜索不再重复解算同一队强度。缓存只在`tickStep`的AI段建立、段末与提前返回时清空。
- `aiArrivalTime`在AI段内按部队与目的地缓存（新派出的部队使用新id，不命中旧值）。
- `aiDefensePlan`把与来源城无关的目标筛选（`allied`/`canDispatchTo`）提到循环外，并按势力缓存`factionMoney`与`marchMoneyRate`，不再对每个城池对重扫势力全部据点。
- `effects.collect`避免每个效果行两次中间对象展开，改为先展开规则效果再条件写入`value`/`rankCityBonus`，`Object.freeze`与属性顺序保持不变；去重集合改为模块级复用（`collect`不递归）。
- 新增每tick城池容量缓存`cityCapacityEntry`：以归属、君主、内政官、驻城武将名单与已完成科技数为签名，复用`cityMaxDurability`、`cityRecruitLimit`、`cityGrainCapacity`、`cityMoneyCapacity`。容量规则无冷却，也不受状态修正影响；归属变更、武将调动、任命与科技完成都会改变签名，因此缓存不会跨状态生效。

实测（同一基准脚本，40 tick预热后600 tick）：190旁观 25.54→19.85毫秒/tick（AI轮次 105.63→66.97毫秒），184旁观 14.54→10.54毫秒/tick（AI轮次 46.01→37.86毫秒）；为三轮取优，三轮区间分别为190 19.85～21.74、184 10.54～12.00。

验证：`test-engine.cjs`117项、`test-city-capacity.cjs`17项、`test-tech-capacity.cjs`7项、`test-commerce.cjs`10项、`test-research.cjs`21项、`test-skill-framework.cjs`17项、`test-skills.cjs`12项、`test-status-effects.cjs`14项、`test-ai-governance.cjs`10项、`test-army-strategy.cjs`33项、`test-ai-target-scoring.cjs`5项、`test-scenario-main-engine.cjs`、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-scenario-play.cjs`、`test-hero-skills.cjs`21项、`test-skill-21heroes.cjs`13项、`test-unit-composition.cjs`13项、`test-attachments.cjs`17项、`test-alliance.cjs`15项通过。未跑全量，未做真实浏览器帧率验收。

## 2026-10-24：长局审计与伤兵恢复口径

开启AI的长局审计未发现新的运行或校验缺陷：184旁观3个种子各1200游戏秒（每4 tick `validate` 一次）、190旁观2个种子各900游戏秒（每20 tick 校验一次），势力科技均无重复、越权、越期或失效拨款城，钱粮兵与耐久无负数，`validate` 全部通过。

唯一发现是伤兵恢复的说明口径：实装为各项科技0.06绝对值相加后与基础0.05取较高值（单项6%、两项12%，由用户确认按加法），但军医所、乡里互助、屯戍轮休、部曲同心的描述与 `researchEffectText` 标签仍写成“由5%提高至6%”，双科技时会被误读为仍为6%。现统一为“提至6%（同类科技相加）”，UI标签改为“伤兵恢复比例”，并同步 `docs/TECHNOLOGY.md`、`docs/ARMY_COMPOSITION.md` 与通用科技扩充条目的措辞。玩法、数值、存档字段、版本与随机序列不变。

验证：`test-research.cjs` 21项、`test-technology-catalogue.cjs` 13项、`test-scenario-play.cjs`（新增功业卡网格与宽幅卡 DOM 断言）、`test-scenario-184.cjs`、`test-scenario-190.cjs` 通过；未跑全量，未做真实浏览器验收。

## 2026-10-24：功业事件横竖混排

`scenario-play.js` 的“功业事件”分类不再套用单列科技树：事件节点改由 `eventCard` 渲染，每三项中第一项为 `is-wide` 宽幅横排（左侧名称与效果描述，右侧条件与折叠详情），其余为竖排卡片；`style.css` 新增 `.scenario-event-grid` 自适应双列网格与完成态配色，视口≤420px 时宽幅卡改为上下堆叠。其余科技分类的树状结构与研究按钮不变，事件仍无研究入口。

验证：`test-scenario-play.cjs`（含功业分类 DOM 断言）、`test-scenario-184.cjs`、`test-scenario-190.cjs` 通过；本地静态服务下用浏览器打开184何进战局，实测宽幅卡336px、竖排卡164px交替排列。未跑全量。

## 2026-10-24：军法士气缺陷修复

审计发现军法的减损乘区原写在 `moraleLossRate` 内，也被“断粮”状态的士气结算引用，使断粮扣士气降低10%。现拆出 `combatMoraleLossRate`，只在交战自然流失处乘 `(1-combatMoraleLossReduction)`；断粮等独立状态保持原扣点。伤兵恢复比例经确认按科技加法累计：军医所与张角“乡里互助”、丁原“屯戍轮休”、孙坚“部曲同心”同时完成时为12%，不改为取最高值。

`tests/test-research.cjs` 新增2项断言（军医所＋乡里互助每6秒恢复12人/100伤兵；军法不减少断粮扣士气，但野战士气扣点进度低于无科技），共21项通过。`test-engine.cjs` 117项、`test-status-effects.cjs` 14项、`test-skill-kuneryoumou.cjs` 8项、`test-commerce.cjs` 10项、`test-tech-capacity.cjs` 7项、`test-technology-catalogue.cjs` 20项、`test-faction-tech-runtime.cjs`、`test-camp-wounded.cjs` 12项、`test-skill-capacity.cjs` 16项、`test-scenario-main-engine.cjs`、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-battle-ui.cjs` 15项通过。未跑全量，未做真实浏览器验收。

## 2026-10-24：通用科技扩充八项

`src/technologies.js` 通用树由27项增至35项（内政7、农业9、军事9、商业10），新增8项一次性研究：

- 学宫（内政，前置官署、赈济，1200粮/500钱/180秒）：新立项研究耗时−6%。
- 社仓（农业，前置梯田，800/350/120）：粮仓容量+15%。
- 代田法（农业，前置屯田，1000/500/150）：产粮+8%。
- 军法（军事，前置校尉营，800/400/120）：交战自然士气流失−10%。
- 军医所（军事，前置校尉营，800/350/120）：伤兵恢复比例提至6%（同类科技相加），伤兵转化+5个百分点。
- 辎重营（军事，前置牙将府，1000/450/150）：出征行军费−10%。
- 驿道（商业，前置客栈，650/300/120）：沿道路行军时间−6%。
- 河运（商业，前置漕运，1200/500/180）：出兵粮草消耗−8%。

引擎只补三条新读取点：`researchQuote` 对新立项乘 `(1-researchTime)`；`armyTravelTime` 在既有所有倍率之后乘 `(1-marchSpeed)`；`applyCasualties` 的转化率改为 `skillValue(...,'woundedRatio',CONFIG.woundedRatio)+technologyBonus(...,'woundedRatio')`。`marchMoney`、`sortieGrainReduction`、`combatMoraleLossReduction`、`woundedRecoveryRatio` 均复用既有乘区。军医所的 `woundedRecoveryRatio` 存绝对值0.06（引擎取基础0.05与科技合计的较高值），`extraEffects` 存 `woundedRatio:0.05`。`src/app.js` 的 `researchEffectText` 补新效果名称，伤兵转化按“个百分点”显示。

全树合计26150粮、12850钱、串行4200游戏秒；全科技完成后产粮+57%、粮仓容量+40%，并新增行军时间−6%、出征军费−10%、出兵粮草−8%、研究耗时−6%、交战士气流失−10%、伤兵恢复6%、伤兵转化+5个百分点。存档仍v22，无新增持久化字段；旧档已完成列表是合法子集，未开始研究使用新报价，进行中的研究保留原到期时间。

验证：`tests/test-research.cjs` 21项（学宫仅缩短新立项、读档往返、军医所转化35→40、驿道行军时间×0.94，以及上述两项缺陷修复回归）、`tests/test-technology-catalogue.cjs` 20项（分类数量、费用、效果键与前置）、`tests/test-commerce.cjs` 10项（商业10项、河运后的出兵粮草报价58）、`test-tech-capacity.cjs` 7项（社仓后粮仓9800、关口16800）、`test-engine.cjs` 117项、`test-scenario-main-engine.cjs`、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-scenario-war.cjs`、`test-scenario-play.cjs`、`test-battle-ui.cjs` 15项、`test-army-strategy.cjs` 33项通过。未跑全量，未做真实浏览器验收。

## 2026-10-24：旁观模式科技总览

旁观模式的侧边栏“科技”页原先只有说明文字，看不到 AI 势力的研究进度。现在 `src/scenario-play.js` 的旁观分支生成每方一张卡片：势力色条、已研习数/可研习总数、当前研究名与剩余秒数、进度条，`<details>` 展开显示已完成科技名与自动功业。计数使用 `E.factionTechnologies(war, owner)`，排除 `acquisition:'event'`（功业单独统计）与 `implementation:'preview'`（待接入项）；面板没有任何研究按钮，点击与选择器均不产生命令。

刷新逻辑：`refreshResearchProgress` 在 `state.player===null` 时先比较 `observerResearchKey()`（各势力已完成列表＋当前项目 id）与 `researchRenderKey`，变化才整块重绘；否则遍历 `[data-observer-research-countdown]` 只更新倒计时文本。计时器仍是每累计 1 游戏秒在 `panel==='research'` 时调用一次。样式只新增 `.scenario-observer-tech*`，沿用科技的卡片与分类观感。不改引擎、存档字段、版本、存储键或随机序列。

验证：`tests/test-scenario-play.cjs` 新增旁观断言（全部势力卡片、排除事件/待接入后的 `研习 1/31`、`研究中 · 仓廪 · 90秒`、功业 1、无 `data-research=` 按钮、倒计时随游戏时间刷新、完成后整块重绘为 `研习 2`）；`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-scenario-war.cjs`、`test-scenario-main-engine.cjs`、`test-battle-ui.cjs` 15项通过。未跑全量，未做真实浏览器验收。

## 2026-10-24：功业事件审计修复

- `dz_relief`：回合开始的解围快照原先把停在城下的任何友军都算作增援，董卓过境部队（`march.destination` 在别处）也会误触发并领取士气。现快照只收最终目的地为该城的友军，并排除撤回与溢出返程；新增回归“过境部队不计为实际增援”。
- `han_jointSiege`：实际攻城记录增加“本次伤害落在城市”判定，被混乱改打城下部队的攻击不再计入 `siegeAttackers`。
- `mt_gate`：攻占时统计参战骑兵排除撤回与溢出返程部队。
- `gs_south`：补“黄巾关口不计”回归（实现原本已在 `isPass` 提前返回之后判定，无需改代码）。
- 验证：`tests/test-faction-events-184.cjs` 21项、`test-engine.cjs` 117项、`test-scenario-184.cjs`、`test-scenario-main-engine.cjs`、`test-battle-ui.cjs` 15项通过；184旁观 `rngState=20261024` 180秒逐30秒 `validate` 通过。未跑全量，未做真实浏览器验收。

## 2026-10-24：第二批十项功业

`src/technologies.js` 再增十条 `acquisition:'event'`：`yt_fourSides`（12城、征兵+6%）、`yt_siegeCrowd`（3队/2强/150人、城防损耗+10%）、`yt_recapture`（民心+10、整备−10秒）、`han_capitalDefense`（300人、修复15%/+10%）、`han_jointSiege`（两家、好感+5/士气+3）、`dz_relief`（士气+10、增援+8%）、`mt_gate`（骑兵100、士气+10/配属−8%）、`gs_south`（白马150、新军士气+5）、`ly_hold`（民心+8、恢复+10%）、`sj_twoCities`（两城、普攻+4%）。均为0粮0钱0秒、无前置；树规模变为张角9、何进10、董卓8、马腾8、丁原7、公孙瓒8、刘焉7、孙坚8。

`src/engine.js` 接入点：

- `yt_fourSides`：`awardFactionControlTechs` 按 `ownedOrdinaryCities` 补发；`yellowFourSidesActive` 接入 `recruitmentRate` 的加法乘区，跌破12城即时暂停。
- `yt_siegeCrowd`：围城集合建立后按同城黄巾队数与人数授予并写 `city.siegeCrowd`；`siegeContributions` 对触发城内的黄巾队逐队×1.1（修正在 `reduce` 内取目标城）；围城结束或城内无黄巾围城队时清除标记。
- `yt_recapture`：`syncYellowFormerCities` 每tick把黄巾当前普通城市并入 `ytFormerCities`；`recordYellowRecapture` 在占城流程末尾授予并 `changePublicSupport(+10)`；`beginCaptureRecovery` 对名单内旧城再减10秒。
- `han_capitalDefense`：围城建立时为黄巾攻城队写 `capitalSiegeStart`（仅洛阳/虎牢/函谷且守方`hanCourt`），离城即删除；战斗循环在敌队兵力归零、据点仍属汉室且有驻军时按开始兵力≥300授予并即时恢复15%最大耐久；`wallRepairRate` 对600秒窗口+10%。
- `han_jointSiege`：非黄巾部队对守军造成实际兵损时写入 `city.siegeAttackers`；黄巾城被攻下时 `recordHanJointSiege` 要求至少两个不同非黄巾势力，参与者两两 `changeFactionAffinity(+5)`；`specialUnitMorale` 给何进新军+3。
- `dz_relief`：`reliefSites` 快照加入以该城为最终目的地的友军ID；`awardDongZhuoRelief` 在战斗循环之后判定回合结束时城下无敌军、城仍属友方且董卓为增援方，授予并给该队士气+10；`armyTravelTime` 对最终目标仍属己方的增援×1.08。
- `mt_gate`：`awardFactionCaptureTech` 把长安/潼关判定放在 `isPass` 提前返回之前，按攻占时本势力在该城城下 ≥100 的 `cavalry+xiliangCavalry` 授予；触发队士气+10；`unitTrainingDiscount` 对两类骑兵−8%。
- `gs_south`：攻下黄巾普通城市时要求触发队 ≥150 白马且已研究 `gs_whiteHorse`；`specialUnitMorale` 对编有白马的新军+5，不提高攻击。
- `ly_hold`：`awardLiuyanDefense` 在回合结束城下无敌军、城仍属己方、民心≥60、耐久≥50%时授予并+8民心；`publicSupportRate` 开600秒+10%窗口。
- `sj_twoCities`：攻下黄巾普通城市时把城名写入 `sjRaids`，两座不同即授予；`recordSunjianCityLoss` 在失去己方普通城市时清空名单；`send` 给窗口内新军写 `sjRaidBonus=true`，普攻×1.04并在部队上保留。

存档仍为v22，新增字段均为可选：`research[owner].ytFormerCities`、`sjRaids`、`hanCapitalAt`、`hanJointAt`、`dzReliefAt`、`mtGateAt`、`gsSouthAt`、`lyHoldAt`、`sjTwoAt`，军队上的 `capitalSiegeStart`、`sjRaidBonus`，据点上的 `siegeCrowd`、`siegeAttackers`。`validate` 校验时间戳与完成状态一致、旧城/连续占城名单归属与去重且不含关口、围攻标记布尔与势力合法、`capitalSiegeStart` 为正数且属黄巾、`sjRaidBonus` 为布尔且属孙坚；旧档缺字段合法，读档不重复授予。

验证：`tests/test-faction-events-184.cjs` 20项通过（新增10条行为回归与1条存档校验）；`tests/test-technology-catalogue.cjs` 12项通过（新增十条目录断言，并同步树规模）；`test-engine.cjs`117项、`test-scenario-184.cjs`、`test-faction-tech-runtime.cjs`、`test-scenario-main-engine.cjs`、`test-battle-ui.cjs`15项、`test-scenario-play.cjs`、`test-scenario-190.cjs`、`test-ai-governance.cjs`10项、`test-army-strategy.cjs`33项、`test-skill-sunjian.cjs`8项、`test-youzhou-runtime.cjs`12项、`test-liuyan-runtime.cjs`8项通过。`test-battle-ui.cjs`的旁观用例此前受 `createGame` 用 `Date.now()` 播种影响，约15%概率在9秒内无蜀军出征而失败；本次在该用例内固定 `Date.now`，断言未放宽，连跑5次通过。未跑全量，未做真实浏览器验收。

## 2026-10-24：紧急增援按目的地容量记账，不再超容量遣散兵力

`aiDefensePlan` 的 `incoming` 只统计能在攻城 deadline 内及时抵达的援军，`aiDefendFronts` 却把它当作容量占用计算增援余量；攻城进行中 deadline 会缩到几秒，所有50秒级的在途援军都被当成“不存在”，AI 每个决策轮重复派兵。190旁观1800秒曾出现44次入城溢出、约8157兵（41次来自紧急增援，3次是后方补兵进城时被此前的增援挤满），溢出部队变成无将返程兵，返程起点也满员时直接解散。修复为 `aiDefendFronts` 的 `assigned` 改为统计所有以该城为最终目的地的在途友军（`armyDestination` 判定，排除驻扎与野战中部队），deadline 仍只用于防守需求计时。不改防守需求公式、行军、入城结算、存档字段与版本。

验证：`tests/test-army-strategy.cjs` 新增“在途部队迟到也占用目的地容量”回归（33项通过；临时回退修复后该回归失败）；修复后190旁观900秒（seed 987654321）入城溢出日志为0，`validate` 与资源不变量通过（修复前同seed 1200秒为10次溢出/约1582兵、1800秒为44次/约8157兵）；`test-ai-governance.cjs`10项、`test-ai-opportunity-strike.cjs`8项、`test-station-ai.cjs`7项、`test-city-capacity.cjs`17项、`test-scenario-main-engine.cjs`、`test-allied-passage.cjs`16项、`test-engine.cjs`117项通过。未跑全量，未做真实浏览器验收。

## 2026-10-24：回转军令清理借道轨迹

`validate` 要求 `transitTrail` 非空时末端必须等于当前 `from`。部队在盟友据点原路返回、支援归队回转、联合进攻取消回转时只交换了 `from`/`to`，却保留了交换前的轨迹；长局中一旦该部队原在借道，存档校验就会报“借道轨迹无效”。修复在 `refreshSupportOrders`、`cancelOperation`、盟城不接收驻军的分支中随回转删除 `transitTrail`，与 `reverseArmyOrder`、`beginWithdrawal`、`receiveArmy` 的既有处理一致。不改轨迹生成、借道权限、行军结算、存档字段与版本。

验证：`tests/test-allied-passage.cjs` 新增“盟友目的地原路返回”回归（16项通过）；184旁观`rngState=777`1800秒、`rngState=20261024`1800秒与190旁观`rngState=777`900秒逐tick `G.validate` 均通过（修复前777档在104秒报错）；`test-engine.cjs`117项、`test-alliance.cjs`15项、`test-army-strategy.cjs`32项、`test-ai-governance.cjs`10项、`test-scenario-main-engine.cjs`、`test-faction-events-184.cjs`9项、`test-hero-skills.cjs`21项、`test-skill-force-return.cjs`10项、`test-city-capacity.cjs`17项、`test-camp-wounded.cjs`12项、`test-scenario-play.cjs`通过。未跑全量，未做真实浏览器验收。

## 2026-10-24：八家功业事件与“功业事件”分类

`src/technologies.js` 在八套势力树各新增一条 `acquisition:'event'` 节点：`yt_heaven`、`han_factions`、`dz_guard`、`mt_qiang`、`dy_might`、`gs_breakSiege`、`ly_peace`、`sj_veterans`。均为0粮0钱0秒、无研究前置，`conditionText`、`effects` 与 `details` 与既有功业同格式；树规模变为张角6、何进8、董卓7、马腾7、丁原7、公孙瓒7、刘焉6、孙坚7（同日第二批再各增一至三条，见下条）。

`src/engine.js` 只复用既有公共接口，没有按武将或城市名特判：

- 状态光环：`yellowHeavenActive` 读取 `ownedOrdinaryCities`，接入 `recruitmentRate` 的征兵乘区与 `specialUnitMorale` 的+3；`liuyanPeaceActive` 复用 `liuyanPeaceCondition`，接入 `grainProduction` 与 `publicSupportRate` 的×1.1。`awardFactionControlTechs` 在每次据点归属变化后补发一次性功业。
- 限时窗口：沿用 `factionWindow(state,owner,id,timeKey,duration)`。`researchQuote` 对 `han_factions` 的600秒窗口把时长×0.75，`recruitmentRate` 加10%；`unitTrainingDiscount` 对 `dz_guard` 的600秒窗口减15%（全兵种）与 `mt_qiang` 的600秒窗口减10%（`cavalry`/`xiliangCavalry`）；`technologyBonus('recruit')` 计入 `dz_guard` 的永久+5%；`sunjianVeteranAttack` 按 `sjVeteranWins` 每胜+1%、上限3%，`sunjianVeteranMorale` 在第3胜后的600秒窗口+5。
- 失城：`recordHanCityLoss` 在 `hanCourt` 首次失去普通城市时授予 `han_factions` 并给其余己方据点 `changePublicSupport(+10)`；失城本身仍走原扣民心流程。
- 野战：`fieldBattles` 在接战时为 `xiliang`/`bingzhou`/`sunjian` 部队建立 `eventWatch` 快照（`own`、`enemy`、`veterans`、`cavalry` 含西凉铁骑），`settleHits` 的实际伤害回填 `damaged`；`awardFactionBattleVictories` 在敌军兵力归零后按快照判定 `mt_qiang`、`dy_might`、`sj_veterans`。本轮修复了该函数末尾每tick清空 `eventWatch` 的问题：现在快照保留到目标死亡被过滤，或部队脱战后由 `fieldBattles` 统一删除，避免以少胜多条件被后期兵力重算绕过。`dy_might` 授予部队 `banner='dy_might'`，`troopDamage` 普攻×1.08、受普攻×0.95，随部队保留至入城或覆灭，不转移。
- 解围：`awardReliefVictory` 在围城快照中目标城仍属己方、城下无敌军且到达部队含≥100白马时授予 `gs_breakSiege`，此后同类解围恢复20%最大耐久；`armyTravelTime` 对最终目标仍属己方的增援乘1.05。触发当次只授予不修复。

存档仍为v22，新增字段均为可选、只在触发时写入：`research[owner].hanFactionsAt`、`dzGuardAt`、`dzGuardSince`、`mtQiangAt`、`sjVeteranWins`、`sjVeteranAt`，以及军队上的 `eventWatch`、`banner`。`validate` 校验时间戳不晚于当前时间、驻守计时不与完成状态并存、胜场为1～3的整数且第3胜必须有时间戳、`eventWatch` 结构与兵种归属、`banner` 仅允许 `dy_might`；旧档缺失这些字段保持合法，不补发也不猜测历史状态。未改存储键、随机序列与旧功业。

`src/scenario-play.js` 科技面板的分类栏新增 `events:'功业事件'`：普通分类过滤 `acquisition==='event'`，功业统一追加为一个“功业”阶段页，卡片显示条件与“达成条件后自动获得”，不显示研究按钮。`src/app.js` 荆襄玩法说明同步一句面板行为。

验证：新增 `tests/test-faction-events-184.cjs` 9项（八条功业的触发、光环开关、窗口到期、存档字段与非法值校验，含184地图 `G.validate`）；`tests/test-engine.cjs`、`test-scenario-184.cjs`、`test-scenario-main-engine.cjs`、`test-scenario-play.cjs`、`test-faction-tech-runtime.cjs`、`test-technology-catalogue.cjs`、`test-youzhou-runtime.cjs`、`test-liuyan-runtime.cjs`、`test-army-strategy.cjs`、`test-field-cast-ai.cjs`、`test-ai-governance.cjs`、`test-battle-ui.cjs` 通过。未跑全量，未做真实浏览器验收。

## 2026-10-24：AI兵种倾向与研究前置增援

`aiAttachment` 不再固定按10%/10%/10%平均配属。新增只读 `aiArmTendency` 按兵种目录的 `effects` 判定攻击/防御倾向，不按兵种名或武将特判；无既有配属兵、单队≥150人且势力资金高于400＋人数时，进攻以骑兵和弓兵为主要攻击兵种、盾兵较少，防守以盾兵为主；君主扩张/冒险提高骑兵与攻击型专属占比，安民提高盾兵与防御型专属。已解锁本势力专属兵种优先配置，攻击型专属约占24%～40%、防御型约18%～32%，带原生负面效果的专属（如未改革黄巾众）约六折；普通配属与专属合计不超过64%，确保至少36%普通兵。训练费超出可用金钱时回退为同倾向的骑弓盾混编。紧急增援传 `defense` 意图，正式攻势与集结补兵传 `attack`；配属为确定性整数，不消耗 `rngState`。`aiAttachment` 已加入只读导出供回归测试。

AI决策轮改为 `aiRecruit → aiManageOfficers → aiDefendFronts → aiResearch → aiSupplyTransport → aiExpedition`：紧急增援先于研究扣款，研究先于运输和进攻；`aiDecisionContext` 新增 `defended` 标记，`aiExpedition` 复用同一上下文，不会重复执行防守轮；防守计划仍在派兵后清缓存。

验证：`test-attachments.cjs`17项（新增攻击/防守配比与专属优先两项）、`test-army-strategy.cjs`32项、`test-research.cjs`17项、`test-commerce.cjs`10项、`test-ruler-personality.cjs`17项、`test-ai-governance.cjs`10项、`test-skill-capacity.cjs`16项、`test-ai-target-scoring.cjs`5项、`test-ai-opportunity-strike.cjs`8项、`test-ai-stationed.cjs`6项、`test-station-ai.cjs`7项、`test-field-cast-ai.cjs`6项、`test-scenario-main-engine.cjs`、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-scenario-play.cjs`、`test-battle-ui.cjs`15项、`test-skill-huangjin-generals.cjs`4项、`test-money.cjs`16项、`test-supply-transport.cjs`8项、`test-engine.cjs`117项、`test-unit-composition.cjs`13项通过。`test-army-strategy.cjs` 中150人黄巾援军的预期专属数由旧10%的15人改为新防守比例的16人。未跑全量，未做真实浏览器验收。

## 2026-10-23：联盟查询索引

行军、野战、攻城与 AI 判断几乎每步都会调用 `allied`（含 `relationAllied`），旧实现每次都线性扫描 `state.alliances`；190 开局有 120 组盟约，单个 tick 内重复扫描数十万次，是 17 方战局显著慢于 184 的主要原因。

`src/engine.js` 新增按战局状态缓存的 `allianceIndex`：`Map<势力, Set<同盟>>`，以 `s.alliances` 数组身份、长度、首尾元素和全局版本号联合校验；引擎内 `push`/`splice` 处调用 `touchAlliances` 递增版本，整体重新赋值（`filter`/`[]`）由数组身份变化自然失效，测试等外部直接 `push`/`splice` 由长度与首尾变化触发重建。`allied` 改为 O(1) 成员查询，`relationAllied` 复用同一实现。索引只存在于内存 WeakMap，不写存档，不改版本、存储键、随机序列或任何玩法判断。

等价性：固定名册种子 987654321 下，荆襄 `createGame` 1200 tick、184 旁观 600 tick、190 旁观 720 tick 的完整状态 SHA-1 与优化前逐项一致（`519c1f7…`、`7891841…`、`d81e30c…`）。性能：190 旁观 720 tick 由 39.44 降至 29.34 毫秒/tick（-26%），184 由 13.76 降至 12.70（-8%），荆襄 1.41→1.38。优化后 profile 中旧 `allied` 的 `.some` 回调自耗（约 27%）消失，剩余热点为 `skillContext`（35% inclusive）与 `aiDefensePlan`（9%）。

验证：`test-engine.cjs`117项、`test-alliance.cjs`15项（新增直接改列表后查询仍正确的回归）、`test-allied-passage.cjs`15项、`test-faction-diplomacy.cjs`22项、`test-han-coalition.cjs`2项、`test-diplomacy-actions.cjs`13项、`test-scenario-alliances.cjs`、`test-skill-diplomacy.cjs`16项、`test-ai-target-scoring.cjs`5项、`test-scenario-main-engine.cjs`、`test-army-strategy.cjs`32项通过。未跑全量，未做真实浏览器帧率验收。

附带观察（未改）：190 旁观 600 游戏秒内新建 42 个攻势、39 个进入攻城、8 个取消、27 个结束、攻占 21 城，扩张正常。AI 决策层的后续候选：正式攻势和增援没有走 `aiRoadInterception` 路径筛检，兵力需求只看原始兵力（不计双方将领强弱）；两者都会改变 AI 行为，需单独确认后再做。

## 2026-10-23：中立据点技能目标校验

184/190 全国战局可攻打无主城池。`combatTarget` 等事件把目标记为 `[目标id, 当前owner]`，无主据点即 `[siteId, null]`；`validateSkillEvents` 此前只接受势力表内的归属，长局一旦对无主城触发这类技能，`save()`/读档的 `G.validate` 就抛“交战目标记录无效”。复现：184 旁观 600 游戏秒，孙坚军围攻建业后校验失败。

`validateSkillEvents` 新增 `targetOwner` 判定，允许 `null` 归属，统一用于 `row.targets`、`attackTarget` 与 `timedTarget`；`openingTargets` 仍要求现存敌军的势力归属。技能目标、状态生成与战斗结算不变，存档字段、版本与存储键不变。

验证：新增 `test-scenario-main-engine.cjs` 回归（孙坚攻无主广陵，目标记录 `[["guangling",null]]` 且 `G.validate` 通过）；`test-engine.cjs`117项、`test-skill-sunjian.cjs`8项通过；`perf-audit.cjs` 600 游戏秒仿真后的 `validate` 由报错变为通过（15.8ms）。未跑全量，未做真实浏览器验收。

## 2026-10-23：技能触发与来源扫描性能

技能结算在每次钩子调用时都会重新展开武将绑定、拼接去重键并合并上下文，全国战局每个 tick 出现大量重复分配。本轮只改计算路径，不改玩法、存档、随机序列与页面行为。

`src/effects.js`：注册表在`createRegistry`后深冻结，新增`ruleCache`（WeakMap→hook→source→rows）缓存每个来源在指定钩子的规则行，预先记录`skillId`、冷却、去重键与是否需要上下文；`collect`在来源阵营与上下文不符时直接跳过，只有规则确实读取`when`/`condition`/`scale`时才合并`source.facts`。`eligibleRule`、效果展开顺序与`rankCityBonus`语义保持不变。

`src/engine.js`：新增`heroHasCooldownSkill`与`productionSourceIds`注册表级缓存，无冷却武将不再逐来源执行沉默/眩晕检查；`tickStep`建立`tickHookPools`，按势力与钩子缓存本 tick 的候选武将池及全量 id→名册下标索引，`skillContext`来源改用`addSource`闭包与有序合并；被`skillEvents`/状态引用但自身没有该钩子规则的武将按名册顺序插回，确保触发顺序与逐名册扫描一致。`setHeroOwner`使对应势力缓存失效，`tickStep`正常结束和 AI 外交提前返回都清空缓存。缓存只在单 tick 内复用，不写入存档。

等价性：固定随机种子与固定名册下，184（seed 42 的 60/120/300 游戏秒、seed 7/99/424242 的 120 秒）、190（seed 42 的 120 秒）与荆襄（seed 42 的 60/120/300 秒）完整状态 JSON 的 SHA-1 与优化前逐项一致。性能：固定名册 184 旁观 1200 tick 的交错 A/B 三轮均为新版更快，分别为`18.67→14.20`、`24.77→22.08`、`25.07→22.13`毫秒/tick（约 -24%/-11%/-12%；后两轮机器负载升高，以同轮配对为准）；新版最好一轮普通 tick 13.08ms、AI tick 53.84ms。优化后 profile 中`collect`11.6%、`skillContext`11.1%、`skillEffects`4.6%、`addSource`4.3%、`skillFacts`3.4%、`modify`2.7%，继续压缩收益递减，本轮收束。

验证：`test-engine.cjs`117项、`test-skills.cjs`12项、`test-skill-framework.cjs`17项、`test-status-effects.cjs`14项、`test-skill-contexts.cjs`15项、`test-skill-confirmed-conditions.cjs`19项、`test-skill-21heroes.cjs`13项、`test-skill-catalogue.cjs`（326条/652情境）、`test-scenario-main-engine.cjs`、`test-scenario-war.cjs`、`test-scenario-play.cjs`、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-battle-ui.cjs`15项、`test-world-map.cjs`30项、`test-alliance.cjs`14项、`test-ai-governance.cjs`10项、`test-army-strategy.cjs`32项、`test-ai-target-scoring.cjs`5项、`test-ai-stationed.cjs`6项、`test-station-ai.cjs`7项、`test-field-cast-ai.cjs`6项、`test-ai-opportunity-strike.cjs`8项、`test-city-capacity.cjs`17项、`test-unit-composition.cjs`13项、`test-camp-wounded.cjs`12项通过。未跑全量，未做真实浏览器帧率验收。附带发现`perf-audit.cjs`在 600 游戏秒仿真后的`validate`报“交战目标记录无效”，用优化前副本复跑结果相同，属既有长局状态/校验问题，与本轮性能改动无关，已由同日“中立据点技能目标校验”修复。

## 2026-10-23：190选势力预览对齐黄巾样式

190预览此前维护独立的`#scenario-190-*`样式，字体、势力格、详情面板和底部操作区与184不一致。现将两套预览共用的弹窗、介绍、地图、势力格、势力标题、据点/君主说明、武将格、完整名单、钱粮兵/好感详情、底部按钮和“其他人物”列表迁移到共享`yellow-*`类（`yellow-preview-dialog`、`yellow-preview-factions`、`yellow-roster-grid`等），两个弹窗保留原ID，HTML结构与事件不变；删除190独立样式块。桌面右栏由390px调整为410px，使“董卓势力 · 19人”保持单行；势力标题恢复184原有的21px字号与1px字距，并限定在`.yellow-roster`下以保持选择器优先级。只改`index.html`与`src/style.css`，不改剧本数据、玩法、存档或测试接口。

验证：`test-scenario-190.cjs`、`test-scenario-184.cjs`（8项）、`test-scenario-play.cjs`、`test-battle-ui.cjs`（15项）通过；无头Chrome检查1366、900、800、504宽度，190与184的势力格、详情滚动、底部按钮和地图均可正常显示，未跑全量，未做多设备视觉验收。

## 2026-10-23：190年反董卓联盟剧本

新增`src/scenario-190.js`与`src/scenario-190-preview.js`，主页面第三张剧本卡与独立选势力/预览弹窗。17方为董卓、袁绍、曹操、马腾、韩馥、刘备、刘岱、孔融、陶谦、袁术、孙坚、刘表、刘焉、张鲁、公孙瓒、公孙度、士燮；有主32城＋9关，14城与壶关无主。董卓4城4关，刘焉5城4关，张鲁1城1关，其余按人物表势力分城；41个据点配置压缩后的开局兵粮钱，容量校验通过。外交272条单向好感，董卓对诸侯20、诸侯对董卓15、董卓与马腾30/35，其余按旧怨与亲疏配置；关东十六方120组3600秒盟约，董卓不在盟内。

人物归属与登场状态严格读取`hero-appearances.js`的190/1节点：114名初始所属、77名未登场、22名未发现、13名在野、1名未配置、10名已死亡，237人全覆盖。114名初始所属均分配到本势力普通城市并写入`initialHeroCities`。原表属刘虞的田畴因刘虞不在237人名录，以`heroOverrides={tianchou:{assignment:'蓟(野)'}}`保留地点并改为在野，是唯一例外。君主使用显式`leaderId`并写入`rulers`；`heroes.js`的`rulerRows`补入公孙度，君主性格目录由36人增至37人。

`scenario-war.js`重构为`createApi(S,{legacy})`工厂：默认导出仍是184 API，`forScenario(def)`用`WeakMap`缓存并返回各剧本独立适配层；184的旧v1迁移、216人补齐、`label`错误文案与全部现有行为保留。190与184共用建局、校验、报价、出兵、运输、招募、外交、tick与存档结构，仅按`def`切换势力表、城市归属、初始资源、外交与盟约。`scenario-play.js`改为可切换`S/G/key`：新增`enterScenario190`，入口、确认、旁观、存储键、文案和科技标签均取自剧本定义；184导出与测试断言保持原样。`index.html`新增190入口、剧本弹窗、完整名单弹窗和`scenario-184-play-era`标题；`src/style.css`追加190弹窗布局；`src/app.js`的共享科技预览读取`scenario.technologyLabel`。190存储键为`sanguo-coalition-190-v1`，存档仍为v22 `{player,war}`，与荆襄、黄巾184互不读取。

验证：新增`tests/test-scenario-190.cjs`，覆盖身份与元数据、237人状态计数、在野/所属名单、17方君主唯一性与历史资格、32城9关与14空城、114名驻城合法性、41据点容量、272项好感和120组盟约、名册与两种玩家/旁观建局、validate与JSON往返、tick、跨剧本API拒绝、预览DOM交互。`test-hero-appearances.cjs`、`test-hero-arrivals.cjs`、`test-ruler-personality.cjs`（17项）、`test-world-map.cjs`（30项）、`test-technology-catalogue.cjs`、`test-alliance.cjs`（14项）、`test-scenario-main-engine.cjs`（13项）、`test-scenario-play.cjs`、`test-scenario-184.cjs`、`test-scenario-war.cjs`、`test-battle-ui.cjs`（15项）通过。未跑全量；未做真实浏览器验收。190旁观120游戏秒本机Node仿真约13.6秒（184约3.6秒），尚未专门优化17方AI开销。

## 2026-10-23：AI目标价值与守备战评分

原`aiTargetValue`只读产出与存粮，目标评分仅按“安全总兵力÷预计守军×价值”排序，距离权重只有0.0001；`aiAttackRequirement`也不看守方城墙、驻城防守技能、科技和政治，导致受损城池与满防都城被同等对待。现新增只读`aiTargetDefenseFactor(s,target,context)`：完整城墙且无守方减损时为1，城墙耐久比例以`0.8+0.2×ratio`折算；`stationDefenseValue`的驻城防守技能最多+15%；`siegeWear`相对`CONFIG.siegeWearPerRound`的减损（守方科技、政治、铁壁与技能）换算后最多+20%；总系数限制在0.7～1.45。`aiAttackRequirement`改为对`troops×factor`计算，`aiProjectedAttackRequirement`对`(troops+可入城在途援军)×factor`计算；`aiOperationState`、集结目标、集结放行、新建攻势、机会出击和后续补兵都使用同一门槛，受损或守将离开后自动重新放行。

目标价值在原有经济/存粮/关口分上增加君主所在城+0.15、敌方最后一城+0.3、敌方仅余一普通城与一关口且目标为普通城+0.12；已有盟友正在进攻该城（且该盟友与守方并非同盟）时-0.25，盟友入城增援不计。正式攻势评分改为`总兵力÷max(100,预计守军×factor)×价值`，并扣除各来源到集结点与集结点到目标的道路距离折算行军时间（基础6公里/游戏秒，每秒0.001分）；机会出击同样按源城到目标的直达行军时间扣分。`aiDecisionContext`新增`factors`与共享的`stations`缓存，`clearAiDecisionContext`一并清理；成功派兵后重算。所有查询均为只读、不写存档、不使用`Math.random()`或额外抽签，存档字段、版本与存储键不变，玩家操作、城市数值、兵种与战斗规则不变。

验证：新增`test-ai-target-scoring.cjs`5项（无守军满墙系数为1、城墙损伤降门槛、科技/政治/驻关技能升门槛、在途援军按容量折算、都城/末城/盟友进攻价值、集结操作按加固门槛放行）；`test-ai-stationed.cjs`6项、`test-ai-opportunity-strike.cjs`8项、`test-army-strategy.cjs`32项、`test-ai-governance.cjs`10项、`test-engine.cjs`117项、`test-han-coalition.cjs`2项、`test-ruler-personality.cjs`17项、`test-station-ai.cjs`7项、`test-field-cast-ai.cjs`6项、`test-scenario-main-engine.cjs`13项、`test-scenario-play.cjs`、`test-alliance.cjs`14项通过。未跑全量，未做真实浏览器验收。

## 2026-10-23：AI研究调度与内政任命

研究：原`aiResearch`在任意一座`critical`城时整体返回，导致前线受压时全势力停研。现改为`aiResearchHosts`只排除60游戏秒内有敌军可抵达的拨款城（防守计划`attack>0`），安全后方可继续研究，并按“非前线优先、粮草较多”排序；其他受威胁城市不再阻塞研究。AI决策轮改为`aiRecruit → aiManageOfficers → aiDefendFronts → aiResearch → aiSupplyTransport → aiExpedition`，紧急增援先于研究扣款，研究先于运输和出兵扣款，仍保留拨款城粮草`max(1200, troops×2+800)+G`与势力400钱底线。排序在原君主性格分上叠加实际受攻城市数（军事）、低金钱/低平均民心（非专属经济）与专属兵种`requires`前置链层级（路径取自`UNITS.definitions`，不写死科技或武将）。不新增存档字段，不改变玩家研究、报价、完成时间或随机序列。

内政任命：`aiGovernor`评分加入`stationedProfile(...,'governor')`的`0.8×(economy+support)`，仍以政治治理分为主，政治显著领先者不会被单项产出技能翻盘；`aiStationPlan`、`aiGovernancePlan`与`aiAppointGovernors`共用同一缓存。`aiAppointGovernors`新增`governorSignatures`人员签名（城市归属、当前任命、本城可任职驻将及有效四维、`skillGovernance.target`），签名不变即返回false，不再每0.25秒重复执行全城任命与`updateCivil`；每步生产仍由既有循环执行`updateCivil`与耐久钳制，读档、产出和任命结果不变。

验证：新增`test-ai-stationed.cjs`6项（驻城技能分桶、调往关口、后方研究、专属兵种路径、内政技能权重、人事签名）；`test-ai-governance.cjs`10项、`test-research.cjs`17项、`test-commerce.cjs`10项、`test-ruler-personality.cjs`17项、`test-skill-capacity.cjs`16项、`test-skill-xuancao.cjs`8项、`test-skill-weizheng.cjs`7项、`test-scenario-main-engine.cjs`13项、`test-army-strategy.cjs`32项、`test-money.cjs`16项、`test-liuyan-runtime.cjs`8项、`test-skill-governance-network.cjs`20项通过。未跑全量，未做真实浏览器验收。

## 2026-10-23：全国地图河流样式

共用底图的黄河、长江与支流改为分层水色：主河道外缘加入低透明度暗岸，内部使用青绿色渐变并叠加浅色水纹图案；支流改为宽浅河岸、窄水芯与淡色虚线流痕三层，并移到地名层之前，避免盖住河名。黄河、长江、汉水改用独立的河名样式（浅色描边、加大字距），长江名从江陵旁移到江陵与柴桑之间的空档，避免与城名重叠。河流几何路径、渡河道路、行军时间、城池坐标、玩法与存档均不变，天下大地图与黄巾战局共用。

验证：`node --check src/world-map-art.js`通过；`test-world-map.cjs`30项、`test-scenario-play.cjs`、`test-battle-ui.cjs`15项通过；无头Chrome检查两地总览与黄河、长江近景，未跑全量，未做多设备视觉验收。

## 2026-10-23：全国地图城池标记样式

天下大地图与黄巾全国战局的城池/关口标记统一为纸面印章风格：图标下加入柔和光晕与低透明度地面落影，二者都用SVG径向渐变而非CSS滤镜，避免此前记录的逐节点`drop-shadow`/模糊带来的拖动首帧重绘开销；城基增加暗色墙基带，大城顶部加三角旗；原先较粗的彩色光晕改为细圆环，且未选中的城池默认不显示圆环，只在悬停、选中、相邻、起点或出兵目标时出现。黄巾城市在图标右上角增加势力方形印记，中立据点改用灰褐圆环和浅色图标，不再接近底色；城市名增加浅色描边，驻军框改为浅底细边。只改`src/atlas.js`、`src/scenario-play.js`与`src/style.css`的绘制和样式；城池坐标、道路、行军、玩法、存档字段/版本/存储键均不变，荆襄名单与可玩范围不变。

验证：`node --check src/atlas.js`、`node --check src/scenario-play.js`通过；`test-world-map.cjs`30项、`test-scenario-play.cjs`、`test-battle-ui.cjs`15项通过；无头Chrome截图检查两地总览、近景及黄巾选中态，未跑全量，未做多设备视觉验收。

## 2026-10-23：山东半岛岸线与山地结构

原山东段是北岸平直、东端圆钝的大块陆地。现在黄河口与蓬莱海岬之间加入莱州湾，海岬与东端收成明确的半岛轮廓，南岸仍按下邳、广陵原有的近岸距离收束；半岛内部新增泰山、沂蒙两组示意山丘及地名，原先在渤海西部的小岛链移到海岬以北。只改`world-map.js`陆地轮廓与`world-map-art.js`共用绘制层，城池坐标、道路、行军时间、存档字段与版本不变，荆襄与黄巾战局均沿用。`test-world-map.cjs`新增莱州湾海陆点、北海图标离岸及泰山/沂蒙地名渲染断言。验证：`test-world-map.cjs`30项、`test-scenario-play.cjs`、`test-battle-ui.cjs`15项通过；用无头 Chrome 在总览及山东近景截图核对，未跑全量，未做多设备视觉验收。

## 2026-10-23：全国底图东南海岸重绘与近海小岛

共用陆地轮廓的东岸与南岸由原来的大折线改为更密的岸线：杭州湾内凹，吴与会稽仍留出完整陆地；珠江口分成两岸，雷州半岛向南探出，钦州以西收成北部湾。`world-map-art.js`在陆地路径内侧增加两层低透明度浅海描边，并在渤海（庙岛一线）、东海与珠江口外绘制七座示意小岛；小岛位于地形层之前、共用`mapScale`坐标内，不参与点击、道路、行军或判定。城池原始坐标、道路、行军时间、存档字段与版本均未变化，天下大地图与黄巾全国战局同步。`test-world-map.cjs`新增杭州湾海陆点与吴/会稽图标离岸检查，以及珠江口、雷州半岛、北部湾海陆点和南海/交趾图标离岸检查。验证：`test-world-map.cjs`29项、`test-scenario-play.cjs`、`test-battle-ui.cjs`15项通过；用应用内浏览器在136%总览及杭州湾、珠江口、渤海近景截图核对岸线与小岛，未跑全量，未做多设备视觉验收。

## 2026-10-23：攻城基础耐久下调至1.6

`CONFIG.siegeWearPerRound`由1.8改为1.6；逐队贡献、合计后K队加成、守方政治/科技/技能/铁壁及黄天当立放大顺序均不变，无新存档字段、无版本变化。同步README、GAME_MECHANICS、DEVELOPMENT参数表、SKILL_PENDING_DECISIONS、SKILL_FRAMEWORK_DESIGN及`data/skill-specifications.json`中的现值；页面玩法说明两处1.8改为1.6。另修正同一说明中普通攻击400/500/600/700人仍写未乘0.85旧值的句子，改为实际8.5/9.775/11.475/13.6点。`test-engine.cjs`中硬编码的攻城期望及半额`.9`同步改为1.6/`.8`，士气围攻上限1.8倍保持不变。

验证：`node --check`引擎、页面与测试通过；`test-engine.cjs`117项、`test-skill-lijue.cjs`4项、`test-skill-siege-council.cjs`9项、`test-skill-departure.cjs`12项、`test-skill-capacity.cjs`16项、`test-status-effects.cjs`14项、`test-skill-confirmed-conditions.cjs`19项、`test-skill-contexts.cjs`15项、`test-battle-ui.cjs`15项通过。未跑全量，未做真实浏览器验收。

## 2026-10-23：徐州东岸贴近下邳与广陵

全国底图原徐州东岸在下邳、广陵以东留出过宽陆地。现将这段海岸西收并保持城市图标完整位于陆上；长江东端闭合水带及徐州附近细河的入海端随岸线移动，东海地名移至海域。两张全国地图共用修正，不改城市坐标、道路、行军或存档。`test-world-map.cjs`新增两城至东岸距离约束，地图与黄巾页面专项通过；未跑全量，未做真实浏览器视觉验收。

## 2026-10-22：长江东岸河口收边

渤海河口处理后，长江闭合水带在广陵以南仍超过东部海岸约三十多地图单位，形成伸入海面的直角短杠。现把水带上下岸的终点分别接到海岸折线两侧，河口沿岸线闭合；附近细支流原本止于岸边，保持不变。“天下大地图”和黄巾全国战局共用此绘制修正，不改道路、渡河判定、城池坐标或存档。

验证：`test-world-map.cjs`新增两岸端点贴合东岸的几何回归；Chrome无头浏览器局部实图检查长江与细支流入海位置；相关地图和黄巾页面专项通过。未跑全量，未测玩家设备帧率。

## 2026-10-22：黄河入渤海口接缝与地图阴影

渤海湾新增后，黄河闭合水带仍越过海岸形成尖角。河口的上下岸现分别落在湾底海岸线的对应点，闭合边沿海岸连接，去掉向海面伸出的楔形。黄巾地图与全国浏览页共用此视觉修正，不改河流对应的渡河道路。

继续用Chrome无头浏览器在放大地图、4倍CPU节流下比较首次平移：城市图标、驻军框和军牌的SVG`drop-shadow`会引起显著的首次重绘成本。去掉这些阴影后，三次双动画帧测量由带阴影的109/46/82毫秒降至32/27/29毫秒；图标原有描边保留，出兵目标高亮改用金色描边。此数值是单机对比，不代表所有设备的帧率。实图截图检查了河口及城池外观；`test-world-map.cjs`25项、`test-scenario-play.cjs`与地图绘制语法检查通过，未跑全量。

## 2026-10-22：渤海湾之后的首次拖动绘制开销

上一轮缓存地图尺寸后，用户仍反馈拖动起步卡顿。继续检查共用底图：原`world-map-art.js`用整个陆地`clipPath`裁切纸纹、山脉、河流和文字；渤海湾令裁切边界内凹，拖动`viewBox`时浏览器仍须处理整组复杂裁切。现将纸纹直接填在陆地路径上，山脉与河流保持原坐标并取消整组裁切；黄河河口已收至湾底，其他装饰位于陆地内或自然接海。两张全国地图均使用此绘制层，不改海岸、据点、行军或存档。

验证：Chrome无头页面实图截图检查渤海、黄河河口、据点和文字位置，页面无异常；`test-world-map.cjs`25项、`test-scenario-play.cjs`及相关语法检查通过。无头 Chrome 的短程性能记录未复现用户设备上的明显长帧，不能据此宣称设备帧率已达标；未跑全量。

## 2026-10-22：全国地图拖动首帧布局读取

渤海湾更新后反馈首次拖动又有明显停顿。黄巾战局原先在按下时量取地图尺寸，首次有效位移仍会由`setView`再次同步读取SVG布局；现复用最近一次绘制/resize测得的宽高，拖动各帧直接用按下时尺寸计算`viewBox`。浏览页原先每次位移还会读取`getScreenCTM`与`getBoundingClientRect`；现按开始时的像素尺寸和视野计算位移，保留原拖动阈值、点击选城与缩放边界。地图内容、存档和战局结算不变。

验证：`test-scenario-play.cjs`、`test-world-map.cjs`新增首帧无重复布局读取断言并通过，两个页面脚本语法检查通过；Chrome无头真实页面分别放大并拖动黄巾地图和天下大地图，`viewBox`均变化且没有页面异常。无头交互检查不代表玩家设备的帧率验收，未跑全量。

## 2026-10-22：全国底图补绘渤海湾

共用陆地轮廓此前从辽东至青州几乎直落，北海以北的渤海湾被画成陆地。现于襄平与青州之间内凹海岸，画出辽东南岸、河北湾底与山东北岸，在海面标注“渤海”；青州区域名南移，黄河下游改在湾底入海，避免河面延伸穿过海湾。所有46城10关图标仍在陆地内，城池坐标、道路、行军和存档不变；“天下大地图”与黄巾战局共用改动。

验证：渤海湾海陆点、据点与海岸距离、共用地图标签由`test-world-map.cjs`覆盖；`test-scenario-play.cjs`及修改文件语法检查通过。用共用SVG绘制层生成局部PNG检查海湾和河口，未做真实浏览器视觉验收；未跑全量。

## 2026-10-22：黄巾地图选中操作避免全图重绘

点击城市或部队原先每次都会重建全国SVG底图，地图元素多时会造成点击瞬间卡顿。现复用已缓存的城市与部队节点，只切换`is-selected`并更新侧栏；据点归属或部队集合变化、地图节点不可用、取消出兵选目标状态时仍完整绘制，避免显示过期。战局状态、行军与存档不变。

验证：`test-scenario-play.cjs`检查切换城市/部队时地图SVG不重写且选中标记和侧栏正确；`test-world-map.cjs`及`src/scenario-play.js`语法检查通过。未跑全量，未做真实浏览器帧率/视觉验收。

## 2026-10-22：黄巾地图动态投影复用与提示同步

黄巾地图运行中每次快刷原先对同一批部队反复调用`ScenarioWar.armies`生成显示对象：地图签名、军牌布局各一次，集合变化后的全图绘制与节点缓存还会再次生成。现同一次快刷或全图绘制共用一份可见部队投影，军牌顺序、避让、位置、战局状态与存档均不变。驻扎或攻城军牌的坐标、引线与牌位未变化时不再重复写入SVG属性。另修复快刷只更新数字而遗漏城市/军队`<title>`与`aria-label`的问题；驻军和兵力变化、行军目的地与编成变化后，悬停与无障碍文字跟随当前显示状态更新，无需重建整张地图。

验证：`test-scenario-play.cjs`检查同次地图绘制仅投影一次、驻扎军牌无重复坐标写入，以及动态驻军、部队兵力与提示同步；`test-world-map.cjs`与语法检查通过。未跑全量，未做真实浏览器帧率/视觉验收。

## 2026-10-22：黄巾技能目标刷新与城市面板重建

继续检查主动技能栏时发现：上一版会记住玩家选中的目标，但当目标因战局变化被禁选后，刷新可能把已禁选的旧目标重新选中，按钮却因另有合法目标而保持可用。现恢复选择时只保留未禁用的目标；原选择全部失效时，多目标框回到首个合法目标，玩家主动清空选择仍保留空选。城市详情也使用现有`setPanelMarkup`内容比较，完全相同的显示不再重建DOM；切换城市和重开战局会清理缓存，保证目标和表单属于当前战局。不改技能报价、施放结算或存档字段。

验证：`test-scenario-play.cjs`覆盖单/多目标失效后的选择恢复、同城内容不变时不重建及切城刷新；其他相关专项见本次交付。未跑全量，未做真实浏览器视觉验收。

## 2026-10-22：黄巾主动技能栏目标校验

黄巾城市与部队详情的主动技能栏此前只按候选目标数量启用按钮；目标虽然列出，但完整引擎报价可能因粮草、仓库或技能条件失败，导致可点击却无法发动。现按`listSkillTargets`的逐目标`quote.ok`禁选目标，没有合法目标时禁用按钮，并显示具体原因。多目标下拉框预选第一个合法目标，点击时检查至少一个且不超过技能上限；栏目同时显示技能效果说明，标题改为“主动技能”以涵盖冷却中的技能。不改引擎施放规则或存档结构。

验证：`test-scenario-play.cjs`覆盖无效目标禁用、城市技能发动与冷却存档、空多目标选择不扣次数；`test-scenario-main-engine.cjs`与`test-skill-active.cjs`通过。未跑全量，未做真实浏览器视觉验收。

## 2026-10-22：黄巾旧档216人兼容

武将目录由216人扩为237人后，旧黄巾主引擎存档在`engine.validate`的人数校验处直接报“存档格式或版本不兼容”，导致入口无法接续。`scenario-war.validate`现仅对精确缺少这批21名新增武将的旧名单，以存档随机状态为确定性种子生成新增武将登场资料，补齐其技能初始运行状态，再交由主引擎完整校验；旧城市、军队、原武将、游戏时间、随机状态及版本均保留。已到登场时间的新增武将转为可招募；原所属城市已失守时不猜测新驻城。重复读档幂等，其他缺失、重复或未知武将记录仍拒绝。

验证：`test-scenario-save-compat.cjs`覆盖玩家与旁观旧档、进度保留、重复读档和损坏档拒绝；相关专项见本次交付记录。未跑全量，未做真实浏览器验收。

## 2026-10-22：黄巾局内界面更新优化

黄巾全国战局的军势、招募、外交和军情面板按生成内容比较，内容未变化时不再反复替换 DOM；切换部队、数据变化及重新进入战局仍正常刷新。军势页在旁观时会列出大量武将，减少无变化节点重建可降低连续游玩时的界面开销。地图军牌避让改用 128 地图单位网格，仅检查可能相交的军牌；候选顺序与矩形碰撞规则不变，拥挤时仍沿用原后备位置。不改模拟结算、存档字段与玩法数值。

验证：`node --check src/scenario-play.js`、`node tests/test-scenario-play.cjs`、`node tests/test-world-map.cjs`通过；专项补充静止军势页不重建、切换军队更新详情的检查。未跑全量，未做真实浏览器帧率验收。

## 2026-10-22：测试与文档同步现行版本

38个此前失败的测试文件按当前实现更新，涉及普通攻击0.85伤害节奏、征兵/产粮/税收0.75/0.9/0.67倍率、6公里/游戏秒移速、城内士气每5秒恢复、玩家招募令70秒、AI 120人试探进攻、v22兵种字段及validate将城内非运行时配属兵改编为普通兵等；只改断言和夹具，未放宽正式规则。

同步8条循环自动战斗技能冷却（张辽15、太史慈15、张宝18、李儒18、阎行18、陈珪18、郭汜18、文丑20秒）及`data/skill-specifications.json`、`SKILL_SPECIFICATIONS.md`、`SKILL_PENDING_DECISIONS.md`；修正`README.md`、`GAME_MECHANICS.md`、`MARCH_GEOGRAPHY.md`、`TECHNOLOGY.md`、`MONEY_BALANCE.md`、`CITY_BALANCE.md`、`SKILLS_API.md`、`SKILL_FRAMEWORK_DESIGN.md`与本文当前参数表中的移速、生产节奏、招募间隔和存档版本；页面内玩法说明同步，更新日志补充玩家向节奏条目。

技能目录计数同步为237人326条：当前概览、框架设计、技能接口及武将库展示快照（322条）不再写204人281条/19条未启用/216人286条；框架设计保留2026-10-18原始300条为历史基线。README与机制文档中未乘0.85的伤害示例值改为8.5/9.775/11.475/13.6，并修正README“没有可玩的全国战局”的旧描述。历史日期条目保持原样。

验证：全量201个`test-*.cjs`全部通过、0失败；`tools/report-skill-progress.cjs`仍为326/326；页面文案修改后`test-battle-ui.cjs`与`test-scenario-play.cjs`复跑通过。未做真实浏览器验收。

## 2026-10-22：AI出兵时机、野战抉择与施放优化

三项底层通用调整，均不针对具体武将或城市，不改存档字段、版本与存储键：

- **接敌前预放自身增益**：`aiArmyRoadState`/`aiArmyContactTime`/`aiContactLead`按同一路段的位置与速度估算最近敌军的接触时间。`aiCastFieldSkills`中的纯自身增益（selector为`self`且所有packet目标为`self`）不再一律等到交战或抵城，而是在接触时间不超过`fieldCastLead`时提前施放；`fieldCastLead`取min(`CONFIG.aiInterval`, 效果中最短packet/status时长÷2)，使增益覆盖接战且不空烧冷却。攻击类、给敌军挂状态类及self+enemy复合技能不受影响，仍按原评分施放。
- **机会出击道路筛检**：新增`aiRoadInterception`，用一个只读探针部队按`armyTravelTime`计算源城到目标的到达时刻，汇总所有会在抵达前与探针相遇的敌队兵力。`aiOpportunityStrike`在计划兵力达到目标门槛后再检查：存在拦截且出击兵力低于`aiTroopRequirement(拦截兵力)`时跳过该源城；拦截较弱时不阻止出击。探针不写入state，不新增字段。
- **止损释放攻势名额**：`aiExpedition`计算名额时只统计未判定hopeless的战役，`mayOpenOperation`的"已达需求"检查同样只看存活战役。已止损的战役及其部队保持原命令继续攻城，只是不再占联合进攻上限；守方被削弱后原战役可恢复追加。

验证：`test-field-cast-ai.cjs`6项（新增"远处行军不烧buff、接近后提前施放一次"）、`test-ai-opportunity-strike.cjs`8项（新增强拦截否决、弱拦截放行）、`test-army-strategy.cjs`32项（新增止损后释放名额并不得召回原部队）、`test-ai-governance.cjs`10项、`test-station-ai.cjs`7项通过；`test-scenario-main-engine.cjs`、`test-scenario-play.cjs`、`test-scenario-184.cjs`通过；`test-engine.cjs`99项通过、18项既有旧断言失败（与本批无关，失败数不变）。未跑全量，未做真实浏览器验收。

## 2026-10-22：目录整理

根目录原本堆着约245个文件，现按类别归入子目录：18个源码与2个样式→`src/`，201个`test-*.cjs`与`testing-fixtures.cjs`→`tests/`，5个Node工具脚本→`tools/`，`skill-specifications.json`与《三国志14+武将资料表.xlsx》→`data/`，16份设计文档→`docs/`。根目录只保留`index.html`、`README.md`、`agents.md`、`更新日志.md`与`outputs/`。

同步更新：`index.html`的CSS与脚本引用加`src/`前缀；tests与tools内`require('./源码')`改`require('../src/源码')`，`fs.readFileSync`源码/`index.html`相对路径同步；`tools/report-skill-progress.cjs`与`tools/report-skill-decisions.cjs`的`data/skill-specifications.json`、`docs/`输出路径改`../data`、`../docs`；`tools/export-relationships.cjs`输出改`../docs/RELATIONSHIP_TABLE.md`；docs内对`outputs/`的引用改`../outputs/`，`node test-`命令改`node tests/test-`；agents.md的目录结构、文件职责、文档索引与验证命令全部同步。`src/hero-appearances.js`中`outputs/武將登場位置_20200209.xlsx`是数据出处字符串，`outputs/`仍在根目录，保持不变。

改动为纯文件移动与路径替换，不修改任何玩法、数值或存档逻辑。移动前整目录备份：上级目录`小游戏-backup-20261022.tar.gz`。

验证：src/tools/tests全部文件`node --check`通过；关键专项12套通过（test-world-map、test-battle-ui、test-skills、test-skill-framework、test-status-effects、test-skill-21heroes、test-scenario-184、test-scenario-main-engine、test-hero-appearances、test-hero-arrivals、test-hero-library、test-scenario-play）；`tools/report-skill-progress.cjs`仍报326/326，`tools/report-skill-decisions.cjs`、`tools/audit-station-cast.cjs`可运行，`tools/export-relationships.cjs`输出与移动前逐字节一致；真实浏览器打开index.html无脚本错误、18个模块全局齐备、技能注册表326、黄巾名册237。

全量201个测试文件：163通过、38失败。失败文件清单与移动前备份逐一比对完全一致（把同一38个文件在备份目录按旧路径重跑，失败集合与报错类型相同），故38个失败均为既有玩法断言漂移（伤害曲线、节奏倍率0.9/0.75/0.67、技能数值、旧档版本号等，此前批次只跑专项未跑全量所致），与本次整理无关，未做修复。`tools/simulate-whitehorse.cjs`仅通过语法检查，未完整运行。

## 2026-10-22：AI机会出击

问题：小势力（据点不足8个）的`aiOperationLimit`为1。`aiExpedition`只在`activeStates.length<limit`时设置`mayOpenOperation`，且已有攻势时`target`始终指向该攻势，因此只要存在任何联合进攻（包括已停止追加的败势），AI就不再评估其他目标，即使相邻敌城是空城。实测七城势力对进行中的攻势之外的相邻空城不会派出一兵。

修复：新增`aiOpportunityStrike(s,owner,context,excludeTarget)`，仅在`aiExpedition`已选中一个进行中的攻势、且本轮没有新建联合进攻时调用一次，遍历所有非盟友、可进军的敌方据点。预计守军=当前驻军＋`aiTargetReinforcements`（在途可入城援军）；所需兵力`goal=max(150,ceil(aiTroopRequirement×1.15))`，超过400（普通单队上限）则跳过。对每个相邻己方源城检查`rulerAllowsOffense`、`aiDefensePlan`中`attack===0`且非`critical`、派出后仍满足守军预留，再用`aiExpeditionPlan(s,c,goal,target)`按攻城目标组建一队（沿用攻城技能选将、带兵上限与粮钱预算），确认总兵力≥goal后直接`send`。机会出击不创建`operation`，不进入`operationGroups`，因此不占联合进攻名额；同一目标已有本方在途部队时跳过。目标按`aiTargetValue`（空城+0.05、守军每多1人−0.0005）取最优，确定性tie-break；日志为“军趁X空虚，从Y直接出击”。

机会出击的目标选择是确定性的，但出手按势力侵略性概率门控：选出最优目标后调用`aiOffenseChance(s,owner,target)`，再用`combatRandom(s)`掷一次；未通过则本轮返回、不派兵，下轮AI决策重新评估，随机状态照常推进。`aiOffenseChance`沿用正式攻势的概率来源（君主扩张值，反黄巾联盟对黄巾目标×1.5），未指派君主时按旧策略为1且不消耗随机数，因此无君主的既有测试保持确定性。该门控不改变正式攻势的目标选择、集结、止损与120人试探规则，也不改存档字段、版本与存储键。该路径仍是机会规则而非必然行为：每轮最多派出一支，正式攻势补兵优先，任一条件不满足、掷骰未通过或本轮正在新建联合进攻时不发动。

验证：`test-ai-opportunity-strike.cjs`6项——已投入攻势的七城势力仍直接夺取相邻空城且联合进攻仍为1场；源城受攻时不派；预计守军超过单队门槛时不派；完整AI tick同样触发；君主侵略性掷骰通过时照常出击；掷骰失败时不派兵、不写日志、不消耗兵力。`test-army-strategy.cjs`31项、`test-ai-governance.cjs`10项、`test-scenario-main-engine.cjs`、`test-scenario-play.cjs`、`test-station-ai.cjs`7项、`test-field-cast-ai.cjs`5项、`test-skill-21heroes.cjs`13项通过；`test-engine.cjs`99项通过、18项既有旧断言失败（与本批无关）。未跑全量，未做真实浏览器验收。

## 2026-10-22：21名新武将26条技能实装

皇甫嵩～羊祜21人的26条技能按`skill-specifications.json`实装进skills.js运行目录，技能总数300→326、运行目录204人→237人。逐条说明：

- 皇甫嵩：长社火攻（事件包：burn8秒/panic5秒/敌士气−4）、温恤持重（驻城伤兵比例+10个百分点、驻城/在途武将受伤概率减半；城防修理+20%）。
- 朱儁：声东击西（攻城贡献+15%）、名将（士气下限80）。
- 卢植：儒宗（研究粮耗−10%、研究时间−12%）、持重（受伤概率免疫）。
- 祖茂：赤帻诱敌（10%概率替主将拦截受伤，副将位）。
- 张燕：黑山飞燕（山地行军提速、地形减速减半，攻防修正随兵数）。
- 鲍信：济北死士（死士状态：增伤+减伤，副将位）。
- 曹纯：长坂追锋（虎豹骑类骑兵移速+20%、冲锋加成、追击增伤）。
- 陈到：白毦卫（盾兵减伤、紧急驰援事件包）。
- 霍峻：葭萌孤守（低耐久城防减伤、城下伤兵恢复）。
- 邓芝：和合二国（结盟报价概率/上限/持续提高）。
- 曹彰：黄须骁勇（武力优势时增伤）。
- 刘封：副军之勇（副将有效属性贡献提升）。
- 孟达：房陵攻心（攻城耐久贡献+10%）。
- 孟获：南蛮王（蛮地增伤）、南中归心（南中治理：征兵、民心恢复）。
- 祝融：飞刀（反击增伤）。
- 公孙度：越海割据（海运提速、运输费用减免）。
- 公孙康：辽东守成（边境驻守减伤、城防耐久上限、攻城磨损减免）。
- 貂蝉：闭月离间（主动技能：离间敌军、混乱）。
- 夏侯霸：车骑疾驰（出征后移速提升、拦截）。
- 诸葛恪：东兴堤（大堤筑城：城防上限+20%、修理+25%、围城下减伤）。
- 羊祜：怀远（治理范围光环：民心、产粮、征兵）、平吴之策（研究、征兵、金库容量、水利行军加成）。

实现全部走既有公共接口（MOD/AURA/STATUS/E/ACTIVE/ATTR等），未新增引擎专用分支；技能值、钩子与条件均在既有目录内，不写存档字段、不改存档版本与存储键。

引擎同步：`skillContext`/`skillEffects`增加可选registry参数并默认用`SKILLS.registry`实时目录，全国剧本建局与读档同样看到这326条技能；城市被围上下文的`morale`钩子补齐城下士气类事实。荆襄11将名单与数值不变。

验证：新增`test-skill-21heroes.cjs`13项，覆盖全部26条技能的修正类效果、军议、出征状态、事件包、外交报价、主动施法、研究/容量/运输减免、驻守与野战条件。连同`test-skills.cjs`、`test-skill-framework.cjs`、`test-status-effects.cjs`、`test-scenario-184.cjs`12项、`test-scenario-main-engine.cjs`13项、`test-hero-library.cjs`3项通过。`test-scenario-main-engine.cjs`的通用研究断言同步卢植儒宗（洛阳研究粮耗400→360）。荆襄存档名单锁定11名荆襄武将，含21名新武将的测试状态不追求荆襄validate往返，存档迁移兼容由`test-skill-catalogue.cjs`覆盖。`SKILL_SPECIFICATIONS.md`统计段由`report-skill-progress.cjs --write`刷新为326/326。未跑全量，未做真实浏览器验收。

## 2026-10-22：AI技能攻防决策

AI驻守与攻城决策现在读取技能目录的hook/when/condition/effects做通用评分，不包含任何武将特判。驻守评分按效果类型分桶：防御类效果（减伤、驻守普攻加成、`grantStatus`/`sustainStatus`/`grantUnitEndStatus`给围攻者的负面状态）计入防御分，产粮/税收类计入经济分；承压上下文（正被围、战斗中、城防耐久低）按`besieged/fighting/durabilityRatio/battle`估值，因此只对关卡生效或只在低耐久生效的效果在普通城市自然得0分。`aiStationPlan`用该评分把技能型驻将优先调往承压关卡/城市（评分≥12时优先于常规治理调遣），`aiDefensePlan`把驻守技能评分按比例计入防守预留，降低被攻据点的守军需求。AI攻城施放沿用既有`aiCastCitySkills`，对行军敌人与相邻敌城的施放价值评分已并入本批基线。

AI攻城选将改为目标感知：`aiOfficerScore`、`optimizeAiOfficers`、`aiExpeditionPlan`新增objective参数；目标为敌对城市时，抽出`aiSiegeDetails`以真实攻城上下文（`{battle:'siege',targetKind:'city',damageKind:'normal',opponent}`）计算各队damageDealt修正，抽出`aiSquadPower`统一单队战力公式。`aiExpeditionPlan`按修正后战力重排将领顺序，攻城专长将领带最大队；换将与配副将评分同步使用该上下文；无目标、目标非敌对或技能条件（如目标存粮）不满足时保持原统率/武力/智力排序与评分。`aiSafePlan`把进攻目标透传给配队，防守增援（objective为null）不受影响。

随军施放补齐：新增`aiCastFieldSkills`，对带兵在外的AI武将（非玩家、非调遣/败退）按`when.unitKind`含`army`的`cast`规则评分施放，白名单`AI_FIELD_CAST_HANDLERS`沿用施放动作适配器（`castPacket`/`castStrike`）；施放对象由既有`activeTargets`选择器（roadEnemy/battleEnemy/currentEnemy/self等）决定，野战上下文由`sameBattle`/`battleTerrain`推导。为避免行军途中空烧冷却，纯自身增益（选择器与包目标均为self）只在已交战（fighting/fieldTarget/已到城下）时施放，其余（攻击路上敌军、给敌军挂负面状态）随时可施放。`aiCastScore`抽出可选`packetWeight`参数：驻城施放假定为0.2抑制包修正权重，野战施放取1，因为增益本身即施放目的。单次出击类技能（`sortieUses`）仍走`castSkill`统一扣次与冷却。`归军`（redirectArmy）与`赵云救主`（supportArmy）两个handler暂不在白名单内，故不施放。

验证：新增`test-station-ai.cjs`7项——驻守技能在受损关卡得防御分、普通城市得0分；驻防降低被攻城守军预留；承压关卡调入技能型驻将；驻守与攻城选将源码块不含任何武将ID；攻城评分只对敌对城市目标生效且随目标存粮条件变化；攻城专长领最大队；AI施放火计命中路上敌军、困城模式命中相邻敌城。新增`test-field-cast-ai.cjs`5项——行军中的自身增益不施放、进入野战后施放并扣冷却；野战中向战场敌军施放攻击包并挂状态；单次出击技能对路上敌军只打一次、用尽后`skillAvailability`报`sortieUses`；玩家部队不被驱动；随军施放源码块不含武将ID。`test-ai-governance.cjs`10项、`test-army-strategy.cjs`31项、`test-skill-road-cast.cjs`8项、`test-skill-choice.cjs`12项、`test-scenario-main-engine.cjs`、`test-scenario-184.cjs`通过；`test-engine.cjs`99项通过、18项既有旧断言失败（伤害曲线、节奏、招募令、道路、士气等，与本批无关）。未跑全量，未做真实浏览器验收。

## 2026-10-22：武将目录扩充21人

全局武将目录新增皇甫嵩、朱儁、卢植、祖茂、张燕、鲍信、曹纯、陈到、霍峻、邓芝、曹彰、刘封、孟达、孟获、祝融、公孙度、公孙康、貂蝉、夏侯霸、诸葛恪、羊祜，共21人，目录由216人增至237人。四维参考本地《三国志14+武将资料表.xlsx》，按现有梯度调整，不直接照搬参考值；21人技能栏留空、带兵上限400，不进入荆襄11将试玩。出场资料同步新增21人，公共目录237人；黄巾初始所属由60人增至66人，分类为66名初始所属、125名未登场、41名未发现、4名在野、1名未配置。黄巾剧本驻军同步：张燕随张角驻南皮，皇甫嵩、朱儁、卢植、鲍信随何进驻洛阳，祖茂随孙坚驻下邳。

关系目录新增21条默认倾向与47条指定君主倾向，全部为draft游戏初稿；编辑表由216人、649条关系规则增至237人、717条规则，6条原有备注保留，另存`武将编辑表.20261022-before-21heroes.xlsx`作为修改前备份。逐人系数与来源见RELATIONSHIPS.md、HERO_BALANCE.md。武将库展示快照已按编辑表G:J同步21人的技能名字/效果文字（26条非空技能栏），当日稍后已全部实装进主引擎（见上方同日记录）。

引擎日历恢复为`CONFIG.calendarMonthSeconds=100`，即每月100游戏秒、全年1200游戏秒；`createGame`补齐城市`moraleRecoveryClock:0`，使新局对象与validate往返结果一致。荆襄存档、黄巾存档版本与字段不变。

验证：`test-hero-appearances.cjs`、`test-hero-arrivals.cjs`（18项＋士燮在野）、`test-scenario-184.cjs`、`test-scenario-main-engine.cjs`、`test-relationships.cjs`（21项，237人×45君主）、`test-hero-library.cjs`、`test-skill-annual-growth.cjs`（9项）通过。`test-scenario-war.cjs`仍在既有“15秒后应进入field”断言失败（实际仍在march）；`test-engine.cjs`99项通过、18项既有旧断言失败（伤害曲线、节奏、招募令、道路、士气等，与本批无关）。未跑全量，未做真实浏览器验收。

## 2026-10-22：AI目标评估与出兵收敛

AI正式攻势的目标防御改为“当前驻军＋已在途援军”：只有非驻扎、非野战、非撤离且目的为该城的本势力部队计入，并按城池容量截断。集结门槛、集结放行与新建攻势均使用预计守军，已在途援军不再被当成额外收益。目标评分按安全可用兵力除以预计守军（至少100）再乘据点价值；价值由征兵速率、产粮速率、存粮和关口修正组成，总加成封顶22%。多个可行方案仍按评分、势力进攻权重与存档随机序列选择。

为已有攻势补兵时按集结城优先、其余来源到集结点的道路距离由近到远排序；新增兵力达到攻势目标（预计需求的115%，至少400）后停止追加，单队可略超。该上限只约束AI新增波次，已出发部队不撤回，也不改变防守、运输或玩家操作。`aiAttackRequirement`保留当前驻军语义，新增`aiTroopRequirement`、`aiTargetReinforcements`、`aiProjectedAttackRequirement`、`aiTargetValue`；2026-10-23起这些门槛再乘`aiTargetDefenseFactor`，目标评分同时扣除行军时间计入战略价值。

验证：`test-army-strategy.cjs`31项、`test-ai-governance.cjs`10项、`test-engine.cjs`97项通过（另20项为既有旧断言失败，与本改动前相同）、`test-han-coalition.cjs`2项、`test-supply-transport.cjs`8项。未跑全量，未做真实浏览器验收。

## 2026-10-22：AI粮钱运输与黄巾产粮恢复

黄巾全国AI每轮治理时独立评估运输，不占用也不要求联合进攻：优先补给受攻或粮草不足的前线，扣除已有在途货物，来源城须保留本地驻军及下一次出兵所需粮草；后方金库达到高水位时也会向低库存据点转运，避免满库停收。每个AI按据点数最多维持1～3支运输队，运输仍只走全程己方道路，沿用失路损失及目的仓库满后等待入库规则。

黄巾全国战局基础产粮由`grainRate×0.75`恢复为`grainRate×0.9`，即提高20%，缓解单城势力开局粮草不足。荆襄产粮仍为`0.75`，两种战局征兵仍为`0.75`、税收仍为`0.67`；原始城市数值、容量、库存及存档结构均不改变。

验证：`test-supply-transport.cjs` 8项、`test-ai-governance.cjs` 10项、`test-army-strategy.cjs` 29项及`test-scenario-play.cjs`通过。未跑全量，未做真实浏览器验收。

## 2026-10-21：黄巾粮钱运输队

黄巾全国战局的己方据点详情新增粮钱运输。玩家分别填写整数粮草和金钱，通过列表或地图选择己方道路连通的己方据点；资源发车时从来源城原子扣除，运输队不带兵、不占武将、不参与战斗，按地理道路有效距离及基础速度逐段推进。目的仓库或金库暂满时，未入库货物保留在城外等待；当前或下一段据点失守时运输队及剩余货物损失。荆襄界面不开放此功能；AI主动运输规则见上方2026-10-22记录。

主引擎存档升至v22。全国战局新增`supplyTransports[]`与`nextSupplyTransport`；每队严格保存`id/owner/origin/destination/route/leg/progress/grain/money`。v1～v21全国旧档补空运输列表和初始ID，不移动或补发任何库存，重复读档幂等；非全国战局拒绝运输字段。

验证：相关文件语法检查通过；`test-supply-transport.cjs` 5项与`test-scenario-play.cjs`通过。`test-engine.cjs`仍有节奏、暴击、士气字段等既有旧断言失败，97项通过；`test-scenario-war.cjs`仍在既有野战阶段断言失败。未跑全量，未做真实浏览器验收。

## 2026-10-21：AI双线攻势与止损

控制至少8个据点的AI势力最多可同时维持2场联合进攻。只有现有攻势已达当前正式门槛，或已经进入明显败势而停止追加时，才评估第二场。新攻势不得复用现有目标或集结点，仍需独立通过守军预留、多面前线、武将、钱粮、道路及正式攻势兵力门槛。不足8个据点时仍最多1场。

已进入`attack`阶段的联合进攻，以各队当前兵力乘士气伤害倍率作为有效投入，并与目标当前攻势需求乘守方士气倍率比较。有效投入低于需求的65%时，AI不再为该战役派遣后续波次；已在途或交战的部队不撤回。守方后续被削弱、比例重新达到65%后，可恢复追加。新规则不写存档，旧档中已有多场攻势也照常保留。

验证：`engine.js`、`test-army-strategy.cjs`与`app.js`语法检查通过；`test-army-strategy.cjs` 29项、`test-ai-governance.cjs` 10项全部通过。按要求未跑全量，未做真实浏览器验收。

## 2026-10-21：AI出兵第一批优化

AI新建攻势时先从安全可用总兵力已达正式门槛的目标／集结点中选择；只有场上没有任何可行正式攻势时，才从其余候选中尝试120人骚扰。紧急增援的容量占用改为只统计能在本次来袭截止前抵达的非集结部队，驻营、交战中、集结中或赶不上的部队不再阻止近处援军出发。

防守增援与后方补充因城市容量截断派兵量时，兵种配属按实际出征人数重新计算。同一势力的单次AI出兵决策内复用防守计划和友方路线；每次成功派兵后立即清空缓存，后续判断使用新状态。不新增存档字段，不改攻势门槛或守军预留；候选池改变后仍只使用存档`rngState`抽签，不引入新随机源。

验证：`engine.js`、`app.js`与`test-army-strategy.cjs`语法检查通过；`test-ai-governance.cjs` 10项全部通过；`test-army-strategy.cjs`新增的3项及其他22项通过，既有1项存档往返仍因旧夹具缺少`moraleRecoveryClock`失败。`test-engine.cjs`的97项通过，其余失败为节奏、暴击、招募令、移速、士气恢复字段及已实装试探攻城对应的旧断言，本次未放宽或顺带改写。按要求未跑全量，未做真实浏览器验收。

## 2026-10-21：招募官下拉框刷新修复

荆襄与黄巾战局的招募界面不再在每次定时刷新时无条件替换招募官下拉框。生成内容未变化时保留原DOM；下拉框正在操作时即使招募数据变化也延后重绘，选择提交后再刷新成功率与可招募状态，避免原生下拉菜单自动关闭。战斗时钟、招募概率、招募令与存档均不变。

验证：`app.js`、`scenario-play.js`语法检查及`test-scenario-play.cjs`通过；`test-battle-ui.cjs`在既有存档往返断言处因新字段`moraleRecoveryClock`与旧夹具不一致而失败，发生在本次招募交互检查之外。未做真实浏览器验收。

## 2026-10-21：整体节奏与循环战斗技能

统一基础速度由7.5降至6公里/游戏秒，适用于行军、调遣、返程及败退归队；普通攻击`troopBaseDamage`统一乘0.85。征兵/产粮基础倍率为0.75，税收为0.67，城市原始速率不改写。日历改为每月120、每年1440游戏秒。玩家招募令由每60秒恢复改为每70秒；AI招募仍每60秒一次。循环自动战斗技能调整：张辽「辽来辽来」25→15，太史慈「神射」30→15，张宝「地公将军」35→18，李儒「鸩谋」35→18，阎行「折矛奋击」30→18，陈珪「离间合兵」35→18，郭汜「逞凶」35→18，文丑「追骑劲射」35→20。

城市与关口新增可选持久化字段`moraleRecoveryClock`：和平累计5游戏秒恢复1点士气，最高100；实际攻城立即清零，脱战后重新累计。缺字段的旧档补0，非法或达到周期上限的值拒绝导入；城池易主时清零，超过100的已有士气不被自然恢复改低。

## 2026-10-21：AI试探攻城

`aiExpedition`在安全可用总兵力不足正式攻势门槛时，可调用`aiHarassment`从相邻前线派一名武将率120人普通进攻。源城须无60秒内来袭、无关键防守缺口，且扣除防守预留后至少有420人；同一目标已有本势力部队时不重复派遣。试探队不写入`operation`，因此没有新存档字段、集结等待或自动撤退，完全沿用普通行军、攻城、败退和存档规则。

## 2026-10-21：AI集结门槛防停滞

AI联合进攻达到计算出的最低攻势兵力即转入攻击，不再要求严格超过。首轮出兵的随机投入不得把原本可达门槛的安全方案削到门槛以下，避免源城在派兵后因守军预留升高而无法补足、集结队伍空等300秒再返程。前线守军预留、多面压力、武将与钱粮限制均未放宽。

## 2026-10-20：农业科技产粮调整

农业树六项产粮科技各提高1个百分点：井田6%、梯田7%、引水渠7%、水车9%、屯田9%、均田11%，全部完成共增加49%。荆襄与黄巾全国战局的研究面板均读取`technologies.js`的数值和说明，局内显示随目录同步更新；存档结构不变。按用户要求未运行测试，相关研究断言已同步新数值。

## 2026-10-20：多队攻城的守军反击衰减

主引擎新增`CONFIG.siegeCounterattackPerExtraArmy=.15`与`siegeCounterattackMinimum=.5`。同一据点本轮同时存在N支有效攻城队时，守军对每一队的最终普通反击伤害统一乘`max(.5,1-.15×(N-1))`；一至五队依次为100%/85%/70%/55%/50%，更多仍为50%。队数取本轮攻城快照中已抵达、未进入野战且仍有兵力的部队，不使用仅≥150人的城防损耗加成计数；倍率在现有暴击、技能和属性结算后应用。攻城方伤害、耐久损耗、士气围攻、野战及存档均不变。

验证：`engine.js`与`test-siege-counterattack.cjs`语法检查、`node tests/test-siege-counterattack.cjs`通过；按用户要求未跑全量测试。未做真实浏览器验收。

## 2026-10-20：黄巾关键军情与功业提示

黄巾右侧军情改为关键事件摘要，只显示真实出兵、攻下据点、普通研究完成、事件科技达成及重要外交；占城长说明压缩为“某势力军攻下某城”，暴击、逐次伤害、技能过程、治理调遣和预计行军时间不再进入该面板。主引擎的真实出兵日志同步去掉费用、编成与预计时间，触发型科技统一记录“某势力达成关键科技”。地图左上角的普通研究完成提示由8秒改为10个游戏秒，并新增全势力事件科技提示；通过科技目录的`acquisition:'event'`识别，旁观模式同样显示，同时达成可并列。进入战局和读档时先快照已有完成项，不重复弹出历史功业；提示仅为页面会话状态，不新增存档字段。

验证：`scenario-play.js`与`engine.js`语法检查、`test-scenario-play.cjs`、`test-research.cjs`、`test-faction-tech-runtime.cjs`、`test-youzhou-runtime.cjs`、`test-liuyan-runtime.cjs`及`test-han-coalition.cjs`通过。未做真实浏览器视觉验收。

## 2026-10-20：黄巾出兵输入草稿保持

黄巾全国战局的城市详情会按秒刷新实时数值；此前刷新恰好发生在总兵力输入期间时，表单会按默认值重新生成，玩家填写的数字因此跳回400。现在每座城市在页面会话中保存总兵力与各兵种输入草稿，详情重绘、切换栏目或城市实时数值刷新后恢复原输入；空输入也保持为空。成功出兵后清除来源城市草稿，重开或重新进入战局时清空全部草稿。该草稿不写入存档，不改变出兵上限、费用或编成校验。

验证：`scenario-play.js`语法检查与`test-scenario-play.cjs`通过；回归测试填写275总兵力、25骑兵后强制重绘城市详情，确认两项数值保持。未做真实浏览器交互验收。

## 2026-10-20：地图科技状态提示

黄巾全国战局左上角“天下战局”卡片新增科技状态行。玩家势力未研究时显示“科技 · 暂无研究”，研究中显示科技名与向上取整的剩余游戏秒；检测到当前研究进入已完成列表后，显示金色“研究完成 · 科技名”10个游戏秒，再回到空闲状态。暂停会冻结这段游戏时间，因此完成提示不会在暂停时消失。旁观模式显示各势力自主研究，不冒充某一玩家势力的研究进度。提示只读取既有`research`状态，不新增存档字段或结算逻辑。

验证：`scenario-play.js`语法检查及`test-scenario-play.cjs`通过；DOM适配检查覆盖空闲和研究中状态，并静态检查完成提示分支。未做真实浏览器视觉验收。

## 2026-10-20：据点与道路热路径索引

主引擎的`city(state,id)`与`linked(a,b,state)`改用仅存于内存的索引：据点按战局对象和`cities`数组引用惰性建立，调用方替换城市数组时自动重建；道路按三套静态道路数组分别建立双向邻接表。此前行军、战斗、技能和全国AI中的每次据点查询都会线性扫描最多56个据点，每次相邻判断也会扫描完整道路表，部队与规划次数增加后会放大为持续开销。索引不写入存档，不改变城市、道路、寻路结果或随机序列。

`aiDefensePlan`同时复用同一次防线计算中的到达时间，避免筛选60秒内敌军后为截止时间再次计算相同路线。固定种子黄巾旁观新局、首轮全国AI决策的本机冷启动测量约由474毫秒降至315毫秒；该数值用于同机前后对比，不代表浏览器帧率。`test-engine.cjs`、`test-ai-governance.cjs`、`test-army-strategy.cjs`与`test-world-map.cjs`通过；未做真实浏览器帧率验收。

## 2026-10-20：黄巾全国战局其余势力专属科技与兵种接入

黄巾剧本原为预览的张角、何进、董卓、马腾、丁原、孙坚六套专属树共35项（其中含4项事件功业）全部加入主引擎研究目录；五种专属兵种与既有白马义从使用统一出征编成、费用、战斗、伤亡、入城和存档字段。普通研究采用明确的首版粮钱与耗时平衡值；事件科技只由战局条件授予。存档升至v21，旧档缺失的新兵种计数字段补0，不授予兵力或科技。新增单次出征飞熊军冲阵、黄巾入洛、汉室三城功业、董卓入京奖励、马腾关陇控制、丁原守城功业和孙坚破虏等结算；技能/科技效果仍由主引擎派生，不写回城市基础速率。

相关验证：`test-faction-tech-runtime.cjs`、`test-unit-catalogue.cjs`、`test-unit-composition.cjs`、`test-attachments.cjs`、`test-scenario-war.cjs`、`test-research.cjs`。本次未做真实浏览器视觉验收。

## 2026-10-20：全国战局结算与侧栏减负

主引擎只在城市本步实际遭受攻城时计算攻城民心下降率，且只有本步存在非攻城时间时才计算恢复率；此前每个模拟小步都为全部城市计算两套民心技能效果，之后才乘以零。玩法结果和保存字段不变。黄巾侧栏只在“军势”页投影部队列表，并在同次刷新中复用该投影；其他栏目不再额外创建部队对象，军势页也不再重复投影两遍。`tickStep` 已在AI决策前完成研究，外层移除其后无效的第二次完成扫描；败退归队检查仍保留。

## 2026-10-20：通用科技钱价与基础税收

27项通用科技现在全部同时消耗粮草和金钱：内政、农业、军事新增150～650钱的分层费用，三类合计6400钱；商业原3100钱保持不变，全树合计9500钱。支付继续使用势力统筹接口，优先支付城；AI研究任意通用科技后均须保留400钱。已经开始或完成的研究不追补历史费用，存档结构与v20不变。

城市原始`moneyRate`不改写，基础税收从`moneyRate×0.9`调整为独立的`moneyRate×CONFIG.moneyProductionPace(0.8)`，所有城市同步降低约11.1%；逐城富裕系数、政治、民心、技能、科技、交战与整备修正保持原结算顺序。征兵与产粮继续使用`cityProductionPace=0.9`。

## 2026-10-20：何进功业“州郡合讨”

黄巾首次同时控制10座普通城市时，主引擎自动触发何进专属事件“州郡合讨”：存续的非黄巾势力强制互盟300秒、双向好感增加10，期间禁止主动解盟与AI背盟。非黄巾AI仅在既有安全、守军、集结和资源规则允许进攻后，将对黄巾发动攻势的概率乘1.5；攻击门槛与战斗数值不变。事件以可选`antiYellowCoalition`字段幂等保存，旧v20黄巾档由`scenario-war.js`补入何进与黄巾profile后继续使用，不升级存档版本。

## 2026-10-20：AI招募在野武将

AI势力现在会招募本方城市中的在野武将：先为各目标选择成功率最高的驻城招募官，再结合关系成功率、前线压力、内政官缺口和武将四维进行加权选择；强将与当前短缺类型更受青睐，但不固定选择四维最高者。上次失败目标在仍有其他候选时权重降至25%，避免连续死磕。关系、硬拒绝与招募官技能沿用玩家接口；每个AI势力每60游戏秒最多尝试一次，冷却惰性保存于可选字段 `aiRecruitReadyAt`，不消耗玩家共用的招募令。旧档缺少字段时不补历史尝试，只在AI首次实际招募后写入。何进占领汉中后招募张鲁的当前概率为30%。

## 2026-10-20：黄巾科技树滚动位置

黄巾战局科技树只在进入页面、切换分类或研究状态发生变化时重绘；游戏秒刷新仅修改当前研究的总倒计时和节点倒计时。研究完成后自动重绘一次以更新解锁状态，手动重绘前后仍会按科技分类保存并恢复横向滚动位置。该调整不改变研究耗时、费用、解锁条件、存档结构或荆襄科技界面。

## 2026-10-20：招募官与关系招募实装

主引擎新增 `recruitEnvoys`、`recruitQuote`、`attemptRecruit`，`relationships.js` 正式加入浏览器加载顺序。玩家从己方驻城可用武将中选择招募官，报价按目标对君主倾向、与招募官私人关系、故主忠诚及招募技能计算，硬拒绝为0%，最终上限95%；有效尝试无论成败消耗1枚招募令并使用 `rngState` 抽签。成功后普通目标驻登场城；徐庶“荐龙”可额外招募与己方据点相邻的敌城人才，成功后驻徐庶所在城。

招募钩子现在只收集所选招募官及当前君主作为技能来源，避免同势力多名招募官技能同时叠加。已接入荐龙、诱抚、识才、典论，以及君主条件的唯才、三公、荆襄学府。沿用v20，无新增持久化字段；招募官选择为页面会话状态。

## 2026-10-20：结盟目标上限

主动结盟上限改为2。创建邀请或玩家即时出使前同时检查发起方与目标方：任一方已有2个有效盟友即不创建邀请；AI候选阶段直接排除盟友已满的目标，玩家在黄巾外交界面会看到“对方盟友已达上限”。已有盟约、已保存邀请和剧本预设盟约不强制解除，存档结构与盟期不变。

## 2026-10-20：招募令上限

主引擎招募令最多自然积累5枚；达到上限后停止增加并清空恢复进度，消耗后重新按完整恢复周期计时。初始2枚、基础每60游戏秒恢复1枚及技能速度修正不变。旧档若已有超过5枚则保留现值，但在降到5枚以下前不会继续增加；沿用v20，不新增存档字段。

## 2026-10-20：黄巾独立招募页

黄巾全国战局右侧栏新增“招募”页，汇总所有已登场且未归属的武将，显示所在据点、当前占领方、四维和招募资格。所在据点属于玩家且招募令充足时可在列表直接招募；城池详情的本城快捷入口继续保留。页面直接调用 `scenario-war.js` 的主引擎招募适配，不新增规则或存档字段。

## 2026-10-20：黄巾初始好感加强

黄巾新局的56个有向关系调整：张角出发方向保持原值；马腾对张角为30、张角对马腾仍为50，马腾与其余官军双向为60；其他地方诸侯之间双向在原值上加15，地方诸侯对何进加15，何进对地方诸侯加10。只修改 `scenario-184.js` 新局配置，已有存档外交值不覆盖，荆襄关系不变。

## 2026-10-20：统率减伤与暴击伤害

暴击伤害倍率由1.3提高至1.4，概率曲线、100智力额外5个百分点及50%概率上限不变；AI武将配队的暴击期望同步使用0.4额外伤害。统率减伤的基础系数由每加权点0.15%提高至0.18%，并按原始有效统率在80～90、90～100、100～110区间每点额外增加0.15%、0.20%、0.25%减伤，最终仍受60%上限限制。统率攻击、武力攻击、智力破防及存档格式不变。

## 2026-10-20：黄巾外交君主与背盟概率

黄巾外交卡统一显示对方现任君主、对玩家的单向好感与每30游戏秒背盟的最终概率。概率直接调用 `betrayalChance(war, 对方, 玩家)`，包含对方君主性格倍率；未结盟时仅展示风险，不改变抽签时机或外交状态。

## 2026-10-20：黄巾编成费用与属性预览

黄巾出兵面板的兵种编成框新增实时摘要，直接调用主引擎 `previewExpedition` 显示粮草、总钱、行军费与新编费用，并调用 `attachmentEffects` 显示平原非渡河条件下的攻击、减伤、行军和首次冲击加成。输入总兵力、各兵种、主副将或军议变化都会刷新；未新增数值或存档字段。

## 2026-10-20：黄巾外交反馈

黄巾外交卡现按所选使臣显示结盟成功率，并直接显示失败后的交涉冷却、无使臣及主动盟友上限。不可发起时按钮禁用，避免概率失败或冷却被误认为点击无效；底层结盟概率、冷却、盟期和存档均未修改。

## 2026-10-20：驻城武将技能弹窗

荆襄与黄巾全国战局的驻城武将卡现可点击，复用武将库的详情弹窗展示四维与两项技能。弹窗打开时战局自动暂停，关闭后恢复打开前的运行状态；原本暂停的战局保持暂停。该功能只影响界面，不修改战局状态或存档。

## 2026-10-20：驻军入城解编

主引擎统一在实际入城入口将接收的可战兵及随军伤兵改编为普通兵，骑兵、弓兵、盾兵、劲卒、精锐和白马义从按目录基础配属单价返还到目的据点金库，受金库上限限制，不返还行军军费。容量溢出部分继续保留在途编成，待实际入城时再解编；满城解散与部队覆灭不退款。伤兵转运抵达同样解编。旧档已有驻军特殊兵在validate时一次性解编退款，字段归零后重复读档幂等；沿用v20，不新增字段。

## 2026-10-19：长时间游玩性能修复

荆襄战局此前每250毫秒完整重建地图SVG，并重新执行全部部队标记的碰撞避让；标记避让会随部队数量接近平方增长，因此战局推进、军队增多后帧耗时持续上升。现将常规时钟帧改为增量更新，只修改现有部队与伤兵运输的坐标、部队兵力及城市驻军文字；仅在部队集合、可见性、主副将或城池归属发生变化时重建地图。侧栏和统计刷新降为每游戏秒一次，隐藏的研究窗口不再随战局时钟重绘。事件日志原有40条上限保持不变，存档字段、引擎tick、AI决策、战斗与数值均未修改。

`test-battle-ui.cjs` 新增常规tick不替换地图SVG的回归检查。语法、战局UI、全国地图和旁观模式专项通过；未进行真实浏览器视觉与帧率验收。

黄巾全国战局的后续底层分析使用Node CPU profile定位到技能上下文：56个据点每次计算征兵、粮食与税收时，会为同势力全部武将反复构造来源资料。主引擎现仅为生产及势力占城成长钩子选择实际绑定相关技能的武将，并在同一tick内复用势力武将索引和各城市的生产技能来源；缓存仅存在于函数运行期间，不写入状态或存档。黄巾页面仍每100毫秒驱动画面，但游戏时间先累积到主引擎标准的0.25秒步长再结算，1倍速的完整引擎调用由每秒10次降为4次，暂停、拖动暂停和倍速继续按游戏时间工作。

固定随机种子的10游戏秒旁观仿真在本机由约4.2秒降至约2.6秒；该数字是Node逻辑基准，不代表浏览器帧率。相关语法、主引擎115项、技能接口12项、AI治理10项、黄巾主引擎、黄巾页面及旁观模式专项通过；未进行真实浏览器帧率验收。

## 2026-10-19：通用旁观者模式

黄巾城市详情补充民心实时指标与变化速率，`scenario-war.js` 只读投影直接调用主引擎 `publicSupportRate`，不复制民心公式。低于50%城防或遭受攻城时，城市状态会说明当前下降原因和速率。

黄巾地图仅在指针位移超过7像素、确认开始拖图后才调用 `setPointerCapture`。原先在 `pointerdown` 立即捕获指针，真实浏览器会把随后的 `click` 重定向到整张SVG，导致城池与部队节点都无法更新右侧栏。页面交互回归覆盖轻微位移后点击城池仍会更新右侧栏。

`engine.js` 新增可选存档字段 `observer:true`。`playerFaction` 在旁观时返回 `null`，`aiFactions` 因此包含剧本配置的全部势力；`createGame({observer:true})` 与 `createWorldGame({observer:true,...})` 是荆襄、黄巾及后续剧本的共用入口。旁观不累计玩家招募令，所有势力继续使用既有AI、资源、科技、技能、外交和9秒决策节拍。胜负改按所有存活势力判断单方统一或全员互盟；非旁观战局保持原玩家胜负逻辑。

荆襄主页面和黄巾选势力页均增加“旁观全局”。两套界面在旁观时只读，可查看所有城池、部队、外交、势力和军情；黄巾地图点击城池会清除已选部队并立即切回城池栏，展示守军编成及驻城武将属性，军势栏列出天下部队和全势力武将状态。荆襄隐藏招募与研究入口，黄巾不生成玩家命令控件。隐匿军队对旁观者可见。荆襄仍保存到 `sanguo-demo-v1`，黄巾仍保存到 `sanguo-yellow-184-v1`；旁观状态随各自存档保存，旧档缺少字段时仍为原玩家模式。专项 `test-observer-mode.cjs` 覆盖通用创建、全势力AI、旧模式兼容、黄巾适配、招募令和全局胜负。

## 2026-10-19：湖泊与黄巾初始视野

湖泊外观后续细化：将狭长湖口拆为细水道，湖身改为带岬湾的不规则岸线；增加浅岸渐变、少量水纹与洲岛，湖名外移并加纸色描边。仅修改 `world-map-art.js`，语法检查、地图24项及黄巾页面专项通过；未进行真实浏览器视觉验收。

长江后续改为单个闭合填充水带，取消“两条蓝色岸线＋浅色河心”的画法；水面使用低对比渐变和单层细岸线，中下游曲线及洞庭湖、鄱阳湖入江口同步调整。全国浏览与黄巾战局的道路层使用湖面遮罩，虚线路径经过湖区时隐藏，避免道路盖过水面；仅影响绘制，不改变道路、渡河或行军数据。

黄河随后统一改为闭合填充水带，与长江共用低对比水面渐变及单层岸线。地图平移/缩放性能同步修正：删除覆盖全部道路的实时SVG湖面遮罩，改为道路后绘制湖泊覆盖层；底色与纸纹范围由12000×12000缩回实际视野附近，陆地离屏边界由±6000收回到足够覆盖宽屏fit的范围；部队缩放直接写入初次渲染，`setView`不再在每次指针移动时遍历并重写全部部队节点，城名字号也只在实际变化时更新。玩法道路、镜头边界和存档不变。

进一步定位黄巾地图卡顿为运行中每0.25游戏秒调用`render(false)`并替换整个SVG，恰逢拖动时会中断指针捕获和触发全部山河、道路、据点重绘。现改为每100毫秒只更新已有军队的坐标/兵力与城市驻军文字，部队集合或城池归属变化时才重建地图；动态节点在地图重建后缓存，不再于每次更新时查询全部据点和部队。侧栏刷新降至每0.5游戏秒，并只重建当前可见的军势、外交或军情页签，隐藏页签在切换时即时生成。拖动与连续缩放合并到浏览器下一动画帧。拖动期间暂停地图动态字段、侧栏及城池详情刷新；运行中的战局在越过拖动阈值后临时暂停，结束或取消拖动时恢复，原本暂停的战局保持暂停，单击不触发。按下时只测量一次视口并提前捕获指针，首个有效位移立即更新`viewBox`，避免第一帧因重复布局测量和延迟捕获出现停顿。关口图标同步重绘为横向关墙、中央关楼、垛口、屋顶及拱门，全国浏览、黄巾战局和荆襄战局共用同一视觉结构。未改变引擎tick频率、战斗、行军、存档或关口数值。

共享底图新增洞庭湖、鄱阳湖、太湖轮廓和标签；前两者的湖口连接长江，仅为适配城池排布的示意，不增加水路、地形判定或存档字段。陆地轮廓西、北及西南边界延伸到可见区域外，纸纹与海面底色同步扩展，避免宽窗口“全图”模式将画布外的西部误显示为海面及竖直海岸。

`scenario-play.js` 的视野按实际SVG宽高比计算：进入/重开使用cover铺满并靠近己方首个选中据点，“全图”及小键盘0使用fit显示全部据点；平移、拖动统一使用当前视野尺寸，resize重新适配。保持原有滚轮、触控板速度和缩放步长，不改变战局状态。

验证：修改JS/CJS语法检查、地图24项、战局UI12项及黄巾页面专项通过；新增初始比例、湖泊、宽/窄窗口全图及resize覆盖。未进行真实浏览器视觉验收（此前本地file协议被工具策略拒绝）。

## 2026-10-19：全国底图山河位置优化

`world-map-art.js` 调整共用底图：黄河保留河套并以汉代东北出海方向作示意，长江补齐江东入海段，汉水沿汉中—上庸—襄阳—江夏附近汇入长江；同步调整淮水与其他支流。山脉按祁连、陇山、秦岭、巴山、太行、燕山及西南/东南山系分布，绘制时避让城市、关口图标和名称区域，地理标签随位置更新。所有路径仍为适配城池排布的示意，未改变城市坐标、道路、地形判定、行军耗时、数值或存档。

验证：修改文件语法检查、`test-world-map.cjs`（24项）、`test-scenario-play.cjs`、`test-battle-ui.cjs` 通过。浏览器工具拒绝本地 file 协议，未完成真实浏览器视觉验收；需人工查看黄巾战局与天下大地图在全图/放大时的山河、城名及地形开关。

## 2026-10-19：全国地图绘制共用

“天下大地图”与黄巾全国战局统一调用 `world-map-art.js` 渲染海岸、底色、山川、河流与区域标签；城市和关口坐标继续来自 `world-map.js`，战局再叠加实时归属、驻军、道路和部队。底图轮廓是示意图，不参与道路或行军计算。`test-world-map.cjs` 校验所有据点图标位于陆地轮廓内并检查脚本加载顺序，`test-scenario-play.cjs` 检查战局地图调用共享绘制层；两项通过，未做真实浏览器视觉验收。

## 2026-10-19：黄巾统一主引擎

黄巾全国战局已统一使用 `engine.js` 主引擎：`scenario-war.js` 只负责开局配置、界面适配与旧档迁移，不再独立结算生产、行军、野战、攻守城、AI、外交或胜负。46城＋10关、8势力、216人及原开局钱粮兵保留；新局中立据点按大城350人、中城300人、小城250人、关口300人配置无将守军，不生产也不主动行动，旧档不追补。技能、伤兵、士气、民心、城防、兵种库存、驻扎、调遣、败退、跨城借道和集结均执行下文主引擎规则，未修改通用平衡系数。

黄巾从184年2月开始，每100游戏秒一月；七家官军的开局3600秒盟约仍是剧本配置，后续交涉、好感、背盟、邀请与撤离执行主引擎。通用35项科技和八家势力专属树均由主引擎执行；六种专属兵种须先研究解锁，各势力功业按条件自动授予。专属效果只作用于黄巾全国战局。武将技能由主引擎按条件生效，出征可选军议集中在出兵面板配置，不另设独立技能页。招募使用主引擎招募令，每将1枚，初始2枚，每60秒补充1枚。

黄巾继续使用独立存储键 `sanguo-yellow-184-v1`，保存 `{player,war}`，其中 `war` 为主引擎v22、`scenario:'world'`。旧简化v1档保留钱粮兵、在途位置与编成、随机种子和盟期，迁移后不会补发历史战损伤兵或重复出征效果；旧仅名册档仍可建立战局。荆襄的11将、数值和存储键保持不变。



黄巾全国战局的八个势力共用同一编成和军势UI。特殊兵人数框支持10/20/50页面会话步长；地图部队标记用锚点、短引线和小牌显示主将、副将及兵力，避免旧样式旋转色条造成竖线与错位；滚轮缩放每步约3%，按钮及小键盘每步约8%，触控板双指滚动平移系数为0.85，以现有军队ID关联右侧军势详情，可查看路线、阶段、主副将四维、编成、士气及行程。城市详情通过scenario-war.js的cityRates读取当前征兵、粮食、金钱、城防速率，并说明占领整备、攻城与内政官修正；该接口只供展示，调用主引擎生产与城防修复查询，不再存在独立produce结算。以上均不增加存档字段。

游戏速度可通过速度按钮按1→2→4→0.8→1倍循环切换，默认1倍。0.8倍时每现实秒推进0.8游戏秒，行军、战斗、生产及其他游戏计时同步放慢；不改变按游戏秒计算的机制数值。

城市基础征兵乘CONFIG.cityProductionPace=0.75，基础税收单独乘CONFIG.moneyProductionPace=0.72：征兵基数为rate×1.2×0.75，荆襄产粮基数为grainRate×0.75、黄巾全国为grainRate×CONFIG.worldGrainProductionPace(0.9)，税收基数为moneyRate×0.72，再计算民心、政治、技能、科技及交战/整备修正。仅下调基础部分，技能固定额外产出不减；关口基础产出仍为0，魏延驻守可由技能派生基础1人/秒征兵。库存、容量和初始资源不变；未开始的研究使用当前粮钱费用。新局与旧档共用，沿用v22，不改写保存的rate/grainRate/moneyRate，也不新增迁移字段，重复读档不重复削减。全国地图的动态税收按0.72结算，配置表仍保留原始税率，配置表保留原始基数。

黄巾与后续剧本共用237人出场资料，保留66名初始所属武将及既有年月、地点配置；公共资料、人工XLSX与荆襄试玩名单不改。详见 [HERO_APPEARANCES.md](HERO_APPEARANCES.md)。

最后源码核对：2026-10-24。本文按当前源码整理，不依赖原聊天记录或本机绝对路径。开发 agent 先读 [agents.md](../agents.md)；玩法公式集中在 [GAME_MECHANICS.md](GAME_MECHANICS.md)，逐城配置见 [CITY_BALANCE.md](CITY_BALANCE.md)，行军见 [MARCH_GEOGRAPHY.md](MARCH_GEOGRAPHY.md)。

武将技能实施依据见[技能规格清单](SKILL_SPECIFICATIONS.md)、[公共框架设计](SKILL_FRAMEWORK_DESIGN.md)及[结构化清单](../data/skill-specifications.json)。326条技能已全部完整接入、0条部分实现、0条未启用；已确认默认规则集中在[待定决策清单](SKILL_PENDING_DECISIONS.md)，不得擅补参数。目录237人326个逻辑技能；共用数值、资源、主动效果包、战斗事件、来源状态、光环、成长与内政计时，不回写表格、不扩充11将试玩，存档继续v22。

普通城市基础粮仓上限=规模自动征兵上限×5：小城5000、中城6000、大城7000粮；不随当前粮草限制变化。关口默认不征兵，基础粮仓12000；仓廪使城市及关口粮仓容量提高25%。自然产粮与入城补粮只填剩余粮仓空间，多余不保留；满仓产粮速率为0，消耗后有空位即恢复。占城保留本城库存，入城补粮仍受上限限制。旧档已有超上限库存不裁减、不拒绝导入，停止新增直到消耗至上限以下；容量按城市规模和所属势力科技即时推导，粮仓规则不新增存档字段，当前存档为v22。

入城补粮：增援或攻占据点时，本城粮草尝试增加（实际接收的可战兵＋实际移交的伤兵）×2，实际不超过粮仓空位，保留小数；所有阵营、城市和关口共用。原有粮仓照常保留。超容量返程的可战兵不在目的城补粮，返程入城只按接收人数补粮；满城返程解散部分不补粮。伤兵疗愈、征兵、仅调遣武将、经过城市及盟城拒收均不触发。只在部队入城时结算一次，读档不重复发粮；该规则无独立持久化字段，当前存档为v22。

入城补钱：与基础补粮同口径，实际接收的可战兵与实际移交的伤兵合计每人补2钱，保留小数，受所属势力科技/技能推导的本城金库容量限制。增援、占城及有效返程入城共用，所有阵营与关口适用；库存保留，超容量返程人数不在目的城补钱，返程解散部分不补钱。经过据点、盟城拒收、征兵、疗愈、仅武将调遣或败退归队均不发钱。只在实际入城时结算一次，读档不重复发放，旧档超额库存不裁减。此为按人数新增补给，不转移源城库存；粮草专属技能不放大补钱，税收加成不作用于补钱。沿用既有字段，不新增存档字段。

## 1. 运行与文件职责

原生JavaScript，无服务器、构建流程、npm依赖或外部游戏素材。浏览器打开index.html即可运行；开发检查需要Node.js，本机验证使用v24.19.0。加载顺序必须保持：heroes.js → relationships.js → world-map.js → world-map-art.js → skills.js → effects.js → units.js → technologies.js → engine.js → app.js → atlas.js → hero-library-data.js → hero-library.js。

|文件|职责|
|---|---|
|index.html / style.css|页面结构、古纸风格、响应式布局|
|hero-appearances.js|237人共用生卒年、出场年及分时期归属；buildRoster按日期读取并支持剧本覆盖|
|heroes.js|全局237名武将的ID、姓名、四维、带兵上限，以及36人君主资格/性格只读目录；实际势力和君主任命属于剧本状态|
|world-map.js|46城、10关、15区域、83条道路；基础城防/征兵/产粮/税收与富裕系数；独立经纬度与道路行军数据|
|world-map-art.js|“天下大地图”与黄巾战局共用的 SVG 底图、海岸、地形、河流和区域名绘制|
|skills.js / effects.js|237名武将326个逻辑技能、多规则索引、定义校验、范围/类型条件查询、加法叠加、冷却与效果计划；契约见SKILLS_API.md|
|test-skill-*.cjs / test-skills.cjs|技能接口、多规则归组、条件、326条完整技能、周期/命中/会话/窗口及来源生命周期、施法预检原子性、状态兼容及浏览器脚本加载检查|
|units.js|独立兵种定义、费用、效果、地形限制及存档字段映射|
|technologies.js|共享科技目录、势力专属预览及解锁/强化引用|
|engine.js|纯状态与规则、存档验证迁移，禁止DOM和浏览器存储|
|app.js|10城＋武关战局绘制、交互、时钟、主页面切换、存储及玩法说明|
|hero-library.js / hero-library.css|index.html内武将列表视图、姓名搜索、原生dialog详情及返回主页面|
|hero-library-data.js|237人322条技能名字及描述、57种状态/6种地形/军议技的只读展示快照，不写入引擎或存档|
|atlas.js|全国地图视图、查询、过滤、路线预览|
|test-engine.cjs|规则、迁移、数值与长期模拟|
|test-world-map.cjs|地图数据、最短路与DOM适配器交互；不检查真实浏览器布局|
|README.md|玩家入口与操作|
|GAME_MECHANICS.md|当前玩法的完整公式、结算顺序和边界|
|CITY_BALANCE.md / MARCH_GEOGRAPHY.md|城池基础配置和地理行军依据|

## 2. 状态与初始数据

`createGame()`生成v22、scenario=passes的新局：10城＋武关、蜀魏吴三方、11名登场将。全局237人不自动进入剧本；全国地图也不是全国战局。旧classic布局10城，14条道路；passes布局11据点、15条道路。

|对象|主要字段|
|---|---|
|顶层|version、research、scenario、skillRuntime、dispatchBans、rngState、time、ended、winner、cities、heroes、armies、alliances、allianceReadyAt、allianceExpiresAt、tokens、nextArmy、aiClock、recruitClock、battleClock、logs；aiRecruitReadyAt为AI首次实际招募后惰性写入的可选冷却表，aiRecruitLastTarget为最近目标与失败标记|
|城市/关口|id、name、x/y、owner、troops、defense、rate、grain、grainRate、money、moneyRate、veterans/elites、woundedVeterans/woundedElites、governor、maxDurability、durability、recoveryUntil、publicSupport、morale、moraleClock、injuryClock、injuryThreat、wounded、woundedClock；statuses/deferredLoss为可选状态|
|武将|id、name、command、might、intelligence、politics、troopLimit、owner、city、army、transfer、injuryRemaining；retreat为可选败退归队状态|
|军队|id、owner、from、to、progress、troops、hero、deputies、fighting、morale、moraleClock、injuryClock、injuryThreat、wounded、woundedClock、camped、campClock、overflowReturn、veterans/elites、woundedVeterans/woundedElites；fieldTarget/fieldJoinedAt为可选野战状态；march为可选跨城军令、operation为可选AI集结任务、support为可选救主任务；statuses、effectBattle、deferredLoss为可选状态；arrived是清理时的临时标记|
|调遣|route、leg、progress、destination、returning|
|败退归队（可选）|hero.retreat={readyAt,destination}；绝对归队时刻、目的据点ID或null|

败退归队沿用v20，可选字段`hero.retreat={readyAt,destination}`仅在败退时创建，归队删除；旧档无字段无需补值。校验截止时刻、城市引用及与驻城/随军/调遣的互斥关系。`nearestRetreatCity`按当前存档道路搜索最短距离，`retreatHero`统一处理覆灭与失城，`completeRetreats`在时间边界归队；运行`node tests/test-defeat-return.cjs`。新局无retreat字段，validate不补发或重新计时；readyAt须为有限非负数，destination须为合法城市ID或null，且city/army/transfer均为null、owner仍有效。

- 新局的城市防御、征兵、产粮和耐久来自WorldMap对应据点；已有存档数值不直接被全局表覆盖。
- city.grain保存城市独立库存；初始每方3000均分到所属据点（含关口），出兵一次从源城按ceil(人数×2)扣粮。factionGrain仅用于显示合计，不可代付；占城保留该城余粮并转移归属。城市产量保留小数，关口rate和grainRate都必须是0。
- 驻城/带队/调遣/败退/在野是武将互斥状态。出征或调遣立即移除驻城收益。`localHeroes`必须同时检查归属、city、army与transfer。
- 统率与武力取统率最高的同一驻将；智力及城防政治分别取最高，粮兵政治仅取任命内政官，不能把全体数值累加。战斗随机序列由rngState保存，禁止改用Math.random。
- 所有战局道路判断和绘制用roadsFor(state)，不能直接用全国道路或默认新局道路替换旧档道路。

## 3. 核心参数及函数

|参数|当前值|含义|
|---|---:|---|
|version|22|持久化版本|
|defaultTroopLimit|400|默认单队带兵上限|
|initialGrain|3000|每势力初始粮|
|initialMoneyPerSoldier|0.5|各据点初始驻军每人配置的钱，城市总额向上取整到50钱，仅新局发放|
|grainPerSoldier|2|每名出兵士兵的一次粮耗|
|arrivalGrainPerPerson|2|每名实际入城可战兵或伤兵补充粮草|
|grainCapacityPerRecruit|5|规模自动征兵上限每人对应5粮仓储；cityGrainCapacity推导，addCityGrain统一裁剪新增量|
|passGrainCapacity|12000|关口独立粮仓容量|
|campGrainPerSoldier|0.003|驻扎每名可战兵/伤兵每游戏秒粮耗|
|cityProductionPace|0.75|荆襄征兵与产粮基础倍率；黄巾全国产粮另用worldGrainProductionPace|
|worldGrainProductionPace|0.9|黄巾全国战局产粮基础倍率|
|moneyProductionPace|0.72|税收基础倍率|
|recruitmentPace|1.2|统一征兵节奏倍率，乘基础rate后再算民心/政治/技能/减产，不写回rate|
|battleDamagePace|0.85|普通攻击troopBaseDamage统一倍率|
|travelSpeed|6|平原地理公里/游戏秒，压缩时间，不是显示坐标速度|
|recovery|45|占城后征兵与产粮降至40%的时间|
|battleInterval|1|伤害结算节拍|
|recruitmentInterval|70|玩家招募令增加间隔|
|maxRecruitTokens|5|招募令自然积累上限|
|aiInterval|9|AI发令间隔（外交、技能、招募、防守、研究、运输、拦截、进攻）|
|aiOfficerInterval|7|AI武将调遣间隔，独立时钟，单势力每次最多一次调遣|
|siegeWearPerRound|1.6|基础攻城耐久损耗，合格多队额外加成见下文|
|wallRepairPerSecond|0.25|基础和平修复|

规则入口：cityProductionFactor / cityRecruitLimit / cityCapacity / recruitmentCeiling / campSupplyCity / campGrainRate / campSupply / setCamp / send / transferHero / friendlyRoute / advanceTransfers / losses / attackDamage / fieldBattles / moraleMultiplier / advanceMorale / mergeMorale / cityPolitics / recruitmentRate / grainProduction / factionGrainProduction / expeditionTroops / expeditionGrain / tick / validate。API见engine.js末尾导出对象；内部函数并非全部公开。

攻城耐久逐队计算：每队从CONFIG.siegeWearPerRound（当前1.6点/游戏秒）出发，乘本队有效统帅与智力加成及本队技能，再合计。属性沿既有combatWeightedStat，统帅/智力各110封顶20%，每队合计最高40%；高顺只翻倍本队贡献。合计后仍乘1＋20%×max(0,K－1)，K只计本轮扣兵前≥150人的真实攻城队，低于150人的队仍有独立贡献、不增加K。再乘守方政治、科技、技能及铁壁修正，黄天当立整城最多放大一次。属性、技能和队数在伤亡前快照，城市关口及玩家AI共用；未抵达、野战、己方及盟军不参与。siegeArmyWear负责本队贡献，siegeContributions保存本轮求和快照；siegeWear第五参数接受合计基础值，第三参数仍为合格队数，第四参数保留旧单份查询兼容。实际攻城不再读取最强单队属性。无新存档字段。

普通攻击：400人以内基础伤害为10×(可战兵力/400)^0.78；400～500人每人增加0.015点，500～600人每人增加0.02点，600～700人每人增加0.025点，区间连续累加。上述分段值再统一乘`CONFIG.battleDamagePace=0.85`，400/500/600/700人实际基础值为8.5/9.775/11.475/13.6点，700人以上按700人计算。仅城市或关口守军向攻城部队的普通反击额外按500人封顶；不裁减实际驻军，不影响承伤、攻城部队攻击、野战或出征部队。属性、技能、地形、暴击和士气等倍率另算，最终伤害可超过基础上限；中毒、燃烧等独立扣兵效果不受此曲线影响。由troopBaseDamage统一计算，攻城反击由combatHit传入临时上限，无新存档字段。

统帅/武力85以上的分段边际权重为2.4/3.2/4.2/4.3，统帅攻击系数0.00225、武力攻击系数0.0009；智力仍用独立weightedStat。无新存档字段，旧档后续战斗、士气优劣与AI战力评估共用新modifiers。

当前节奏：征兵倍率1.2×0.75，荆襄产粮0.75、黄巾全国产粮0.9，税收0.72，基础行军6公里/游戏秒。普通攻击与城防损耗使用上文当前参数；旧版基准脚本中的历史对比数值不代表当前战局时长，评估时应使用当前引擎重新模拟。

recruitmentPace仅运行时应用，新旧存档原rate不重写、不重复乘倍率。全国预览显示乘倍率后的“常态征兵”和每分钟人数；城市面板仍调用recruitmentRate显示政治、技能、减产与停征条件后的即时值。粮食门槛、征兵上限、伤兵恢复和产粮速度保持原规则。

详细战斗公式见[游戏机制第5～10节](GAME_MECHANICS.md)。每次tick的先后顺序会影响占城产粮、耐久损耗和多队攻城，不要仅根据视觉效果推断。UI使用0.25秒小步；大dt不能等价替代多个战斗/AI轮次。

## 城市征兵与容纳上限

|据点|自动征兵上限|可战驻军容纳上限|
|---|---:|---:|
|小城|1000|1500|
|中城|1200|1800|
|大城|1400|2100|
|关口|不征兵|1200|

自动征兵同时受本城粮仓约束：有效征兵上限=min(规模上限，本城粮草÷2)。驻军达到有效上限便暂停，粮草增加或出兵腾出空间后自动恢复。每步先产粮，再按基础速率、征兵节奏、民心、内政官政治、技能及占领/交战修正征兵，最后裁到剩余征兵空间，精确停在上限；征兵不直接扣粮，也不削减已有兵力。伤兵不算可战驻军。

增援不受自动征兵上限或粮仓门槛限制，但只能补到容纳上限。超出的可战兵优先沿仍连通的己方道路返回最初出兵城；最初源城已不可达时，沿最后一段道路退回上一据点，不再扣出兵粮；主将、副将和原随军伤兵留在目的城，返程部队无将。士气只按实际接收人数加权合并，延迟兵损按接收/返程兵数比例拆分。返程行军仍参与道路战斗；原城变为敌城时按现有进攻规则交战，变为盟城时沿用盟城不接收驻军的返程规则。

容量返程只补原城空位，剩余兵力解散，不再生成第二次容量返程；原城已满时部队移除，不改变本城兵力、士气、伤兵或延迟兵损。满城时伤兵恢复暂停，腾出空间后继续，每次恢复也不超过容量；伤兵单独保存，不丢弃。占领后入城同样受容量限制，救主经过己方中转城时沿用原任务继续行军，只在最终入城时检查容量。

v15新增军队overflowReturn标记，保存一次性容量返程；新军队为false。旧v1～v14仅在缺失时补false，已有合法值保留；v15缺失/非法值或容量返程仍带主副将/救主任务拒绝导入。旧档已超容量的城市保留驻军，不强行裁兵，但不再征兵、收援或恢复伤兵，直到兵力低于对应上限。

## 驻扎与伤兵

右侧“部队”页签列出敌我在外部队，支持按势力筛选；己方部队可点击“驻扎”或“继续行军”。未交战、尚未抵达终点的部队可驻扎，保持道路位置；地图卡片显示“驻扎”。遭遇敌军仍照常交战，交战时不能切换驻扎/行军，暂停恢复；脱战后保持驻扎，直到继续行军。驻扎每累计6游戏秒恢复1点士气，最高恢复到100，不降低已有的额外士气；威慑阻止回复。普通行军与城内驻军不获得这项士气恢复。和平驻扎按（可战兵＋伤兵）×0.003粮/游戏秒持续扣粮，400人每分钟72粮；满士气、无伤兵仍耗粮，行军或交战暂停这项粮耗。供粮据点按部队在当前道路上的实际进度，以本存档roadsFor道路和roadDistance地理行军距离选择最近的己方城市/关口；不使用显示坐标，不选盟友，距离相同时按据点ID排序。道路仅用于测距，本次未加入敌境封锁、运输或补给线系统。归属变化后重新选择；最近据点缺粮不改扣更远粮仓。所有部队需求先按供粮据点汇总，同城缺粮时按需求比例分配；实际供粮比例同时缩放驻扎士气与伤兵的恢复计时，断粮或无己方据点时暂停这两项恢复，不额外扣兵或降士气。城内伤兵疗养仍免费，技能/状态恢复沿用原规则。

实际兵损的35%转为伤兵（保留小数），其余永久损失。伤兵不参与攻击、防御兵力、出征比例或带兵上限计算；所有普通战斗、状态兵损和掩护转伤共用实际扣兵入口，护盾吸收不产生伤兵，坚忍延迟部分只在实际扣除时转化一次。部队可战兵力耗尽即覆灭，所有伤兵丢失；守军耗尽同样失去本城原伤兵，不能靠伤兵阻止占领。

野战或攻城中部队覆灭、城池失守时，相关武将按败退地点至最近己方据点的道路折算距离计算归队时间（距离÷基础行军速度6，最少1游戏秒），主副将和各势力共用。等待期间不驻城、不随军，不能出征、调遣、任职、出使或主动施放技能，不提供驻城属性。到期返回预定己方据点；该据点失守时从该城重新选择最近己方据点，追加相应路程时间；无城可归则转为在野。归队不补兵粮、不自动恢复内政官任命；正常增援、调遣及解盟撤离不受影响。倒计时随游戏时间推进，暂停或战局结束时停止，存读档保留剩余时间。

归队距离使用地理道路的最短折算距离（包括地形与渡河耗时），野战分别计算当前位置至道路两端的剩余折算距离，再搜索全部己方据点（含关口），取全程最短者，攻城或守城失守按城池位置计算，守方排除刚失守的城市。败退武将单独脱身，估算路线不受敌城封锁，不发生沿途战斗；不叠加骑兵、技能或客栈调遣加速。若败退时无可达己方据点，等待30游戏秒后重新检查：已有己方据点时按城市列表顺序归队，仍无据点则转为在野。既有存档中已开始的败退倒计时不重算。

和平驻扎或和平驻城（含关口）时，每累计6游戏秒恢复当前伤兵的5%，至少1人、最多剩余伤兵，加入可战兵力；驻扎需按上述供粮比例推进恢复，城内疗养不额外耗粮。交战或行军时暂停伤兵恢复计时；没有伤兵时计时归零。入城增援将伤兵加入本城库存，保留本城恢复进度，不携入部队的未满6秒进度；占城清空守方伤兵和进度后接收攻方伤兵。出征只带可战兵，城内伤兵继续留城疗养。恢复不额外改变士气或原有基础征兵速率；城市满员时暂停恢复伤兵，恢复人数不超过容量空位。

驻扎粮耗沿用伤兵/驻扎字段，不新增粮耗持久化状态，不追扣旧档历史粮耗；加载后按新规则推进，已有恢复进度保留。

v14保存城市/军队的wounded、woundedClock，以及军队camped、campClock。旧v1～v13只补缺失值为0/false，已有合法值保留，非法值拒绝；v14缺失必需字段拒绝。恢复进度随存档保存，切换行军/驻扎不重置，不通过反复读档额外恢复。AI共享伤兵规则，但当前没有新增主动驻扎决策。

## 4. 地图与行军分离

全国画布1826×1804，基础绘图范围1660×1640，mapScale=1.1，viewport=(180,0,1640,1770)。全国坐标和试玩坐标相互独立；试玩新局显示城距比classic放大10%，不再用于耗时计算。云南以南陆地延伸出画布，交趾南侧保留余量，右侧少量海面。

`geography`保存56个近似经纬度代表点；`travel(a,b)`返回distanceKm、speedFactor、terrain、crossing、river、effectiveDistance。覆盖全国及新旧战局额外道路；地理参数是设计估算，不是古道测绘。长江为大河，渡河系数0.7；黄河和汉水为河流，系数0.8；柴桑—庐江包含长江惩罚。地图画出的河流交叉不自动生成减速。

`roadDistance`使用effectiveDistance，`travelTime`再除travelSpeed。军队、调遣、返程和预计时间共享此计算；friendlyRoute与全国route都以耗时为权重。只有动画位置按原x/y和progress插值；紧急调遣撤回最近城仍按显示欧氏距离。

全国视口随实际SVG区域宽高比更新：首次打开cover等比铺满，全图fit完整显示viewport，后续缩放平移为custom。百分比以fit为100%，最大放大到视野宽420，不使用固定百分比上限；重开地图保留临时视野。缩放/路线不写存档。

城市图标为大/中/小三档（11/20/15城），关口独立图标缩为原设计65%，州名只显示文字。相邻据点两列排版，只显示名称和地形，不显示公里数。全国保持满宽地图与右侧栏，不为裁剪底图改变整页布局。

## 5. 交互与存储

试玩采用全国地图风格的分级城池图标、纸色地图与右侧四页签（城池、部队、势力、招募），窄屏上下排列。`layoutArmyMarkers`先预留城名/驻军区域，再按道路法线搜索空位，保留上一帧合法偏移减少跳动；连接线端点使用真实progress插值。偏移仅在app内存中，不写入军队坐标、战斗和存档；极端拥挤仍可从部队列表逐队定位。部队卡用army.hero查找主将姓名，无将显示“无将”，编号仅保留为内部交互标识。列表含敌我部队，只有己方提供驻扎操作。搜索及相邻据点使用本存档城市/道路，旧classic布局不插入武关。试玩相机默认fit，缩放/拖动受边界约束，resize保持SVG宽高比，全图复位覆盖全部城市。

app.js每250毫秒按倍率执行1/2/4个0.25秒tick，主页面、暂停、对话框或结束时停走；每15现实秒尝试自动保存（战局页面、time>0、未结束，暂停不阻止保存）。页面初始化不自动读档。

“调遣武将”快捷勾选复用比例0的调遣入口，与“不带武将”互斥；调遣隐藏兵种配置与副将，出兵比例滑块始终可见，可直接从0拉回正值；取消调遣勾选恢复上次非零比例，切换模式清空副将及目标选择。不改变引擎接口，手动比例0仍兼容。`renderPanel`保护正在交互的输入控件，焦点期间只同步命令提示，避免滑块/下拉丢焦点。新增实时UI遵循此约定，HTML中的用户姓名和日志要转义。

两张地图支持WASD，每次按键移动视野宽/高的6%，长按依赖系统重复事件。输入、contenteditable、输入法组合和Ctrl/Meta/Alt不触发；战局主页面和对话框不平移。全国有边界限制和SVG方向键，试玩同样限制地图边界。两张地图“全图”完整显示的轴需先放大才可平移。

localStorage键固定为sanguo-demo-v1，不代表存档版本。导出文件为“山河试局-存档.json”，导入上限2,000,000字节。load先验证，再替换当前state并暂停。复制目录不会复制浏览器进度，应另行导出/导入JSON。

战局顶部显示年月与季节：208年1月开局，每100游戏秒推进一个月，12个月为一年；悬停年月显示累计游戏时间。季节按月份显示：3—5月春、6—8月夏、9—11月秋、12—2月冬。显示与年度技能共用引擎calendarDate，按state.time换算；不增加季节效果。黄忠年度成长在新局、旧档加载和跨年时补到当前年，用v20可选hero.skillYears去重，不改变累计时间。

## 6. 迁移与兼容

迁移按输入版本依次补齐其后新增的缺失字段，最终统一升级为v16；已有非法字段不通过补值修复。

|版本|迁移行为|
|---|---|
|v1|classic10城；旧rate除3一次；补缺失字段，升级v17|
|v2|classic10城；rate不变；补缺失字段，升级v17|
|v3|保留自身有效scenario；补缺失grain和grainRate，升级v17|
|v4|保留完整粮草字段，缺失军队deputies补空数组，升级v17|
|v5|完整粮草及副将列表，补缺失带兵上限，升级v17|
|v6|保留粮草、副将和带兵上限，补缺失士气，升级v17|
|v7|完整士气和扣点进度；势力粮仓迁移到城市，升级v17|
|v8|严格校验城市粮草；补缺失技能状态，升级v17|
|v9|保留完整技能状态；补缺失的伤势及后续新增字段，升级v17|
|v10|保持伤势校验；缺失governor时按最高政治驻将任命，升级v17|
|v11|严格验证governor；补缺失民心和结盟冷却，升级v17|
|v12|严格验证民心；缺失allianceReadyAt时补魏吴冷却0，升级v17|
|v13|严格验证已有字段，补缺失的伤兵与驻扎字段，升级v17|
|v14|保留伤兵、驻扎及计时进度，缺失overflowReturn时补false，升级v17|
|v15|保留容量返程校验，缺失allianceExpiresAt时给现有联盟补150秒，升级v17|
|v16|联盟到期时间严格校验；缺失research时补空树并升级v17；可选march/operation存在时验证，不存在时保留单段军令|
|v17|research必须含三势力，严格验证前置、进行中记录及时间；其他迁移规则不变|
|v18|城市money与moneyRate必须完整有效，关口税率为0；旧档只补缺失值，不补发历史税收|
|v19|城市、部队必须含四个精锐配属人数，旧档只补缺失0，不能超过可战/伤兵总数|
|v20|当前版本；骑/弓/盾可战及伤兵六字段，旧档仅补缺失0；冲撞状态chargeUsed随战场保存|

v1/v2缺失scenario时推定classic；v3～v17必须明确classic或passes。保留旧布局、坐标、道路、在途progress、英雄属性及有效粮草值，不插入新据点，不追扣已派军队粮草。只有v1换算征兵速率，重复验证不再换算或补粮。

validate会修改传入状态：缺失随机种子补固定值；缺失智力/政治补目录值；transfer缺失补null；两个城防字段都缺失时补兼容满耐久，仅缺一个仍非法。v1～v3若缺grain则整套补初始粮仓，若已有不完整/非法grain则拒绝；仅v1～v3在城市缺失grainRate时补对应基础值，v4及以后缺失直接拒绝。v1～v7的旧势力库存按所属据点（含关口）均分，最后一个据点接收余数；无据点势力库存丢弃。v8及以后校验城市grain，不填补、不重复分配；顶层grain拒绝。关口非零征兵或产粮拒绝。

校验固定剧本数量、ID、数值与道路等，不能假定覆盖所有对象互相引用关系。新增持久化字段/城市/登场将须同时改createGame、validate、迁移及测试。源码初始数值变化不会覆盖旧档已有值；运行公式、行军系数和粮耗变化立即影响后续运行，不应一概要求重开。

## 7. 武将XLSX与技能状态

`../outputs/heroes-edit-20261003/武将编辑表.xlsx`为当前237人编辑快照；另有关系编辑页，按ID保存有向关系与来源。2026-10-22补入21名武将后，目前含237人、717条关系规则、6条原有备注。20260929目录的旧武将表目前不在工作区，不重建。之前合并的75处人工修订保留；司马懿政治94、张辽56、徐晃54、张郃52、何进统58/武52/政52及新技能文字仅更新表格，尚未导回游戏。编辑后须按ID核对，不能自动覆盖游戏属性。新增四维见[HERO_BALANCE.md](HERO_BALANCE.md)。武将编辑字段：武将ID、姓名、统率、武力、智力、政治、技能一名字、技能一效果、技能二名字、技能二效果。保留ID用于映射；编辑后需显式导回并核对差异，游戏不自动读表。表格技能栏是人工规划，新增或修订文字不能直接执行。skills.js与effects.js已提供可复用接口，目录已有237人326个逻辑技能，全部326条均为完整规格；详见GAME_MECHANICS.md技能表。新增人物未放入试玩；征兵、产粮、属性、士气、移动、伤害、占城与主动施法已接入相应查询/处理，冷却、次数、禁令和支援任务持久化。其他触发点仍预留。接口使用及已确认规则见[SKILLS_API.md](SKILLS_API.md)，不要把文本描述当成已实现能力。

剧本壳子文件：`scenario-184.js` 保存含源行号的181人快照与归属分类；`scenario-preview.js` 负责原生dialog、势力名册与初始归属SVG图，加载于现有脚本之后。修改名单须核对源表；运行 `node tests/test-scenario-184.cjs`。

## 8. 检查与人工验收

2026-10-18 交接核对：使用 Node.js v24.19.0 对根目录193个JS/CJS文件执行语法检查，173个`test-*.cjs`逐个执行并全部通过。`test-skill-tonghao.cjs`原断言仍按120秒盟期和中立好感固定概率计算，已改为使用当前150秒盟期，并比较同智力有技能/无技能使臣的概率差，继续严格验证通好增加10＋5个百分点；玩法实现未改。Markdown本地链接检查通过，入口处技能进度统一为281完整、0部分、19未启用。本次未进行真实浏览器视觉与交互验收。

2026-10-17 AI结盟策略及复查：修复旧邀请在解盟后复活、底层重复发邀、先出兵后同意停战，以及取消集结丢失真实出发地导致满城兵力再次前往原目标。16项AI结盟专项、14项邀请、14项联盟、22项好感、14项外交行为、15项借道、20项军队战略、10项治理、115项引擎、17项城市容量、12项驻扎伤兵、17项研究、16项外交技能、17项君主性格、剧本盟约、23项地图DOM与11项战局UI全部通过，共17个测试脚本。4个改动JS/CJS语法检查通过。覆盖结盟后野战脱离、集结取消、返程保留源城、满城武将与伤兵归队、实际接收补粮、旧邀请存档及冷却保留。玩家主动出使与背盟公式未变。仅自动逻辑及DOM验证，未进行真实浏览器试玩。

2026-10-17盟约更新：默认新盟期150秒，旧截止时间保留；主动发起上限配置为3个盟友，接受和剧本预设不受限制。11项请求专项验证玩家同意/拒绝、正常AI推进发起、超时与存档、可调上限及黄巾21组预设联盟保留。联盟、外交技能、剧本盟约、引擎、借道、AI、君主、好感、外交行为、地图DOM及战局UI回归通过；修改JS/CJS语法检查通过。仅自动逻辑与DOM验证，未进行真实浏览器布局验收。

2026-10-17外交行为：14项新增检查覆盖首次进攻−5、背盟−8、结盟/到期奖励、赠礼库存与70上限、60秒冷却、实际击溃解围、旧档在途战争识别、任意势力ID及DOM赠礼入口。引擎、联盟、单向好感、借道、君主、军队战略、AI治理、地图DOM、战局DOM、登场与技能出征回归已检查；JS/CJS语法检查通过。本次为逻辑与DOM验证，未完成真实浏览器布局验收。

黄巾钱粮兵方案保存在scenario-184.js的initialResources（16城＋3关）、neutralResources（大城350、中城300、小城250、关口300名无将守军，均为0粮、0钱）及resourceNotes。虎牢关、函谷关、潼关由passOwners归何进，数值分别为兵粮钱900/3000/700、600/2400/500、800/3000/600；普通城市仍由cityOwners供登场名册使用，siteOwners仅供预览和全国战局合并读取，不写入荆襄存档。已有完整黄巾存档不追补中立驻军，重开战局读取新配置。测试入口node tests/test-scenario-resources.cjs，核对容量、出征费用、合计及存档隔离；UI覆盖node tests/test-scenario-184.cjs。本次不新增兵种或精锐配置。

黄巾初始驻将配置：scenario-184.js的initialHeroCities分配60名所属武将至16城；scenario-preview.js卡片和完整名册显示驻城。独立名册沿用city字段和version=1，旧档空驻城不补写；新建时显式覆盖城市归属导致不匹配则留空。专项入口node tests/test-scenario-garrisons.cjs，覆盖逐人归属、全城驻将、政治分散、前线领将及新旧存档。

2026-10-17士燮更正：仅取消势力，人物通过剧本覆盖恢复为交趾在野，共216人、4名在野。公共出场资料、黄巾预览DOM及士燮占城后招募/独立存档往返检查通过；scenario-184.js与app.js语法检查通过。完整登场测试在荆襄存档往返项失败：validate新增whiteHorse/woundedWhiteHorse零字段，与createGame初始对象不同；本次未修改相关引擎逻辑，未做浏览器视觉验收。

当前测试入口如下；最近全量结果见本节末。逻辑与DOM检查不能代替真实浏览器验收。

2026-10-12 AI行为变化：20项军队战略（含32种种子的开局差异、优势目标、军令保持和读档复现）、10项AI治理、114项引擎、15项联盟借道、23项地图及8项战局UI检查通过。engine.js、app.js与两个修改测试脚本语法检查通过。本次为自动逻辑及DOM检查，未进行真实浏览器试玩。

2026-10-12公共出场资料：216人目录与全部参考城市核对通过；原180人黄巾配置逐字段保留，新增35人纳入黄巾（共215人）。公共资料专项、18项登场、黄巾预览DOM、8项战局UI及113项引擎检查通过，8个修改JS语法检查通过。未进行真实浏览器验收。

2026-10-11黄巾初始城市：剧本数据/DOM检查、18项登场检查、113项引擎、23项地图/DOM及8项小剧本UI全部通过；engine.js、app.js、scenario-184.js、scenario-preview.js语法检查通过。本次未做实际浏览器验收（此前本地file访问受浏览器工具策略限制）；人工检查新增归属图、势力切换高亮、城市列表、窄屏滚动和原战局返回。

2026-10-11登场资料同步：生卒年表新增30人、补齐何进/刘岱/韩玄/曹芳空白项；保留原非空值与样式，刘岱卒年仍为192。181条剧本记录及源行号逐字段核对通过；剧本DOM、武将库DOM、8项战局UI测试与相关JS语法检查通过。表格已渲染复核；本轮未进行真实浏览器验收。

2026-10-10出兵比例口径修复：滑块0～100%按本次可出兵上限计算，UI共用orderEngineRatio换算报价和提交；保持引擎驻军比例及AI不变。8项战局UI、23项地图/DOM、12项兵种人数、15项配属检查通过；覆盖65%=260人、满格400人、低驻军、自定义较低上限、不带将、调遣往返与实际扣费。属于自动逻辑检查，未完成真实浏览器验收（本地file地址已被浏览器工具策略拒绝）。

2026-10-10试玩初始金钱：新局按驻军每人0.5钱、向上取整到50钱配置各城及关口，旧档不补发。14项金钱、112项引擎、23项地图/DOM、12项兵种人数、15项精锐配属、10项AI治理、17项军队战略检查通过（合计203项），engine.js、app.js及test-money.cjs语法检查通过。覆盖新局混编出兵扣费、粮草仍限制出兵、零金库旧档及反复读档不补发；本次未进行真实浏览器验收。

2026-10-10出兵滑块修复：比例0仅隐藏兵种配置与副将，滑块保留在隐藏容器外，可直接拉回正值；取消调遣勾选仍恢复上次非零比例。7项战局UI与23项地图/DOM检查通过，app.js及test-battle-ui.cjs语法检查通过。浏览器工具拒绝本地file地址，未完成真实浏览器拖动验收；人工核查运行中拖至0、再拖回正值、勾选及取消调遣。

2026-10-09黄巾剧本壳子：新增剧本数据/DOM测试、武将库测试、6项小剧本UI和23项地图/DOM测试通过，app.js及两个新增JS语法检查通过。实际浏览器打开本地file URL被工具安全策略阻止，未完成视觉验收；需人工查看主页面入口、九势力切换、其他人物展开、Esc/返回、窄屏滚动及关闭后继续原战局。

```sh
node --check heroes.js
node --check world-map.js
node --check skills.js
node --check effects.js
node --check engine.js
node --check app.js
node --check atlas.js
node tests/test-status-effects.cjs
node tests/test-extra-effects.cjs
node tests/test-latest-effects.cjs
node tests/test-effect-catalogue.cjs
node tests/test-terrain.cjs
node tests/test-relationships.cjs
node tests/test-hero-library.cjs
node tests/test-alliance.cjs
node tests/test-faction-diplomacy.cjs
node tests/test-allied-passage.cjs
node tests/test-governor.cjs
node tests/test-injury.cjs
node tests/test-ai-governance.cjs
node tests/test-army-strategy.cjs
node tests/test-research.cjs
node tests/test-commerce.cjs
node tests/test-tech-capacity.cjs
node tests/test-hero-skills.cjs
node tests/test-skills.cjs
node tests/test-skill-framework.cjs
node tests/test-skill-events.cjs
node tests/test-skill-sortie.cjs
node tests/test-skill-conditions.cjs
node tests/test-skill-confirmed-conditions.cjs
node tests/test-skill-governance-network.cjs
node tests/test-skill-medical-recovery.cjs
node tests/test-skill-medical-cooperation.cjs
node tests/test-skill-pass-recruitment.cjs
node tests/test-skill-evacuation.cjs
node tests/test-skill-council-capacity.cjs
node tests/test-skill-pass-raid.cjs
node tests/test-skill-capacity.cjs
node tests/test-skill-diplomacy.cjs
node tests/test-skill-resources.cjs
node tests/test-skill-departure.cjs
node tests/test-skill-strike.cjs
node tests/test-skill-contexts.cjs
node tests/test-skill-active.cjs
node tests/test-skill-lifecycle.cjs
node tests/test-skill-catalogue.cjs
node tests/test-engine.cjs
node tests/test-ruler-personality.cjs
node tests/test-camp-wounded.cjs
node tests/test-camp-grain.cjs
node tests/test-city-capacity.cjs
node tests/test-defeat-return.cjs
node tests/test-public-support.cjs
node tests/test-world-map.cjs
node tests/test-battle-ui.cjs
node tests/test-scenario-184.cjs
node tests/test-money.cjs
node tests/test-attachments.cjs
node tests/test-unit-composition.cjs
```

2026-10-16技能接线当前状态：186条完整、7条部分、106条未启用，149人194个运行技能。本批完整新增魏延子午谷、鲁肃两技能、孙仲聚众再起、高览截阵合击、程昱坚壁清野、沮授统筹、邓艾渡阴平；重门之策仅完成关口分支，山地城市保留待定，不计为完整。capacity/recruitmentBase派生基础速率，cityRecruitLimit(c,s)允许关口技能上限且不超过驻军容量，原始rate仍为0，无新存档字段。terrainSlowReduction与轻装对同一地形减速取最高减免，再另算渡河及其他速度效果。recruitmentLimitRatio用于孙仲严格50%阈值。鲁肃缔盟只认实际使臣。程昱坚壁清野复用evacuateCity事务：内政官选择一跳相邻己方据点，携80%可战兵和粮草、全部伤兵及驻将撤离，剩余20%兵粮消失，忽略领兵上限、不另收出征费用。原城保留归属和金钱，当前耐久损失80%，粮兵税产出再乘40%持续30秒。同行武将不作额外副将、不提供随军战斗技能；入城全部留城，覆灭全部正常败退。货粮先填目的城粮仓，再按实际接收兵伤人数结算正常入城补粮，均不超过容量；溢出返程不再携粮或武将。 v20新增可选army.cargo、city.productionPenalty、hero.councilArmies与army.passRaid，缺失不补、有值严格校验，完整契约见SKILLS_API.md。

飞将接入后已通过专项8项、引擎115项、公共技能接口12项、既有武将技能17项、技能事件21项及状态效果14项；上述改动涉及的7个JS/CJS文件语法检查通过。随军常驻加速复用movementSpeed，接战/累计战斗/击溃复用公共事件；grantStatus新增minimumRemaining时长模式，不缩短已有期限，无新存档字段。辕门射戟已按当前未交战条件接入，10项专项覆盖道路角色、原位反向、有效武力、非法施放原子性、军令替换、存档到城、失城交战与DOM。辕门射戟阶段180条完整技能与7条部分技能绑定核对通过，目录354个野战/守城与存档往返情境通过；辕门射戟复用现有军令字段，无新字段。辕门射戟新增后军队战略20项、AI治理10项、借道撤离15项、引擎115项、既有武将技能17项、公共技能接口12项、事件21项及战场DOM11项均通过；语法检查通过。铁骑、幼麟新增后16个相关测试脚本全部通过：两技能各8项专项、引擎115项、技能事件21项、兵种人数12项、兵种效果15项、受伤11项、地图23项、AI治理10项、军队战略20项及既有技能/状态回归；铁骑/幼麟阶段177条完整与7条部分绑定、358个目录野战/守城与存档情境通过，8个改动JS/CJS文件语法检查通过，未做真实浏览器验收。铁骑、幼麟均已接入；前者复用统一扣兵队列及骑兵额外贡献，后者用v20可选hero.skillCombatGrowth保存本局交战余秒与成长。庞统连环已按敌对道路范围接入，8项专项、引擎115项、公共接口12项、事件21项、主动包8项、道路施技8项、多模式施技12项及既有技能/状态回归通过，7个改动JS/CJS文件语法检查通过（未做真实浏览器验收），复用主动效果包与负面普攻数值状态；庞统阶段178条完整、7条部分绑定与360个目录情境通过。法正两技能已接入公共新伤归因和受损后交战叠层；费祎治蜀、通好与司马懿坚守也已接入；张辽袭营已完成：仅相邻敌城、40%兵力受当前上限限制，首战起30秒仅普攻增减伤。

本轮新增法正定军奇谋/睚眦、费祎通好/治蜀、司马懿坚守。专项入口：`node tests/test-skill-dingjun.cjs`（10项）、`node tests/test-skill-yazi.cjs`（7项）、`node tests/test-skill-tonghao.cjs`（7项）、`node tests/test-skill-zhishu.cjs`（3项）、`node tests/test-skill-jianshou.cjs`（7项）。共用新伤事件与实际来源、受损后交战叠层、旧盟外交资格、交战阈值按目标触发及驻军失守状态寿命；v20可选字段见SKILLS_API.md。26个相关测试脚本全部通过，183条完整和7条部分绑定核对通过，370个目录野战/守城与存档情境通过。新增技能专项合计34项（定军奇谋追加旧档自定义军队ID退场回归后为10项）；最后的历史引用兼容修正已重跑定军奇谋及坚守专项。11个本轮改动JS/CJS文件语法检查通过，300条原文快照未改；尚未做真实浏览器验收。

本批新增经天纬地、卧龙、武圣、刚而自矜、燕人咆哮后，73个测试脚本全部通过（全量发现的两处测试/绑定问题修复后重跑对应脚本）：引擎115项；多模式施技12项、洞察消费11项、武力贡献与命中扣士气8项、出征属性与副将排除7项、低兵力追加8项；目录350个野战/守城与存档情境通过，93个JS/CJS语法检查通过。攻城公式测试改用徐庶固定属性以隔离关羽新出征+5，不放宽逐队求和断言；正式技能名按原300条清单校正。新增受伤反应14项、对阵属性/正常伤率9项专项通过。渡阴平专项覆盖13项阈值/角色、穿关保护、道路拦截、攻关、首次攻城、读档、地形与DOM。军议容量专项覆盖6项个人范围、占位、刷新、释放与严格读档。撤城专项覆盖9项原子报价、兵种守恒、同行身份、粮货入城、满城返程、覆灭、减产期限、严格存档及DOM。test-skill-pass-recruitment.cjs覆盖14项生产修正、容量、离城、存档、DOM、全地图道路减速、地域与使臣范围；协同专项补高览冷却与来源撤销。全目录测试改为同时核对完整和部分技能绑定并分别报告，避免部分实现被错误计为完成。未做真实浏览器验收，300条规格原文保留；工作区XLSX存在同期人工更新，本批未改写、未自动导入新修订，快照身份见SKILL_SPECIFICATIONS.md。

AI单主将剩余兵力测试固定随机种子1；相同种子下旧引擎和新引擎均派362人，种子3964193269均不于首轮派兵。原兵数、主将和粮耗断言保留。伤势副将测试计入黄忠208年已确认的+6武力。

AI治理的无将后备出兵测试现固定随机种子8；原随机种子3964193269在本批修改前后都不会于首轮派兵，不能用随机的一轮发令判定后备派兵是否可用。原派兵、治理留守断言不变。

上一批的AI人数断言已修正测试前提：基础兵粮/主将上限测试明确设置魏方无君主，并固定随机种子8，保留原人数下限与扣粮断言；君主额外留粮由test-ruler-personality.cjs独立覆盖。该调整不修改AI实际规则，也不放宽断言。共享目录中的君主、兵种与科技改动均保留。自动逻辑与DOM检查通过，本批未进行真实浏览器验收。

| 检查 | 通过项数 |
|---|---:|
| 君主性格与任命（含DOM） | 17 |
| 单向好感与背盟（含DOM） | 22 |
| 引擎 | 115 |
| 败退归队、距离、失城改投及存档兼容 | 12 |
| 地图及DOM逻辑 | 23 |
| 小剧本界面与部队识别（含隐匿、共用技能控件） | 11 |
| 新效果及调用接口 | 25 |
| 跨城、集结、增援与防守压力 | 20 |
| 局内科技（含DOM） | 17 |
| 商业科技与配属费用（含DOM） | 10 |
| 科技容量与武将调遣 | 7 |
| 联盟借道与解盟撤离（含DOM） | 15 |
| 金钱税收（含DOM） | 14 |
| 精锐配属及军费（含DOM） | 15 |
| 兵种人数、地形与冲撞 | 12 |
| 驻扎 / 伤兵（含DOM交互） | 12 |
| 驻扎粮耗（含DOM交互） | 9 |
| 城市容量及返程（含DOM交互） | 17 |
| 民心动态/产出 | 11 |
| 技能接口 / 既有技能 / 基础框架 / 战斗事件 / 出征与盾碎击溃 / 条件数值 | 12 / 17 / 17 / 21 / 20 / 14 |
| AI治理 / 内政官 / 受伤 / 外交 | 10 / 8 / 11 / 14 |
| 状态效果 / 扩展效果 / 最新效果 | 14 / 13 / 6 |
| 武将关系 | 21 |
| 武将库 / 地形 / 黄巾剧本预览 | 三个独立脚本通过（未输出分项数量） |

引擎覆盖战斗曲线、政治、调遣、关口、地理行军、粮草、主副将、带兵上限、多人野战、士气、迁移与长期模拟；地图覆盖数据/最短路、查询、视口、粮草/士气UI、副将选择、WASD。地图测试校验全国据点与道路；逐城基础表及武将配置应分别对照world-map.js和heroes.js。文档维护优先核对数据表和源码，不添加只镜像文本的测试。

年月/季节另以DOM适配器检查全部月份、换季、跨年和读档后的累计时间保留；未计入固定测试脚本项数。行军时间表采用当前6基础速度；败退距离计时复用同一道路折算距离。

2026-10-09补入30名地方势力人物后，112项引擎、21项关系检查通过；上一轮武将库DOM及184年预览DOM检查通过；修改的JS语法检查通过，未进行真实浏览器验收。本批武将编辑表两页已渲染，逐格核对保留原151条人物、465条关系及6条备注，新增30人、30条默认关系、56条指定君主倾向及3条忠诚限制，筛选范围扩展并保留冻结行列。生卒年表与184年预览现已按繁体登场位置参考表原始表扩展为181人；当前黄巾剧本读取216人公共出场资料，保留士燮为交趾在野后为216人、60名初始所属武将，初始城市见游戏机制，技能未新增配置；打开XLSX时滚动位置可能复位至表头。

真实浏览器验收尚未完成：此前本地URL被浏览器工具安全策略阻止，本次未重新进行浏览器验收。静态SVG/表格检查与DOM适配器不能代替浏览器交互验收。人工检查：

1. 年月与四季显示、跨年换季、窄屏时间标签；桌面、窄屏、矮窗口的页面/面板滚动与库存换行；全国铺满、全图、侧栏两列和城名可读性。
2. 运行中拖滑块、选主将、不带武将、比例0调遣，确认焦点稳定及耗粮提示同步。
3. 缺粮拒绝出兵、补粮后可下令；关口默认不征兵不产粮，出兵扣本关粮。
4. 地图鼠标/WASD/方向键与搜索输入互不干扰；全国边界、退出后停止移动。
5. 行军、返程、占城、修复、多将离城与读档续行；读档不重复补粮。败退面板倒计时随倍速推进，暂停不减少；败退武将不能再次派遣，归队后恢复可选，目的城失守时显示追加时间。
6. 通用技能控件的救主/挟天子目标切换、冷却/次数显示、缺粮禁用及施法后刷新；400人上限与粮耗一致；多人野战停驻、援军到场、持续选敌及同时伤亡。
7. 驻扎/继续行军按钮、地图“驻扎”标记、伤兵与可战兵分开显示；恢复6秒边界、交战暂停、入城转交、读档续时；供粮据点、耗粮速度、缺粮提示及多队共粮。
8. 城市容量/自动征兵上限/粮草停征提示、满城无将返程标记、主副将留城与满城返程消失。
9. 城市士气和部队悬停数值、分档最终伤害、3/4秒下降；读档保留士气及未满一点的扣点进度。
10. 跨城可达目标、当前路段/最终目标/集结点显示；己方满城与盟友据点可经过，敌城只能作为终点；解盟后撤离轨迹与保护随存档保留，撤离禁用驻扎；检查第三方拦截、备用路线、满城回收及撤离受阻。
11. 其他前线吃紧时暂缓联合进攻，实际敌军逼近时抽兵回援；压力缓解再出发，已出发队伍继续行军。通过军情和部队列表核对，不要求新增守城压力数值面板。

玩家请求优先，新增系统应保持小范围、独立规则与存档兼容。全国战局和表内其余技能仍未完成，不应因目录绑定顺手扩充剧本或新增建设、俘虏、完整围城。

城市被敌军抵达城下攻击时，征兵和产粮在政治、技能等加成结算后最终乘50%；与占领整备的40%叠乘，同时存在时产出正常值的20%。敌军仅在途中或参与野战不触发，己方及盟军不触发，脱战自动解除交战减产；关口默认不征兵、不产粮。实际每步产出沿用tick开头结算，敌军本步抵达后的下一步开始减产。cityProductionFactor共用于面板、势力合计和实际生产。

占领整备共用现有recoveryUntil：time < recoveryUntil时征兵与产粮均乘0.4，等于到期时间即恢复。政治加成仍叠乘，关口始终为0；不减少已有库存。复用既有字段，无需升存档版本，旧档剩余整备时间也适用于产粮；再次占领重新设置45秒。

## 多副将出征

军队deputies保存副将ID数组，hero仍为唯一主将。send新增第六参数deputyIds，默认空数组；下令先验证全部成员，失败原子返回，合法时所有成员city=null、army=军队ID。release必须释放全部随军将，覆盖增援、占领、覆灭及盟城返程后的抵达。AI会跨队选择主副将。aiExpedition汇总可达前后方城市的实际配队，分别按本城70%兵力与粮草可负担人数用send拆队；attack/gather队伍持续计入同目标筹兵量。aiExpeditionPlan先按统率/武力/智力优先级选择驻将，每人只领一队，够用即停止增加队伍；所有队伍按剩余人数/剩余队数向上取整，再按主将上限与后续容量约束调整；同上限队伍人数相差不超过1，始终满足各将上限和每队至少30。有可出征武将时只安排有主将的队伍，按兵粮预算和这些武将的带兵容量决定实际出兵量，容量不足的兵力留城；完全没有可出征武将时才启用无将队后备方案。900人预算配两将时派400+400、留100，配三将时可派300+300+300；例子均以每将上限400且兵粮足够为前提。实际派出总兵力用于攻城实力门槛，不能按留城兵力虚增进攻预算；无将后备队同样均分以避免零头小队。实际计划合计用于战力判断，每队通过send独立扣粮、绑定武将。 分兵后optimizeAiOfficers对主将替换/交换、跨队副将分配、主副将换位做最多2×驻将数+2轮的确定性改进，候选必须符合带兵上限、成员唯一和有将队数约束。评分用真实armyCombatStats：部队人数×攻击倍率×期望暴击倍率×(1+0.25×破防)/(1−减伤)×士气，参考敌智70；龙胆和免整备分别加人数×0.05/0.03的策略价值。留守战力权重0.1，政治经济权重为出征人数×0.25×(征兵加成+产粮加成)，关口不计经济。上述权重仅用于AI决策，不改变战斗公式；不使用原始四维简单求和或修改武将原属性。

armyCombatStats生成临时有效属性，不修改人物目录或状态原始四维。最低项基于主将受伤修正后的统率/武力/智力；副将对应项最高值×0.9严格高于才替换，仅一项。并列最低取增益最大，增益再并列按统率/武力/智力顺序。有效智力统一用于破防与暴击，包括100智力门槛；政治不受补强影响。驻城规则、整备45秒、行军和每兵粮耗不变。

validateArmyOfficers校验军队ID唯一、主副将无重复、同势力、city=null、无transfer、hero.army与军队成员双向一致。旧v1～v4仅在deputies缺失时补[]，已有非法值仍拒绝；v5及以后缺失deputies拒绝。存档版本升级不重置在途进度、粮仓或政治。

每队最多一名副将，玩家与AI使用相同限制。勾选另一名副将会替换当前选择，取消勾选可不带副将。沿用v20，deputies仍保存数组；旧档已在途的多副将部队保留原编成与随军关系，入城后再次出兵按一名上限执行，不裁减或丢失武将。

UI使用互斥的副将复选框、至多一项的选择数组和战斗属性预览；换主将排除同名副将，换城/读档/重开清理选择。比例0或不带武将模式不提交副将，输入聚焦期间更新预览但不重建稳定的复选框。测试包含例子、并列/无提升、小数、攻防/智力实际伤害、全员离城/返回/占领/败退、迁移与无效存档、UI替换/取消副将及切换模式。

## 带兵上限与野战队伍

所有武将初始带兵上限为400，单队按主将的 `troopLimit` 限制，副将不叠加，无主将默认400。玩家滑块为0～100%，步进5%，以本次可出兵上限为基数：上限=floor(min(城内兵力×90%, 主将带兵上限))，人数=floor(上限×滑块比例)。400人上限时65%为260人、100%为400人；不足30人不能出兵，0仍用于调遣。粮钱不足不改变滑块基数，报价提示并阻止出兵；手动兵种配置超额时不自动缩减。引擎send/previewExpedition仍使用驻军比例，UI统一换算后用于报价与实际出兵，AI和存档不变。城内驻军另受城市容量限制。野战各队保持独立。同一道路敌军实际相遇后停在交战点，援军抵达该点才加入。每队每游戏秒攻击一次，优先选择尚未被友军攻击的敌队，其次选被围攻队数最少的敌队；同一交战点距离相同，按入战先后选择，同时入战按部队顺序。有效目标持续锁定，消灭或离开后重新选敌。所有野战攻击用本轮扣兵前的兵力计算，汇总同时扣除；允许集火，被攻击不额外反击，溢出伤害不转移。野战集火按同一实际目标本轮正伤害普通攻击从高到低排序，依次乘100%、90%、75%、70%，第五队起统一65%，再四舍五入，最低1点。每轮重排，各目标独立；无法攻击或伤害为0不占名额。折算包含本次普攻内的暴击、冲撞和连击，独立技能伤害与持续扣兵不参与；攻城守城不应用此折算。战场不再有敌人时，未下达驻扎令的部队恢复行军。到达己方城池后计入驻军。

存档从v6起保存武将带兵上限，旧v1～v5仅补缺失的上限，保留低于400的自定义有效上限，高于400的上限读档时压至400。旧档在途超过400人的部队保留兵力，限制用于后续新出兵。新版本缺失上限或非正整数上限拒绝导入。全局武将可在heroes.js各行第七项单独配置上限，省略时为400；现有部队兵力不裁减；所有新出兵、AI拆队与救主均受400人的全局上限限制。

野战内部入口fieldBattles负责道路连续碰撞、停驻、目标分配和伤害汇总。军队可选字段fieldTarget保存目标ID，fieldJoinedAt保存本次入战游戏时间；离战删除，旧档缺失时自动重新选敌与记录入战时间，缺失字段仍兼容。validate校验字段类型及时间范围；目标失效在下一次野战更新清理。保留基础伤害公式与暴击随机序列机制；士气作为最终倍率，攻城仍逐队结算。

## 士气

城市驻军和部队的基础士气为100。士气90～105不影响伤害，80～89最终伤害×0.9，70～79×0.8，60～69×0.7，低于60×0.6（低于50仍减40%），大于105×1.1；士气最低0。所有属性、减伤、城防和暴击计算完成后，最后乘士气系数，再统一取整并限制实际伤亡不超过目标兵力。

交战时比较双方统率、武力折算后的攻击倍率，包含副将补强，不含兵力、城防、暴击或士气。低于对手为劣势，每2游戏秒减1；优势或相同每3秒减1。野战按当前攻击目标比较；多队攻城时守军按攻击倍率最高的敌队比较，只保留一个士气计时器。至少150名可战兵且能够攻击的敌队才计入围攻：野战按以本队为当前攻击目标的敌队统计，攻城按已抵达且未参与野战的攻城队统计。K队的士气损耗倍率为1＋20%×min(4,max(0,K－1))，最高1.8倍；不足150人的队伍不增加倍率，伤兵不计。按实际抵达时间分段累计，伤亡后下一次结算重新统计。围攻与夹击的1.5倍取较高值，再叠乘部队恐慌的2倍；城市恐慌仍不影响士气。单纯围攻不施加状态，不增加断粮等独立扣士气效果。只累计实际交战时间，停止交战暂停扣点计时；驻扎每6秒回1点士气至100，整军等状态另算；进度以减1点的完成比例保存，切换目标或优劣时保留。达到扣点时先降士气，再计算本次伤害。

野战集火专项：`node tests/test-focus-damage.cjs`，覆盖1～7队贡献比例、排序无关性、缴械排除、独立目标与伤兵结算；无新增存档字段。

围攻士气专项：`node tests/test-surround-morale.cjs`，覆盖野战与攻城倍率封顶、150人门槛、失去攻击能力、状态叠加、增援抵达时间、目标锁定及存档计时。无新增持久化字段。

出兵继承驻军士气，新的部队扣点进度从0开始；增援入城按双方兵力加权合并士气（可有小数，按80≤士气<90等区间判断），驻军原扣点进度保留；占城继承获胜部队士气与扣点进度。征兵不自动提升士气。赵云龙胆额外保障所属部队/驻军士气至少90。

士气字段自v7起：城市和军队保存morale、moraleClock。morale为有限非负数（无105上限），moraleClock为[0,1)内的扣点完成比例，不是秒数。每个交战小步累加dt/3或dt/4，扣除完整点数并保留余数。旧v1～v6仅为缺失字段补100与0，保留已有合法值；v7及以后缺字段或非法数值拒绝导入，读档不重置士气和扣点进度。

技能实现与边界见[GAME_MECHANICS.md](GAME_MECHANICS.md)末节。当前接口：heroSkills / skillAvailability / listSkillActions / listSkillTargets / quoteSkill / castSkill / previewSupport / supportTargets / canDispatchTo / armyTravelTime / recruitTokenRate / applyStatus / syncSkillStatuses。skillActions按机制报价并提交；UI在城市/部队面板生成操作。事件共用advanceCombatSkills/dispatchAttackEvents，来源状态通过skillGrant维持独立寿命并去重效果。condition/chargeHit/allyInjured分别为持续受攻、真实冲撞和新伤；civil适配器处理和平资格、离任保留及每次占领整备，capture适配器处理成长与邻城士气。新主动键惰性保存，旧必需键不变；详细schema、上限及验证见SKILLS_API.md。新增技能没有AI主动施放策略，不扩充11将；真实浏览器验收尚未完成。

## AI治理调配

aiGovernancePlan为纯决策：先空缺、再内政接替、再后方军事人才调前线；aiManageOfficers在每轮AI出征之前提交一次调遣。startHeroTransfer为引擎内部同势力通用入口，公开transferHero仍限制玩家蜀方，避免UI越权操作敌将。复用hero.transfer与现有地理行军、失城返程，city.governor保存实际任命。

aiOfficerRole按当前四维分类，aiGovernor选择本城暂时留守人选；任命分在政治治理分上叠加`stationedProfile`的驻城经济/支持价值，治理技能参与选择但不按姓名特判。有效统帅≥75的治理人选正常进入AI主将及副将候选，不受内政官身份限制，无需兵力缺口或替补先到城；配队仍比较战斗收益与留守治理收益，不保证每次出征。有效统帅低于75的治理人选及普通内政型继续留守。出征自动卸任，AI可从剩余驻将重新任命；无人合适则内政职位暂缺。aiAppointGovernors以人员签名（城市归属、现任、可任职驻将及有效四维、远程治理目标）跳过无变化的重算；每步生产仍执行updateCivil与耐久钳制。只排除AI候选，不限制玩家或send。角色阈值和调配规则见GAME_MECHANICS.md。新检查test-ai-governance.cjs覆盖全城补齐、人数不足、诸葛亮接替、前线调配、权限、路线和读档，test-ai-stationed.cjs另覆盖技能权重与签名缓存；UI测试只验证DOM逻辑，不代替真实浏览器验收。

## 页面内武将列表

index.html内嵌hero-library-screen，加载hero-library-data.js → hero-library.js并复用heroes.js目录；仅切换视图显隐，不重新加载页面或重建战局。2026-10-22同步`../outputs/heroes-edit-20261003/武将编辑表.xlsx`的“武将编辑”!A6:J242，以A列ID匹配237人，仅读取G:J的296条技能名字/效果，不导入四维、关系或战斗规则；同日再补入新增21人的26条非空技能栏，共322条。`HeroLibraryData.skills`保存每人两组{name,description}，缺失项显示未配置；`HeroLibraryNames`保留名字映射。详情统一展示通用技能描述，不读取SkillCatalogue.registry，不展示具体战局效果或实装状态；此处仅为资料展示，不修改引擎技能绑定。表末说明不作为人物或执行指令，全部资料以转义文本渲染。

效果表快照取`../outputs/heroes-edit-20260929/效果表.xlsx`的Sheet1!A2:B59（57种不同状态，轻装重复说明合并）、D2:E7（6种地形）及A62:B62（军议技）。资料表保留表格措辞，不作为引擎公式；精确结算见STATUS_EFFECTS.md。列表页和武将详情均可打开独立dialog，按名称/描述搜索并按类型筛选，支持无结果提示；关闭或Esc恢复发起按钮焦点，返回主页面时关闭所有资料弹窗。武将详情与效果表支持点击外侧遮罩关闭，依据弹窗边界判断，内部留白或内容点击不关闭；效果表位于上层时仅关闭效果表。test-hero-library.cjs覆盖四侧点击、内部保留及双层窗口返回；此为DOM逻辑检查，未进行实际浏览器验收。更新资料时重新核对XLSX，页面不在运行时解析或修改表格。

本次hero-library.js、hero-library-data.js及测试语法检查通过；武将库DOM测试覆盖全目录、通用技能描述、效果去重及筛选、双层弹窗返回和HTML转义，另通过23项地图DOM及12项技能接口检查。浏览器工具本会话已拒绝本地file协议访问，未进行真实浏览器视觉验收；人工检查长描述滚动、移动端表格宽度、效果表搜索和从详情打开/关闭后的焦点。

主页面按钮在当前页面内打开列表；“← 返回”按钮与Esc关闭列表并恢复主页面、焦点，搜索条件保留，战局继续保持主页面的暂停状态；首页底部旧武将库及其渲染绑定已移除，首页改为两张剧本卡片，窄屏单列。2026-10-11首页布局调整后，app.js语法检查、武将列表与黄巾预览DOM检查、8项战局UI和23项地图检查通过；浏览器工具拒绝访问本地file协议，未完成真实浏览器布局验收。样式限定在列表和详情范围内。列表整行支持点击，姓名为原生按钮支持键盘，详情使用原生dialog、关闭按钮及Esc。窄屏表格横向滚动，搜索无结果显示提示。语法检查、node tests/test-hero-library.cjs及地图/DOM逻辑测试通过（最新结果见第8节）；尚未进行实际浏览器视觉验收。

## 受伤结算维护

敌我有效武力差为+10/+20/+30/≥+40时，单次受伤概率分别为1%/1.6%/2.2%/3.5%；差0为0.3%，≤−20为0.1%，各档之间线性插值。

hero.injuryRemaining为累计脱战剩余秒数，范围0～120；城市和部队injuryClock为累计交战秒数[0,10)，injuryThreat为本周期实际造成兵损的最高敌方有效武力或null。v1～v9仅补缺失字段，v10缺失或非法字段拒绝。heroEffectiveStats不改原始属性，军队补强及AI评分使用有效值。injuryFrame/injuryContact/injuryDamage收集单步战斗快照，settleInjuries在全部伤害后统一抽签与恢复；即使随后城池换主或武将撤回，也不能把伤势算给新城主。所有随机数继续使用存档rngState。运行node tests/test-injury.cjs覆盖来源切换、围攻、恢复、免疫、迁移和真实攻城计时。

## 内政官实现

city.governor为实际任职ID或null。cityPolitics保留城防最高驻将规则，economicPolitics只返回cityGovernor的政治，产粮与征兵改用后者。appointGovernor为玩家任免入口，拒绝敌方、关口、非驻将及结束战局操作；成功出征/调遣时dismissGovernor，失城时清空。AI通过aiAppointGovernors在调配前及每步调遣推进后提交候选任命，不在只读计划函数中修改状态；候选评分包含驻城治理技能的经济/支持价值，并以人员签名缓存避免每0.25秒全量重算。旧版本只补缺失governor，v11及以后严格验证，空缺不能读档自动填补。

## 君主性格底层接口

只读`HeroCatalogue.rulers`／`GameEngine.rulerCatalogue`保存36位候选人的四项性格与historical/fantasy资格；不配置韩遂，不改237人名单或人工XLSX。`createGame({rulers:{mode,leaders}})`支持剧本任命覆盖；独立剧本`def.rulerMode`默认historical，`def.factions[].leaderId`明确指定君主。新剧本不根据势力名字推断候选人。荆襄默认三君主、黄巾八君主均已指定。

|接口|用途|
|---|---|
|initializeRulers(state, config)|完整初始化任命；允许null；未知势力、越权任命或不合资格抛错并恢复原对象|
|validateRulers(state)|仅缺失整个对象时迁移；已有数据校验版本、模式、完整键、候选资格、人物引用及重复任命|
|factionRuler / factionPersonality(state, owner)|返回所属仍匹配的君主／只读性格；无有效君主返回null，不自动继承|
|setFactionRuler(state, owner, heroId或null)|供剧本事件任命同势力合资格人物；返回ok/reason，不重置外交、计时或军令|
|factionPolicy(state, owner)|纯计算进攻概率、门槛、休整/留粮、研究与背盟修正，不抽签|
|rulerAllowsOffense(state, city)|供兵城民心、耐久和留粮检查，仅用于进攻|
|aiAttackRequirement / aiProjectedAttackRequirement(state, owner, target)|集结、持续筹兵及小队弱敌例外共用进攻门槛；预计守军先乘城防系数，后者再计入已在途且可入城的守军援军|
|aiTroopRequirement / aiTargetReinforcements / aiTargetDefenseFactor / aiTargetValue|兵力换算基础门槛、估算在途守军援军、按城墙/驻城技能/守方科技政治计算0.7～1.45城防系数、计算据点经济与战略价值评分|

`state.rulers={version:1,mode,leaders}`为v20可选字段，名册仍v1；已失去所属的历史任命记录允许保留，查询回落到原AI策略。旧荆襄/黄巾仅补仍属于该势力的默认君主；其他旧剧本留空。静态性格不复制进存档、不改变四维、政治、技能或城市生产。安民限制不得接入aiDefendFronts；aiSafePlan仅在objective不为null时保留额外粮。冒险系数必须同时用于筹兵目标、集结放行与不足150人例外，不能跳过aiDefensePlan。已有出发军队不撤回，新任君主影响后续决策。结盟公式不变，betrayalChance返回已乘守约系数的最终概率，UI使用同一结果。

具体性格与公式集中在GAME_MECHANICS.md“君主性格”。验证运行`node tests/test-ruler-personality.cjs`，并运行引擎、AI治理、军队战略、外交、联盟、登场、科技、地图及战局DOM回归。旧数值专项使用空君主隔离所测基础规则，新增性格专项用真实默认和对照君主检查决策差异。

## 势力外交底层接口

盟约默认CONFIG.allianceDuration=150；CONFIG.allianceInitiationLimit=2控制当前不同盟友数量。alliancePartnerCount/canInitiateAlliance支持任意势力ID，已到期关系不占名额，读取不修改已有联盟。alliance与proposeAlliance提交时同时检查发起方和目标方上限，目标已满返回target-limit；AI候选提前排除该目标。respondAllianceOffer仍只检查已经创建的有效请求，不追溯取消旧邀请。

可选v20字段allianceOffers={pending,ready}，pending为{from,to,createdAt,expiresAt,duration}，ready为{from,to,readyAt}；旧档缺失即无请求，不补发历史提议。有字段严格校验引用、重复、数值和截止时间。CONFIG.allianceOfferLifetime=60、aiAllianceStartAt=60，AI常规检查先对双方调用aiProposeAlliance，再处理技能、调将、出兵和研究，防止先向即将结盟的一方下达进攻或把使臣调走；若外交触发胜利，立即停止本步后续操作。aiProposeAlliance先处理一条最早的本方收件，再考虑主动选择玩家或其他AI为盟友；双方均独立使用aiAllianceEvaluation评估意愿。每个方向使用90秒冷却，待答复不反复抽签，同一发起方最多保留一条待答复邀请，proposeAlliance也执行限制；recordTreatyRelation在缔约、解盟和到期时删除双方旧邀请，覆盖旧档残留邀请，既有冷却不重置；接受或拒绝AI收件后，反向冷却至少延续90秒。玩家不自动处理收件。proposeAlliance依据有效驻城使臣取得技能修正后的盟期并存入请求；respondAllianceOffer同意时从当前游戏时刻开始该完整盟期，无第二次随机成功率判定。查询pendingAllianceOffers过滤失效/灭亡/已结盟请求；玩家明确同意之前不建立联盟。直接剧本预设不走发起上限，已有截止时间不改写。回归入口node tests/test-alliance-offers.cjs（14项），另检查联盟、外交技能、剧本盟约、引擎及战局DOM。

aiAllianceEvaluation为只读查询，不改状态或消耗随机数。势力实力P=各城(100＋可战兵×士气伤害倍率)＋在外可战兵×士气伤害倍率，分母至少100；100为据点战略价值，不是额外驻军。共同敌人必须同时敌对且分别与双方接壤或60秒内有军队逼近，取其中最高实力；S=clamp(共同敌人实力/max(双方实力)−0.5)，R=clamp(目标60秒内来袭兵力/己方实力)，W=clamp(目标实力/己方实力−1)，O=clamp(己方以目标所属城市为最终目的地的非撤离兵力/目标实力)×(1−R)×(1−S)。clamp限制0～1。意愿=己方对目标好感/200＋0.25S＋0.35R＋0.15W−0.3O−0.2×clamp((50−目标对己方好感)/50)＋(君主安民−扩张)×0.001，无君主最后项为0，最终限制0～85%。候选意愿距最高不超过0.1时按意愿加权抽选，然后独立抽一次发起意愿；AI受邀方仅抽一次接受意愿。所有抽签沿用rngState，实际请求沿用allianceOffers，无新存档字段。玩家主动出使公式、背盟概率、盟约时长与胜利判定不变。专项入口node tests/test-ai-alliance.cjs。cancelOperation保留march.origin，receiveArmy识别已经回到最初出兵城的军队，超容量部分解散且仍移交武将、伤兵及实际入城补粮；避免把原敌城误当出发地而反复返程。


行为接口已接入：`recordFactionAttack`在send成功提交时及AI后方集结军令指定最终敌城时调用；同一无序势力对只扣首次进攻，被攻击方对攻击方−5。`recordTreatyRelation`供盟约成立、正常到期与背盟的单次状态转换调用（formed双方+3、expired双方+5、betrayed被背弃方−8），由实际盟约增删防止重复结算，不作为可重复点击的事件。`diplomacyGiftQuote`纯查询，`giveDiplomacyGift`原子提交，参数(state,from,to,resource,amount,sourceId=null,targetId=null)；城市库存不足或无空间不允许部分赠送。`recordDiplomacyVictory`由实际击溃归因及占城调用，方向冷却60秒；救援记录仅接受实际击溃盟城城下敌军，tick清场时结算。

v20外交对象增加可选`behavior={wars,gifts,victories,rescues}`：wars保存无序势力对；gifts/victories保存{from,to,readyAt}；rescues保存{city,owner,helpers}。新局初始化空数组；旧档缺少行为对象时，首次使用从当前敌对在途/集结军令推导既有战争且不扣分，无现存军令的过往战事无法推断，不补算历史奖惩。已有字段严格校验形状、引用、重复与时间。存档保留战争、冷却及待解围记录，读档不重领奖励；不使用无限增长的事件ID记录普通战果。独立剧本可复用势力事件接口，资源赠送需实际城市库存，名册预览不模拟战斗，黄巾实战入口使用主引擎。

完整数值见GAME_MECHANICS.md“外交行为与好感变化”。新增检查入口`node tests/test-diplomacy-actions.cjs`；另运行引擎、联盟、好感、借道、君主、AI、地图与战局DOM。


关系计算与持久化均在engine.js，不依赖DOM、浏览器存储或固定三势力名单。共用函数从state.factions读取任意剧本势力ID数组，荆襄无该字段时使用FACTIONS。createGame({diplomacy})及createScenarioRoster(def)的def.diplomacy接受相同配置；未配置方向均为50。当前两个剧本均无历史预设、无默认科技好感加成，以下只是可用配置示例：

```js
const diplomacy = {
  initial: [{from:'wei', to:'shu', value:40}],
  technologyEffects: [{
    owner:'shu', technology:'households',
    changes:[{from:'wei', to:'shu', delta:15}]
  }]
};
const state = GameEngine.createGame({diplomacy});
// “魏对蜀”改变，不隐式改变“蜀对魏”。事件ID由剧本提供，须稳定且唯一。
GameEngine.applyFactionRelationEffect(state, 'event:relief-001', [
  {from:'wei', to:'shu', delta:10},
  {from:'shu', to:'wei', delta:5}
]);
```

|接口|职责|
|---|---|
|initializeDiplomacy(state, config)|仅首次创建；拒绝覆盖已有对象。检查初始有向关系及科技配置|
|validateDiplomacy(state)|仅整个对象缺失时迁移；已有对象严格校验完整矩阵、范围、引用、计时与去重记录|
|factionAffinity(state, from, to)|只读单向好感；同势力或未知势力报错，旧档无对象按50查询|
|changeFactionAffinity(state, from, to, delta)|单次有限数值增减并裁至0～100，保留小数；无自动幂等，用于确需重复发生的变化|
|applyFactionRelationEffect(state, id, changes)|全部校验后一次批量调整；同ID只生效一次，appliedEffects持久化；后续事件重复执行返回reason=applied|
|applyTechnologyDiplomacy(state, owner, technology)|科技完成钩子，查配置并以technology:前缀唯一标识调用批量入口；该前缀保留给科技|
|factionAllianceChance(state, proposer, target, envoy)|受邀方对提议方好感加成，0～98%；纯查询|
|betrayalChance(state, from, to) / factionAttackWeight(state, from, to)|单次背盟概率及进攻抽选倍率；纯查询|
|rollFactionBetrayals(state, pairs, aiFactions, random)|供任意剧本适配器调用，按nextBetrayalAt判断检查是否到期；传有效盟约、AI名单、剧本随机源，返回{from,to,chance}列表；仅推进计时及消费随机数，不自行解除盟约|

completeResearch已在真实完成时调用科技钩子；开始研究不调整，重复完成不叠加。同一owner+technology只能配置一个批量效果。荆襄科技引用须来自TECHNOLOGIES；独立剧本可用自己的科技ID，但须由其科技系统在完成时调用钩子，该钩子自身不支付资源或验证前置。createScenarioRoster用于初始化出场与外交资料；黄巾实战统一由engine.tick推进到期、背盟、撤离、研究与胜负，AI名单通过aiFactions(state)取得，不硬编码wei/wu。

荆襄advanceDiplomacy适配器自动检查魏、吴，沿用treatyEnded处理背盟撤离。外交时钟按游戏时间每30秒，tick在边界拆步；基础背盟概率按好感0→30%、50→10%、70→5%、100→0%分段线性插值，再乘1＋(50−君主守约)/100，参数为betrayalHostileChance=.30、betrayalNeutralChance=.10、betrayalFriendlyChance=.05；没有盟约也推进时钟但不抽签。正常过期优先于背盟，同刻科技完成先结算。可选diplomacy沿用v20，内部version=2；保存values、nextBetrayalAt、appliedEffects、technologyEffects，重复读档不重置。此前外交内部version=1的有符号好感在校验合法后按(旧值＋100)÷2一次性转换，未触发的科技调整量同步除以2；升级内部version=2，保留已应用事件、随机序列和检查时刻，不重复换算。无外交对象的旧档默认50（中立）。旧档整个对象缺失时从当前时间起30秒首次检查；非法已有数据拒绝导入。事件批量输入先全量验证，失败无部分修改；战局结束后增减与事件接口拒绝执行。

运行node tests/test-faction-diplomacy.cjs（公式方向、边界、任意势力、真实科技完成、事件幂等、旧档、背盟计时、撤离、AI频率及外交DOM），并运行联盟、借道、研究、军队战略、AI治理、引擎及战局UI检查。人工验收：外交面板双向值、改变数值后刷新、已结盟背盟提示、窄屏换行、使臣切换和手动解盟。当前浏览器工具拒绝file协议，实际浏览器视觉验收未完成；DOM检查与真实浏览器验收须分别记录。

## 概率结盟

成功联盟自本次成功起持续150游戏秒，到期自动解除、恢复敌对并记录军情；外交面板显示剩余秒数。可提前手动解除，交涉冷却仍为90游戏秒，不因解盟重置。暂停不计时，倍速随游戏时间推进；原有联盟胜利仍立即结束战局，结束后不再推进计时。

v16新增allianceExpiresAt，按双方势力ID排序后的键（如shu:wei）保存联盟到期游戏时刻，与alliances一一对应。旧v1～v15仅在缺失该字段时，为现有联盟从存档时间起补150秒；之后重复读档不续期，已有非法字段拒绝导入。新存档严格校验到期时间与联盟对应关系；已到期记录在继续游戏时清除。tick在到期边界拆分时间步，先完成盟约有效时段，再解除联盟处理余下时段；allianceDurationRemaining供UI读取持续时间，allianceRemaining仍表示交涉冷却。

allianceEnvoys筛选蜀方有效驻城使臣，实际交涉调用factionAllianceChance(state,proposer,target,envoy)，叠加受邀方对提议方的好感；CONFIG.allianceAffinityRates=[.007,.008,.009,.01]（各段每点好感修正）。以好感50为中立，0～50／50～70／70～90／90～100各段每增加10点好感，成功率分别增加7／8／9／10个百分点，分段累计且保留小数。CONFIG.allianceIntelligenceRates=[.002,.005,.01]。智力按分段累计：0～80每点加0.2个百分点、80～90每点加0.5个百分点、90以上每点加1个百分点（100以上延续）；80／90／100智力分别贡献16／21／31个百分点。旧allianceChance(envoy)保留为不含好感的基础查询。alliance(state,faction,envoyId)返回{ok,action,success,chance}或{ok:false,reason}；action=break时无需使臣与随机数。合法尝试使用combatRandom一次，失败更新随机序列、日志与目标势力冷却，非法请求不修改状态；成功检查胜利。v13新增allianceReadyAt={wei:0,wu:0}保存可再次结盟的游戏时间；v1～v12仅缺失时补0，v13严格校验，读档保留剩余冷却。UI外交区显示当前使臣、更换按钮及双向好感，已结盟时显示对方背盟概率，仍不展示结盟成功率；更换打开独立原生dialog，按姓名/城池搜索、智力降序、限高滚动。弹窗开启时暂停战局和地图快捷键，选择人选不触发交涉；列表点击时重新校验驻城资格，关闭后焦点返回更换按钮。结盟须选择一名己方驻城武将作为使臣，成功率=clamp(30%＋使臣原始智力分段加成＋好感分段修正, 0%, 98%)。对方好感为50时，智力60/80/100/110分别为42%/46%/61%/71%；不计副将补强。每次点击只抽签一次，失败保持敌对并记录军情，成功立即结盟并检查胜利。使臣须处于己方据点驻守状态，出征、调遣或在野者不可选；内政官可出使，职位不变。当前为即时交涉，无行军或资源消耗，不改变武将位置；每次有效结盟尝试无论成功失败，对该势力冷却90游戏秒；魏吴分别计时，更换使臣不重置，冷却中不抽签；解除联盟不受限制且不清除原冷却。解除联盟无需使臣与抽签，立即恢复敌对；已灭亡势力不可新结盟。

道路地形按2026-10-01效果表更新：山路速度75%/伤害85%，险道55%/80%，河流80%/90%，长江大河70%/80%，丘陵85%/100%，平原100%/100%。travel返回terrainId、waterType、terrainTags、damageFactor，damage事件context附带前三项，供技能判定；attackDamage仅同一道路野战乘地形倍率，技能后士气前，不影响攻城。无存档新字段，旧档保留进度并按新行军耗时推进。修改后运行test-terrain.cjs及引擎/地图相关测试。

## 民心动态（2026-10-05）

各试玩据点（含关口）独立保存city.publicSupport，初始100、范围0～100。三种状态互斥：①敌军在城下交战时，不论城防高低，每游戏秒下降0.4点（每分钟24点）；②未交战但当前耐久/最大耐久严格低于50%时，每秒下降0.5×(1－2×耐久比例)，剩40%/25%/0%时每秒下降0.1/0.25/0.5点；③未交战且耐久≥50%时，每秒恢复0.1×(1＋政治恢复加成)：驻城最高政治按0～110截取，0～80每点增加0.5%恢复加成，80～110每点增加2%，分段累计；政治80加成40%、110加成100%，每分钟6～12点。交战优先，交战与破城损失不叠加，下降时不同时恢复。恐慌将两种下降及技能扣民心翻倍，不放大恢复；多队不重复扣民心。政治不要求任命内政官、不累加。民心修正基础征兵和基础产粮：民心≥80时倍率1；20≤民心<80时倍率为0.2＋(民心－20)×0.7÷60（20时20%、50时55%、接近80时接近90%）；民心<20时两项停产，包括技能额外产出。使用未取整的民心；先乘基础产出，再算政治和技能，最后叠乘占领整备40%及交战50%。已有兵力和粮仓不扣减，民心不影响城防、伤害或士气，每次易主时民心固定降低10点，最低0；各阵营、城市及关口共用，同次占领只扣一次，后续己方增援不扣。恐慌不放大这项固定损失，刘备免整备不免除扣民心；占城当步仍跳过自然变化，读档不追扣。全国地图仍为静态预览。

publicSupportFrames在攻城伤亡前快照城主、耐久比例、政治恢复速度和本步实际交战时长；民心在城防损耗之后结算，但使用该快照比例，越过50%阈值从下一小步生效。本步才抵达的军队只按实际交战时段掉民心，其余和平时段按耐久比例下降或恢复；占城当步跳过变化。publicSupportRate提供UI即时净速率并考虑恐慌与0/100边界。民心继续沿用现有字段，无新增持久化字段，旧档不重置民心。

存档v12：旧v1～v11仅在缺失民心时补100，保留已有合法值；v12及以后缺失、非数值或超出0～100范围的民心拒绝导入。

## 状态效果（2026-10-01）

已按当前效果表接入57种不同效果（重复轻装合并），另有洞察减伤、粮仓失火两种派生状态。新增战意、孤立、隐匿、休整、黄天当立、疗伤、疲敝、洞悉、看破、反计、奋战、反击、迟滞、封疗、强征、破盾、挑衅、蓄势、固志、冒进、护盾。激昂每4秒增加1士气，迎击造成有效武力30%的直接兵损。普通护盾抵扣普攻及直接技能兵损，中毒/燃烧绕过；休整提高治疗速度及转化人数，封疗阻止治疗。隐匿敌军在地图和列表中隐藏，但仍可被道路拦截，攻城时现形。applyNamedStatus统一施加，healWounded/changeMorale/dealTroopLoss统一结算，调用须注明来源以正确处理孤立与看破。军议技通过applyCouncilStatus限制驻城施法者及单支存活目标。沿用v20，运行状态按需保存，读档保留计时与军议锁定。具体武将技能仍仅启用现有绑定；完整规则、ID和示例见 [STATUS_EFFECTS.md](STATUS_EFFECTS.md)。测试入口node tests/test-status-effects.cjs、node tests/test-extra-effects.cjs、node tests/test-latest-effects.cjs、node tests/test-effect-catalogue.cjs；UI另检查node tests/test-battle-ui.cjs。

## 招募关系系数

关系基础概率采用20%、无明确君主倾向默认×1.5、最高95%，硬拒绝0%；招募官智力不直接参与。`evaluate`保留纯关系计算，主引擎`recruitQuote`叠加所选招募官与当前君主技能，`attemptRecruit`使用`rngState`抽签并消耗招募令。

relationships.js当前覆盖237名游戏武将与45名君主候选的向性查询，另有私人关系和故主势力尚存时的忠诚倍率。此前扩充26人及4名君主；2026-10-09再补30名地方势力人物，本批补56条君主倾向与3条忠诚限制；2026-10-22补21名武将及47条指定君主倾向；这些历史批次的大部分任职倾向为待核初稿，非完整历史定论。2026-10-20已接入玩家实际招募及浏览器脚本加载。说明见[RELATIONSHIPS.md](RELATIONSHIPS.md)，逐人系数见[RELATIONSHIP_TABLE.md](RELATIONSHIP_TABLE.md)。运行node tests/test-relationships.cjs验证，node export-relationships.cjs重新导出审阅表。

关系系数2026-10-05第五版（2026-10-07补齐4人目录）：保持独立未接入，修正任职阵营与君主私人偏好混淆；演义来源用novel章节标签，模型推导用design。新增认可继承者列表和凌统/甘宁互斥阶段预览phaseIds，非剧情事件实现；矩阵自身对自身为null，evaluate拒绝自招募。补入26名武将关系、刘禅继承豁免及李傕/郭汜合作与反目阶段；全局216人，当前剧本仍为11人。最新自动检查结果统一见第8节；未进行真实浏览器验收。XLSX两页已渲染复核并核验216条人物、649条关系规则、筛选范围和冻结表头。

## 跨城军令与协同进攻

部队可沿连续的己方与盟友城市、关口借道行军，按地理道路耗时选择最短可达路线；敌方据点只能作为终点，盟友据点只能经过，不能作为驻军目的地。经过时不合兵、不移交武将或伤兵、不补粮，也不占驻军容量。普通出兵、增援与救主部队共用通行权限；武将单独调遣仍限己方道路。非解盟原因导致途经敌城时，仍按原规则停下交战。

手动解盟和150秒自动到期采用相同规则：正在通往原盟友城池的道路上，或尚未走完从原盟友城池出发的路段，立即取消原军令，反向保留实际位置，沿已走过路线退回最先遇到的己方城。撤离与原盟友城市、部队双方互不攻击，第三方敌军仍可拦截并发生野战；不减免已有中毒、燃烧、延迟兵损等状态。撤离不能驻扎、改令或主动攻城，抵达己方城后保护解除。尚未进入借道路段者，到当前路段终点重新寻路，有合法路线则继续，无路则在己方城入城；已越过借道路段、抵达第三方敌城者继续原战斗。

返城只接收容量内可战兵，多余解散，不再次向原盟友返程；武将与伤兵留城，补粮按实际接收人数计算。若原路上的己方城已失守，先沿轨迹退到末端，再寻找仅经过己方/现盟友的合法回城路线；没有合法路线或原路被第三方城市截断时，在端点显示“撤离受阻”，不攻城、不恢复伤兵或士气，待道路恢复后继续。

AI新建进攻计划时，在评分距最优不超过max(0.3, |最优评分|×30%)的目标中加权抽选，评分越高越容易入选（基础权重1～2，再乘2^((50−行动方对目标势力好感)/50)）；同一目标仅保留最佳集结点，避免邻接城市多就被重复抽选。已有联合进攻保持目标。每座供兵城每批进攻按安全配队人数的85%～100%派兵并向下取整，通常每队至少150人；原本不足150但足以进攻弱敌的队伍保留原进攻门槛及30人下限。余兵留城，救援补防不随机削减；兵粮、将领上限、防守留兵与集结出发门槛照常检查。随机仅在实际决策阶段消耗既有rngState，只读配队查询不抽签；同一存档与相同操作可复现，新局可产生不同目标和兵力；好感度按共用diplomacy字段保存，沿用v20。

aiHostileBorders按当前联盟和禁出兵状态收集相邻敌对据点；至少两面临敌时，aiCanSupplyOffense仅在本城驻军不少于相邻敌军驻军总和时允许其向外地进攻集结点供兵。本城作为集结点及aiDefendFronts紧急增援不受限制。AI每9游戏秒从可达的前线及后方城市筹兵，为一个敌城选择相邻己方据点作为城外集结点。各队独立行军，跨过中途己方城市，在集结点通向目标的道路起点等待，不进入驻军；集结不等于主动驻扎，不自动恢复士气/伤兵或消耗驻扎粮草，遭遇敌军仍会交战。相连防区没有明显守城缺口，且已到齐、未交战且未驻扎的兵力N满足N×(0.72/0.7)>守军×0.8×R时（R为君主冒险门槛系数，无君主为1）一起出发；未到齐的队伍继续跟进。集结超时从本次计划首次出兵时开始计300游戏秒（包含赴集结的行军时间），兵力仍不足则取消并回城；目标变为己方后转作增援，结盟或集结城失守取消计划。挟天子限制新出兵，不撤销已下达的军令。

后续检查把同一目标的在途、集结和参战部队合计，筹兵目标为max(400, ceil(守军×0.8×R÷(0.72/0.7)×1.15))，不足且其他前线防守允许时再从前后方出兵，已承诺兵力充足则不重复派遣。同一来源本次选中的配队按本批动员比例派出，实际总数可略超筹兵目标；这是简化的兵数门槛，不保证攻城必胜。前线城驻军少于400时，还可从没有相邻敌城的后方据点调兵补至400，扣除已在途增援并遵守驻军容量，之后可再次出兵。联合进攻通常只派至少150人的队伍；不足150但单队已足以超过弱敌进攻门槛时仍可派出。单队按当前主将与技能派生上限，有可出征将领时优先组织有将队。

AI防守优先：筹兵前先评估各己方据点的邻接敌城可动员兵粮、60游戏秒内预计抵达的敌军、现有驻军、城防耐久与士气。前线按威胁动态留兵，后方先向缺兵前线增援，再考虑进攻；即将到达的援军不能提前释放源城守军。评估某次进攻时不把该目标的静态驻军重复当作侧翼威胁，但其已出动军队照常计入。只在相连的己方防区检查进攻阻力；防守缺口超过max(100人, 所需守军的20%)时，不新开集结、不追加进攻援军，集结人数够了也暂缓出发。待集结部队可抽调回援实际遭敌军逼近的据点；压力缓解后重新检查出发条件，300秒超时仍取消。已经出发的部队继续原军令。

防守估算为启发式策略，不改战斗公式：邻城潜在压力P=最大一城可动员量×35%＋其他邻城可动员量合计×15%，可动员量=min(驻军×70%, 粮草÷2)，盟城与受禁令限制、不能向己方出兵的势力不提供该潜在压力。60秒内逼近军队合计为A；保护系数D=max(0.5, (1＋min(0.4, 当前城防减伤))×当前士气伤害倍率)。预留守军R=ceil(max(P≥30时200否则0, (P＋1.1×A)÷D))。R不按城市容量封顶，严重威胁不能因城小而被忽略。防守缺口=max(0,R−min(容量,驻军＋及时援军))；及时援军须为入城任务，且在最近一支敌军到达前到城，无逼近敌军时以60秒为限。驻扎、正在野战、集结和联合进攻任务不计作及时入城援军。每次实际筹兵上限另受max(0,驻军−R)限制，并保留既有70%动员、粮草及将领容量约束。

沿用v20，新增可选军队字段transitTrail（从最近己方城到当前路段起点的实际经过轨迹）与withdrawal={factions,route,leg}（撤离保护势力、返程路线、当前路段索引）。未借道旧档无需补字段；有字段则严格验证道路连续、当前from/to、势力及军令互斥。保护与返程位置随存档保留，读档不重新开始撤离。运行node tests/test-allied-passage.cjs，另检查联盟、军队策略、武将技能、引擎及地图DOM。

跨城军队可选保存march={origin,destination,via}（最初源城、最终目标、集结途经城或null），协同队伍另保存operation={target,rally,phase,startedAt}（phase为gather/attack）。军令字段沿用既有格式，旧档没有这些字段的在途军队继续原单段命令；有字段则严格验证城市引用、集结道路、阶段、时间及目标一致性，读档不重置行军或等待时间。救主沿用独立support，不与march/operation混存。满城多余兵力优先沿仍连通的己方道路返回最初源城，原路已断则沿最后一段返程；仍只进行一次容量返程。

armyRoute供send与UI目标可达性共用；continueMarch逐段重算路线，沿用roadsFor和地理行军时间，换段不转移中途城市资源。updateOperations在移动前执行，armyGathering统一控制移动与界面状态；每轮按真实抵达人数放行，不能拿尚在后方的部队提前通过门槛。路线换段最多延后一个tick，日志预计耗时不包含集结或战斗等待。测试入口node tests/test-army-strategy.cjs，覆盖唯一1200容量关口面对2000驻军的三城带将集结；武将统帅、武力均75。界面补测位于test-battle-ui.cjs。

防守查询aiDefensePlan、限额配队aiSafePlan均不修改状态或消耗随机数；aiDefendFronts先按实际来袭优先、缺口大小排序，再按友军地理行军距离选择供兵城。每队仍单独扣源城粮草，补防任务使用普通march，不新增存档字段。已派补防兵力占用目的城接收额度，避免重复补满；尚未及时到城仍不能解除出发前的防线检查。test-army-strategy.cjs补测破损城防/低士气预留、及时援军、其他前线阻止出发、集结回援、防守优先及同盟排除。

## 科技开发与验收

完整定义表和持久化契约见[TECHNOLOGY.md](TECHNOLOGY.md)。TECHNOLOGIES、researchQuote、technologyBonus为公开只读查询；startResearch负责扣粮及研究所需金钱，完成在tick的时间边界处理，不允许把科技倍率写回city.rate等基础值。index.html增加research-dialog，app.js的renderResearch与style.css卡片树负责UI，technologies.js须先于engine.js加载。科技弹窗点击外侧可关闭，内部空白与控件不误关；卡片树自适应宽度，常规桌面尽量单屏，窄屏与矮窗口保留滚动。自动暂停改动已通过17项科技、23项地图/DOM及app.js语法检查，未进行真实浏览器验收。科技弹窗作为独立自动暂停条件，不改写paused；关闭按钮、外侧点击及Esc关闭后自然恢复原暂停状态，窗口内显示已暂停且不提供继续按钮；主页面/结束/原暂停照常停止推进。

验收：四方向卡片及前置连线、横向滚动、窄屏、键盘焦点、切换付款城市、缺粮/前置/交战限制、暂停及倍速进度、完成后解锁、旧档导入。自动检查含17项科技测试；真实浏览器验收因本地file地址被安全策略拒绝而未完成，未绕过限制。

科技节点采用纸色卡片、细线连接和分层文字：名称与状态并列，效果使用“粮食产量提高”等正式表述，前置、粮草和耗时分区显示；未满足条件的节点显示说明文字，仅可立项节点显示研究按钮。保留紧凑布局和点击外侧关闭。

## 金钱系统（v18）

WorldMap.moneyBase定义规模税收，逐城moneyProfiles定义富裕系数与说明，moneyRate为二者乘积（配置保留两位小数）；完整表及来源见[MONEY_BALANCE.md](MONEY_BALANCE.md)。createGame按初始驻军×CONFIG.initialMoneyPerSoldier（0.5）向上取整到50钱初始化city.money，并初始化moneyRate；各城150～550钱，仅新局生效，旧档不补发。moneyProduction复用民心产出、内政官粮食政治倍率与cityProductionFactor，但不复用粮食科技、技能或粮仓限制。tickStep在城市生产阶段累积小数；占城只移交原库存。factionMoney与factionMoneyProduction汇总库存与收入，出兵费用可跨本势力城市统筹支付。

validate对旧v1～v17只补缺失money=0和默认moneyRate；不按time补发，保留合法自定义值。v18缺失字段拒绝导入，所有版本拒绝非法值，关口税率必须为0。出兵已接入军费与配属费，金库基础上限为小/中/大城5000/6000/7000钱、关口3000钱，府库提高25%；满库停止税收，消费后恢复，旧档超额库存保留，商业科技已开放；已有粮草费用不变。

验证运行node tests/test-money.cjs、node tests/test-engine.cjs、node tests/test-world-map.cjs。人工检查：城池面板金库与实际税收，势力合计，全国地图基础税收及富裕系数，暂停停止累计，占城接收旧金库。DOM适配器不替代真实浏览器布局验收。

## 兵种配置开发（v20）

规则见ARMY_COMPOSITION.md。send第7参数、previewExpedition第5参数为null（按比例携带）或{cavalry,archers,shields}非负整数目标人数；旧{kind,ratio}接口保留兼容。报价包含carried、各类目标人数及实际训练费用；composition错误表示兵力超限或普通兵不足。specialistPairs统一可战/伤兵分类，收兵、释放、兵损及疗愈共用；旧质量类别同时保留。新增字段见ARMY_COMPOSITION.md，存档v20严格校验。

attachmentEffects(unit,terrain)派生普通攻防、速度及冲撞倍率；armyTravelTime逐段计算地形，armyRouteTime用于军令时间和AI到达预测。combatHit仅道路野战首次有效普通攻击施加冲撞，effectBattle.chargeUsed保存是否用过，不在attackDamage中修改状态，派生连击不重复加成。旧档已有effectBattle默认补已使用，新遭遇初始化未使用。

UI为自动携带勾选及三个可直接编辑的整数人数输入；增减步长可选10/20/50，默认10，上下按钮及键盘上下键按当前值加减并限制0～400（不吸附到步长倍数），步长仅为会话UI状态；输入时自动切换手动配置，保留其他类别的预览人数（向下取整），报价同步校验，不自动改写正在编辑的输入。test-unit-composition.cjs覆盖费用、人数选择、地形、实测行军、首击冲撞、兵种伤亡疗愈和迁移；test-attachments.cjs保留旧编制兼容测试。testing-fixtures.cjs为无关战斗/路径测试提供军费。真实浏览器布局未验收，人工核查数值输入、自动/手动切换、费用警告、地图部队说明及读档续战。

## 商业研究接入

仓廪仅提高粮仓容量25%，不增加产粮；均田产粮加成11%。农业六项产粮科技按加法累计至49%（井田6%、梯田7%、引水渠7%、水车9%、屯田9%、均田11%）；仓廪不参与产粮加成。工坊保留修复+15%，另加耐久上限15%；石工坊保留减损8%，另加耐久上限20%，两项容量加成相加至35%。扩容不补耐久，和平修复补至新上限；城防减伤与低城防民心判定均用新上限。易主后按新势力科技计算，当前耐久超过新上限时裁至上限，兵粮和金库库存不裁减。内政新增府库，前置仓廪，800粮、120游戏秒，提高金库容量25%。

容量由cityMaxDurability(c,s)、cityGrainCapacity(c,s)、cityMoneyCapacity(c,s)派生，调用必须传入当前state以应用科技和技能。存档maxDurability保留基础值，validateResearch之后校验当前耐久；extraEffects支持单节点复合效果。heroTransferSpeed统一实际调遣速度与剩余时间。新增test-tech-capacity.cjs覆盖容量、存档及客栈；当前沿用v20无新字段。

TECHNOLOGIES新增8项commerce定义及静态moneyCost（当时非商业科技moneyCost默认0；2026-10-20已全部补齐）。researchQuote返回粮草cost和moneyCost；startResearch先完整校验，再扣粮并通过payFactionMoney统筹金钱。moneyProduction最终乘1＋money加成；marchMoneyRate用于军费报价、AI筹兵及威胁估算，trainingMoney仅折扣实际新增配属费用。效果通过technologyBonus派生，不写回基础速率。AI商业研究付款后保留400钱，既有守城压力与粮草储备限制保持。

沿用存档v20、research结构不变；无新持久化字段，旧研究ID、耗时与费用不变，新项目默认未研究。完成边界、读档、支付城易主沿用原规则，不补扣钱、不赠科技。商业UI在原四列三行树显示8节点，列出粮草、金钱、秒数，资金栏显示本城粮草及势力金钱。运行test-commerce.cjs、test-research.cjs、test-money.cjs及引擎/AI回归；界面检查仍须区分DOM逻辑与真实浏览器。

## 独立武将登场接口

`engine.js`导出纯逻辑，不使用DOM或浏览器存储：

- `createScenarioRoster(Scenario184, cityOwners={}, exceptions={}, seed=Date.now()>>>0)`：创建独立名册，cityOwners按城市ID映射势力ID（当前为君主姓名）；未指定城市无主。exceptions按武将ID可指定year、month、cityId及additionalRecruiters。未发现人物用seed初始化独立随机序列，逐人抽取2～4整年并保存最终日期；seed可固定以复现。日期/地点无法解析即拒绝，不静默猜测。
- `tickScenarioRoster(state, dt)`：推进游戏秒并返回本次新登场的武将ID；`rosterDate(state)`查询年月。宿主时间循环在运行时调用此入口，暂停不调用；当前预览没有运行循环。
- `scenarioRecruitQuote(state, factionId, heroId)`及`scenarioRecruitableHeroes(state, factionId, cityId?)`：查询资格和城市名单。
- `recruitScenarioHero(state, factionId, heroId)`：成功返回`{ok:true, reason:null, city}`并自动驻在登场城市；失败无状态变更。没有目标城参数，防止远程招募到另一城。
- `validateScenarioRoster(JSON.parse(raw))`：独立schema v1的严格验证与读档，时间和已招募状态保持；与试玩v20存档严格隔离。不得交给app.js的load或GameEngine.validate；试玩tick/recruit有误用保护。

例：`const roster=E.createScenarioRoster(Scenario184,{ye:'刘焉'}); E.tickScenarioRoster(roster,3500); E.recruitScenarioHero(roster,'刘焉','zhao');`，结果为187年1月赵云在邺加入刘焉。城市易主时更新`roster.cities`的owner，资格查询实时读取。除显式例外外，占领者独享；已招募角色不因易主而重新登场。本模块暂仅管理名册生命周期，后续全国战局接入需再处理驻将与行军，不可直接将其当作完整战局状态。

运行`node tests/test-hero-arrivals.cjs`和`node tests/test-engine.cjs`。本次18项登场专项及112项原引擎检查通过；覆盖跨年边界、2～4年随机等待、旧五年期限保留、城市易主、无主城、招募落城、存档续行与防重复、例外与非法数据、试玩隔离。不涉及实际浏览器验收。

## 技能减伤衰减

技能百分比减伤按同一目标上当前有效技能排序：最高取100%、第二取50%、第三取10%，第四及以后不计。例如30%、20%、10%、5%合计为41%。同一武将同一技能的减伤条目先合并，不同武将的同名技能各算一项；技能失效、离城或角色变化后重新排序。适用于部队与驻军，不改变技能作用范围；仅处理技能来源的受到伤害百分比降低，统帅、城防、兵种、状态减伤及易伤仍按原规则结算，其他技能增益不受影响。不额外增加50%减伤上限，普通攻击最低1点规则不变。

城市的征兵、产粮、税收与民心自然恢复技能加成分别结算：本城内政官提供的技能加成全额计入，不占排序名额；其他武将的有效正向技能加成从高到低按100%、50%、10%计入，第四项起不计。同一武将同一技能的同类条目先合并，不同武将分别计入；固定数值与百分比分开排序，仍先加固定数值、再乘百分比。更换内政官、离城或技能失效后即时重算；政治属性、科技、负向修正、状态效果及招募令速度不参与此排序。publicSupportRecovery仅修正和平且城防不低于50%时的自然恢复；自然下降技能另走publicSupportDecline，不参加正向恢复排名。税收与民心恢复通过production钩子的moneyProduction、publicSupportRecovery接入；该排名规则本身不新增存档字段。

effects.modify在收集与条件筛选后按sourceId/skillId汇总技能负百分比damageTaken，排序取前三。测试入口test-skills.cjs增加排序无关性、同值、同技能多条、状态与易伤分离、离城重新排序检查；该排名规则本身不新增存档字段。

剧本预览可点击弹窗外的遮罩空白关闭，关闭后焦点回到“查看剧本”；内部留白、名册、地图和势力按钮不会因该操作关闭。`test-scenario-184.cjs`覆盖四侧遮罩、内部点击及焦点返回；为DOM逻辑检查，本次未进行真实浏览器验收。

公共出场资料改动执行 `node tests/test-hero-appearances.cjs`、`node tests/test-hero-arrivals.cjs`、`node tests/test-scenario-184.cjs`、`node tests/test-engine.cjs`。浏览器加载 hero-appearances.js → scenario-184.js → scenario-preview.js；公共数据不依赖DOM或存储。



### 科技目录与面板解耦（2026-10-14）

27项通用定义从engine.js原样移动到technologies.js，引擎保留TECHNOLOGIES别名；研究结算/校验仍只接受可运行的通用目录。目录暴露common/factionTrees/units/forFaction/find，黄巾5项专属为深冻结预览定义，不写入战局状态。scenario-184.js势力可选technologyProfile，当前仅张角关联yellowTurbans。加载顺序effects.js→units.js→technologies.js→engine.js，CommonJS由引擎require。

app.js共用renderResearch：openBattleResearch(owner)提供本局势力上下文，openTechnologyPreview(scenario,factionName)提供预览上下文。预览隐藏支付城、阻断研究操作，不把空白预览视为真实研究状态；关闭后清除上下文，再打开荆襄入口恢复玩家势力。scenario-preview.js提供只读“查看势力科技”入口；黄巾实战另从scenario-play.js的科技页操作。长专属效果用流式卡片，详细结算可展开。

检查入口：node tests/test-technology-catalogue.cjs、node tests/test-research.cjs、node tests/test-scenario-184.cjs、node tests/test-skills.cjs、node tests/test-skill-framework.cjs。新增6项目录测试覆盖势力隔离、前置引用、精确效果、只读预览不污染存档、预览/战局切换及按传入势力支付和研究。完整黄巾效果尚未落地，不得用目录测试宣称战斗效果已实现。

共用科技验证：6项目录专项、科技研究、剧本预览、技能框架与浏览器脚本加载检查通过。事件测试的脱战5秒浮点边界已修复，21项事件测试现已通过；全量回归状态统一见第8节。真实浏览器未验收，DOM检查不等同于浏览器布局验收。

兵种目录已独立为units.js（见ARMY_COMPOSITION.md“数据目录与维护”）：engine.unitCatalogue公开只读定义，费用和attachmentEffects读取目录，界面配置名称/费用及黄巾众预览同步读取。现有数值、兵种人数键及v20存档不变，黄巾众继续仅预览。4项test-unit-catalogue.cjs检查目录冻结与别名、各地形新旧公式等价、替换测试目录确实改变报价和效果、旧字段往返兼容。

历史记录（2026-10-20已完成接入）：何进汉室科技树及羽林军均进入黄巾全国主引擎。太仓供军按−15%出兵粮耗（每人1.7粮）；羽林军基础普攻+40%/所受普通伤害−25%，禁军精练后+50%/−30%。当前前置、费用及事件条件见[科技说明](TECHNOLOGY.md)，兵种明细见[兵种说明](ARMY_COMPOSITION.md)。
校验入口：`node tests/test-technology-catalogue.cjs`覆盖汉室六项前置、独立兵种引用、15%粮耗定义、事件规则元数据、预览展示及荆襄隔离；`node tests/test-unit-catalogue.cjs`覆盖独立目录和现有兵种行为。此项不代表研究/事件已接入战斗，也不代表真实浏览器验收。

2026-10-16受伤反应：新增夏侯惇啖睛、曹洪舍马护主、典韦救主、周泰不屈。普通及强化受伤统一commitOfficerInjury；officerInjured提供实际受伤者条件，commanderInjured供持续条件使用。个人injuryPenaltyImmunity不删除伤势，次数复用skillEvents，无新存档字段。夏侯惇在现有试玩中也按目录生效；旧伤读档不补发奖励。专项test-skill-injury-reactions.cjs覆盖新伤、代伤、角色、首次出征、状态来源、驻军、失守及读档边界。

张飞万人敌已按2026-10-16确认追平最终武力接入：combatPairStats以双方追平前快照避免循环，普攻/士气/伤将共用；sortieTroops记录真实出征人数，injuryBonus随最高武力真实伤害来源保留到正常10秒判定，平武力取较高加成。v20两字段均可选，旧档不猜补、有值严格校验；接口与迁移边界见SKILLS_API.md。test-skill-injury-offense.cjs覆盖9项对阵、阈值、实际兵损、来源、免疫、角色、存档及清理。

AI治理测试的game固定rngState=1，避免系统时间随机种子造成同一治理场景“本轮必出兵”断言偶发失败；仅改测试夹具，不调整AI概率或玩家规则。

神弓复用castStrike主动伤将事务与sortieUses出征限次；黄忠本次两个答复已落实到规格。v20可选army.skillCastUses保存按武将/技能键区分的已用次数，成功出征初始化、成功施放增加、release清除；旧在途档缺失不补新机会，读档严格校验。UI区分本局与本次出征次数。专项test-skill-shengong.cjs覆盖13项定义校验、零兵待清理存档、范围、概率、盾、指定主将、无主将、旧伤、免疫、事件复用、存档和DOM。

### 年度成长与统一日历

黄忠老当益壮复用yearGrowth与hero.skillYears；新局和旧档追补206年至当前年，跨年同步；年度记录只存截止年，有效属性派生增量后再算伤势，不改原始四维。calendarDate供引擎、app时钟和独立名册日期共用，名册仍不执行战斗技能。新专项test-skill-annual-growth.cjs共9项，含DOM年月/在野属性和存档；未做真实浏览器验收。

### 吕蒙两技能

士别三日210年当年统率/智力各+8仅一次，210年起主副将出征整军，跨年不补在途状态；白衣渡江仅主将，出征隐匿、消除河流减速、每场野战孤立30秒与10秒暴击率+20个百分点。复用yearGrowth(maxYears:1)、gameYear条件及既有出征/交战效果；原始四维与11将试玩名单不变。test-skill-lumeng.cjs新增10项验证；当前全量结果见第8节，未做真实浏览器验收。

### 主动伤害来源与鹰视

鹰视接入skillDamage、activeSkill来源及defeatGrowth；持续伤害在每次脉冲按当前受害单位的有效减伤计算，旧状态不猜来源。灭亡记录使用defeatedFactions与hero.skillDefeats，先于当轮AI外交结算，本局去重；无相关武将时不预建字段。有效政治进入治理，原始四维不变。新增test-skill-yingshi.cjs共14项。当前全量结果见第8节；未做真实浏览器验收。

历史记录（2026-10-20已完成接入）：董卓科技树与飞熊军已进入黄巾主引擎实战；首版费用见`technologies.js`，实现细则见[TECHNOLOGY.md](TECHNOLOGY.md)。

董卓目录验证入口：node tests/test-technology-catalogue.cjs（10项，含专属隔离、费用/效果/事件字段与预览DOM）；兵种目录测试node tests/test-unit-catalogue.cjs。实际浏览器视觉验收尚未进行。

### 指定武将下野与禁言

反间计以dismissOfficer接入；个人状态复用公共负面拦截，技能强制下野与个人叛变共用带reason的officerDepartureQuote/forceOfficerDeparture事务。蒋琬任内政官时两类离属均被保护，正常解除内政官任命不属于离属。UI支持hero类目标、城名/原始智力、成功率及个人禁言倒计时。test-skill-fanjian.cjs覆盖一次抽签、上下限、原子拒绝、任职清理、军议保留、免疫、冷却、读档和DOM；宽厚容人补充断言在test-skill-confirmed-conditions.cjs。

火计只增加配置，复用roadEnemy单目标选择、castPacket和activeSkill持续来源。test-skill-road-cast.cjs新增8项，覆盖驻城/主副将、全路范围、一次一队、独立时限、洞察/免疫、鹰视持续减伤、刷新、存档及DOM；两条周瑜技能冷却独立。

## 普通攻击格挡

普通攻击格挡：共用底层已支持兵种effects.blockChance，按当前可战兵种占比加权，概率限制在0～100%。每次普通攻击独立抽签，成功则本次伤害为0，在护盾、伤兵与反击结算前生效；野战、攻守城及暴击普攻均适用，破甲不绕过，山地与渡河不禁用格挡。连击追加普攻独立判定；技能直接兵损、中毒/燃烧、转移伤害及城防耐久损耗不参与。被格挡仍消耗本次首击冲撞/伏击与已发动强化普攻的冷却，不产生该次实际兵损。概率为0不消耗随机数，非零沿用存档随机序列。

西凉铁骑已作为马腾专属兵种接入黄巾主引擎，满编blockChance=0.15，混编按比例折算；研究解锁后可配置并持久化人数。底层验证见`test-normal-block.cjs`。

测试夹具导出内部函数改为定位`const api={`，不依赖公开接口的排列；保留工作区同期新增normalBlockChance接口与格挡逻辑。经天纬地已接入castChoice公共多模式施技；守城策覆盖普攻、技能直接及持续兵损，三策共享冷却与报价流程。新增test-skill-choice.cjs覆盖模式权限、冷却、原子拒绝、减伤排序、毒火、延迟偿还、减产、负面拦截、存档及DOM。

马腾专属科技已加入黄巾剧本目录预览（xiliang，五项研究＋一项功业），完整方案见[科技说明](TECHNOLOGY.md)。休兵养锐驻扎耗粮按铁骑可战占比最多降低30%，士气恢复效率最多提高25%；西凉铁骑格挡率保持满编15%。研究费用、时间待定，未接入实战、AI研究或存档。

卧龙复用鹰视的skillDamage通道，增加通用statusBlocked消费事件与sortieGrant来源引用；不增加姓名分支。test-skill-wolong.cjs覆盖角色、直接/持续减伤、双期限、来源刷新、免疫/反计、入城再出征、旧档不补奖励及严格记录校验。

公孙瓒五项专属研究与白马扬威功业的底层逻辑已接入：研究付费、解锁白马义从、8%袭扰、配属折扣、条件增伤、增援加速、军屯及1200秒功业奖励均按势力生效。黄巾战局已启用本专属树，荆襄三势力默认不启用；详见[科技说明](TECHNOLOGY.md)。专项检查为test-youzhou-runtime.cjs，目录与DOM检查为test-technology-catalogue.cjs，非真实浏览器验收。

关羽两技能与咆哮：新增combatModifiers武力贡献倍率、modifier.scale有界事实缩放、combatHit武力差快照；事件changeMorale支持对目标扣点。departureAttributes使用可选army.sortieAttributes记录来源，基础/技能副将贡献由ignoreDeputyAttributes统一关闭。条件追加复用sortieUsed与英雄冷却，resetCooldown先于常规触发。专项见test-skill-wusheng.cjs、test-skill-aoqi.cjs和test-skill-paoxiao.cjs；全量结果以第8节为准。

白马义从预览强度复现：`node simulate-whitehorse.cjs`，10组各1000局，使用VM隔离适配预览兵种和游骑袭扰，不修改实战规则；主将统帅武力75，另有90对照。结果及范围见TECHNOLOGY.md“白马义从对照模拟”；科技目录及DOM检查通过，非真实浏览器验收。

2026-10-17白马未命中由5%调整至8%，半编4%。8项未命中专项、科技目录/预览DOM及115项引擎检查通过，修改JS语法检查通过；10组各1000局8%对战模拟及5组各1000局5%同种子对照已完成，结果见TECHNOLOGY.md。仍为隔离预览模拟，非实战开放或真实浏览器验收。

白马义从新增袭扰：满编时攻击本队的敌军普攻有8%概率未命中，混编按当前白马可战人数占比折算（半编4%）；不影响敌军攻击其他部队。野战及攻守城普攻均适用，不受山地或渡河限制；暴击普攻亦可未命中，连击逐次判定。先判未命中，再判格挡；未命中不消耗护盾、不产生兵损或伤兵，但消耗此次首击冲撞及已准备普攻强化的机会。直接技能伤害、持续伤害及城防损耗不受影响。概率为0不消耗随机数，使用既有战斗随机序列，无新增存档字段。白马底层逻辑已接入，黄巾公孙瓒战局已开放研究与配置；现有普通兵种默认未命中概率为0。

袭扰判定专项检查：`node tests/test-normal-miss.cjs`；格挡回归：`node tests/test-normal-block.cjs`。

张辽袭营已按最终确认完成，驻城选择直接相邻敌城，比例派兵受当前领兵上限及正常粮钱校验；本次出征移速+50%，首次接战扣敌20士气，随后30秒仅普攻增减伤各30%，冷却120秒。公共dispatchArmy复用出兵报价与提交、移动修正、首战入口及skillModifier；v20可选army.skillExpedition保存来源与首战时间，入城/覆灭清除，不向旧档补发。临时技能减伤补齐来源标记，按既有减伤排序与常驻技能合并。专项入口：`node tests/test-skill-xiying.cjs`，13项覆盖费用原子性、动态领兵上限、目标与禁令、地形行军、首次野战/攻城、普攻范围、减伤排序、存档及溢出返程/覆灭清理，含城市面板DOM检查。

袭营完成验证：23个相关测试脚本全部通过（专项追加清理边界后13项）；引擎115项、公共技能接口12项、事件21项，184条完整与7条部分技能绑定核对及372个野战/守城和存档情境均通过。7个改动JS/CJS文件语法检查通过，300条规格原文及源表记录未改。界面仅完成自动DOM检查，未做真实浏览器验收。

2026-10-17长驱直入已接入：复用battleEnter、reinforce与battleEnemies目标快照；主副将加入已有本势力野战，或抵达受攻己城（已确认含城下接战）时，给当时参战敌队夹击20秒，跨路围城也覆盖。在途、同一步内更晚抵达及之后加入者不补发，同次城下接战后入城不重发。v20事件行arrivalSite保存抵达消费记录，缺少历史记录的旧档在端点不追发；实际入城/覆灭释放。专项入口node tests/test-skill-changqu.cjs。张郃巧变已确认仅普通攻击，现已与料敌先机一并接入。

张郃两技能：巧变复用普攻、地形/渡河免罚查询，terrainDamage只修正普攻地形分项；料敌先机复用出征来源与消费回调，主将迎击消费后看破10秒，其他来源及入城清理不发奖励。无新存档字段。专项入口：node tests/test-skill-qiaobian.cjs（5项）、node tests/test-skill-liaodi.cjs（7项）。

典韦血战已按确认接入：主将或副将仅交战中、可战兵严格低于本次出征人数30%时，获得仅普攻减伤25%、固定50点护盾，并一次清除本队负面状态；每出征一次，连续脱战5秒结束增益。行军低兵力不消费，接战时仍低于门槛才触发；治疗后不撤销，重新跌破不再触发。护盾沿用同名取较大剩余值并刷新，不叠加；入城或覆灭清理，旧档不追发。共用条件事件、战斗效果包、护盾、净化和技能减伤排序；v20可选事件行battleBuff及护盾battleGrant保存战斗归属，不新增顶层字段。专项入口：node tests/test-skill-xuezhan.cjs（9项）。

本轮最终验证：长驱直入、巧变、料敌先机共24项专项通过；最终22个相关测试脚本全部通过，包括引擎115项、公共技能接口12项、事件21项、既有武将17项、兵种/地形/AI/战场DOM回归。186条完整与7条部分绑定核对、378个目录野战/守城及存档往返情境通过；9个改动JS/CJS文件语法检查通过，300条规划原文保持不变。未做真实浏览器验收。

郭嘉鬼才已按确认完成：本势力武将的主动、自动触发和军议技能冷却减少20%，包括技能内部明确的冷却；发动时锁定，郭嘉离城、转属和读档不重算既有截止时刻。触发周期、状态内部计时和持续时间不变。本人仅主将成功出征获得洞察，未消费保留至入城或覆灭，旧档不补发。公开skillCooldownDuration共用于castSkill、事件消费、强化普攻和技能目标冷却；军议技能通过相同施放入口使用。沿用已有readyAt与出征状态，无新存档字段。专项入口：node tests/test-skill-guicai.cjs（10项）。

血战阶段验证：19个相关脚本通过（专项9项、引擎115项、接口12项、事件21项）；188条完整及7条部分绑定、380个目录与存档情境通过。原300条技能来源快照保持不变。

王佐之才已按确认接通出征军议：内政官仅本城募兵、产粮速度各+25%；驻城时只在本城成功出兵时选择授予洞悉，不允许在途补授。军议无需任命内政官，施法者须留城，每人默认一队、无冷却；已授予效果和名额保留至目标入城或覆灭，不因施法者离城或原城失守撤销。 listDepartureCouncils/quoteDepartureCouncils提供纯查询，send在扣费前整包预检，成功后统一授予；玩家勾选与AI共用。可选v20字段复用，严格校验军议目标及反向引用。专项test-skill-wangzuo.cjs共14项通过，含AI和DOM操作；实际浏览器验收另记。

鬼才阶段20个相关脚本全部通过，186条完整与7条部分绑定、382个目录与存档情境通过。

王佐之才阶段24个相关脚本全部通过（专项14项、引擎115项、AI治理10项、军队战略20项、战场DOM11项）；乱武复用主动效果包新增同战场选择器、最多两队手动选择和单敌状态分支，专项test-skill-luanwu.cjs共11项通过。UI新增可选第二目标，失败不消费，沿用v20。火烧连营的施法距离和未交战范围已确认并接入。

火烧连营复用castPacket的selectedBattleEnemies，以目标定位当前交战敌军快照；无秒数燃烧采用unitEnd，复用入城/覆灭清理与主动持续兵损来源。test-skill-luxun-fire.cjs共9项专项通过。持军待变已确认激昂提前消失立即恢复原效果，现已接入。

持军待变复用castResponse/castStance成功施法响应，按来源激昂派生防守态，不为每个武将写独立分支。v20可选status.castGrant={skillId,ruleId,at}验证定义、来源、时间与期限；旧档没有则不追补。test-skill-chijun.cjs共12项通过。甘宁锦帆贼已确认普攻增伤及全水路行军加速，现已接入。

本轮真实浏览器验收：临时技能绑定样例中完成军议勾选出兵、洞悉及1/1占位检查；完成乱武两个目标选择、两队混乱和50秒冷却检查，截图核对布局，控制台无错误。临时样例、预览服务及浏览器标签已清理。仅验证上述操作，不代表全部技能的真实浏览器验收；正式试玩名单未改。

甘宁、太史慈、孙坚六条技能已接入：复用水路修正、出征状态、首次接战、自动冷却、目标账本及战斗效果包；新增combatThreshold配置累计交战达标后每场授予一次，复用clock/consumed，连续脱战5秒重置。神亭酣战连击被驱散本场不补；江东猛虎只提高实际主将受伤判定，副将代伤不变。专项test-skill-ganning.cjs 6项、test-skill-taishici.cjs 8项、test-skill-sunjian.cjs 8项通过。存档仍v20，无新顶层字段；这些专项是自动逻辑检查。董卓整备规则已确认并实现；孙尚香弓腰姬、黄盖历战养士及凌统奋身护主已完成；后续高顺整甲厉兵、张昭纲纪江东及朱然固守江陵已接入。

### 公孙瓒科技底层接口（2026-10-17）

`createGame({factionTechnologyProfiles:{shu:'youzhou'}})`为测试与未来剧本的显式启用接口；默认createGame不设置该映射，不能把此测试配置称为黄巾可玩战局。`factionTechnologies(state,owner)`返回该方允许的科技，AI研究使用同一目录与既有安全预算。其他专属树仍未接入。

沿用v20：可选`factionTechnologyProfiles`仅允许有效势力键及youzhou配置；完成列表和研究队列按该方目录严格校验。城市/部队的`whiteHorse`、`woundedWhiteHorse`保存人数，旧档缺失补0，合计不得超过可战兵/伤兵。显式出兵配置可传whiteHorse；新增转换须研究解锁，已持有在途白马可继续作战。伤亡、在途疗养和容量返程保留兵种流转，实际入城后统一解编退款。

`army.whiteHorseEncounter`记录逐敌队交战初始人数与实际伤害贡献，脱战清除；功业使用`research[owner].youzhouGloryAt`保存一次触发时刻，与gs_frontier完成记录对应。到期停止奖励但保留完成记录，读档不刷新；功业不占研究队列，无额外研究前置。验证：`node tests/test-youzhou-runtime.cjs`，同时运行引擎、兵种、科技目录、研究、驻扎耗粮及军队策略回归。

董卓两条技能：captureLoss在据点易主前读取旧势力技能，beginCaptureRecovery在占领成功后统一应用，免整备优先。v20新增可选city.recoveryFactor（0～1之间且不含0），新局无需字段，旧档缺失默认0.4，不修改既有recoveryUntil；新占领清掉旧倍率后重新结算。cityRecoveryFactor供生产及UI读取，到期返回1。远程持续状态只允许实际绑定且条件成立的sustain规则授权，城市0驻军时仍可持续强征。专项test-skill-dongzhuo.cjs 8项通过。

黄巾初始外交：scenario-184.js的diplomacy.initial配置56个方向，复用createScenarioRoster初始化接口；预览显示双方数值，悬停显示立场依据。具体矩阵与史料边界见GAME_MECHANICS.md。运行node tests/test-scenario-affinities.cjs、node tests/test-faction-diplomacy.cjs及node tests/test-scenario-184.cjs；已有存档不重置，未新增外交机制。


丁原·并州新增五项研究与一项功业预览：严明军纪、并州锐士、步骑协同、军械统筹、屯戍轮休、并州坚阵。以独立步兵搭配普通骑兵、减缓自然士气流失为特色；详细数值及边界见[科技说明](TECHNOLOGY.md)。研究费用和时间待定，尚未接入战斗及存档，不改变荆襄试玩。

丁原在scenario-184.js关联technologyProfile=bingzhou，technologies.js新增dy_前缀的6项只读定义；units.js新增bingzhouVeterans预览定义，无持久化字段、不进入configurable/persisted。共享科技面板自动展示兵种费用与效果。回归入口：test-technology-catalogue.cjs、test-unit-catalogue.cjs；检查目录前置引用、正式研究拒绝、存档拒绝及预览不改存档。

远程生产治理：选曹复用assignGovernance动作、相邻目标预检及economicPolitics查询。v20可选hero.skillGovernance={skillId,ruleId,origin,target}，createGame及旧档缺失不补，validate严格检查来源实际驻城、技能绑定、目标归属/空职/相邻性。出征、调遣、败退共用dismissGovernor清理来源；玩家及AI任命、失城清理目标。只替代生产政治，不转移职位或其他技能；test-skill-xuancao.cjs 8项通过。

普攻命中直接兵损：hitDamage默认单动作每次命中，无冷却；也可与单个目标grantStatus组成同冷却的有界动作包。normalHitPackets在settleHits统一扣兵前快照targetTroopsBefore和有效属性，先消费一次冷却，直接伤害走公共损失通道，状态在结算后施加。不递归触发普攻/反击。庞德保持伤害每次命中、卸甲独立冷却，马岱两项共用冷却。preparedStrike可带lossStatus/lossDuration，只有实际兵损时附加状态，不带injuryBonus时不额外抽伤将。专项见test-skill-jieji.cjs、test-skill-zhemao.cjs，原test-skill-xiaojiang.cjs、test-skill-strike.cjs回归。

真实浏览器已检查董卓特殊整备面板，显示“产出20% · 40秒后恢复”，无控制台错误；其余专项逻辑及DOM检查不等同于全部技能的真实浏览器验收。

抬棺赴战复用battlePackage，扩展可选grants限时正面状态及injuryRisk双方主将风险；无新增存档字段，旧battleBuff记录仍兼容。battleInjuryRisk仅对实际主将查询自身及当前对手效果，在正常交战伤将帧和强化攻击伤将快照记录风险；不把风险写进跨目标累计伤害，因此换目标即失效。专项test-skill-taiguan.cjs 9项通过。

选曹真实浏览器验收完成：在临时绑定样例中实际发动，永安显示有效治理政治70；任命赵云后显示政治59且支援解除，卸任后政治0、不自动恢复。无控制台错误或警告；临时页面及服务已清理。此验收不扩充试玩或改写正式绑定。

禁言遵循效果表：只阻止定义中cooldown>0的技能，公共自动触发事件与主动技能采用相同判断；无冷却技能（包括抬棺赴战）照常触发。技能已消耗的出征次数、已有冷却截止时间及状态期限不会因禁言重置。

军议后续任务与固定派兵：councilStatuses可选morale及followUp（firstNormalLoss/firstBattle）；army.councilTasks记录heroId、skillId、ruleId、triggeredAt，缺失不追补，有字段严格校验任务与名额，release清理。命中任务要求本次普攻实际兵损，接战任务在无武将普通事件订阅的军队也处理；任务不因军议师离城取消，生成状态走既有孤立/免疫/驱散规则。dispatchArmy支持ratio或fixedTroops二选一，固定数不足拒绝，firstBattle可授予出征期限正面状态。郭淮复用captureSupportLoss查询与固定占领扣点，参战来源快照后取最低基础损失。专项潜谋9项、文赋6项、绥戎4项、阴养死士6项通过。

黄巾开局除张角外，何进、刘焉、孙坚、董卓、丁原、马腾、公孙瓒七家两两结盟，共21组；初始盟期3600游戏秒（36个月），不改变原始好感。此为讨黄巾的剧本协作设定，不声称历史上存在这份七方盟约。独立名册保存alliances和allianceExpiresAt，推进至到期时解除；旧档缺失时不补发，已有截止时刻不重置。名册仍只用于预览与初始化；黄巾实战由主引擎执行到期、AI背盟与借道撤离。普通新交涉盟期为150秒；剧本预设的3600秒和21组联盟不受主动提议数量上限限制。

剧本初始联盟配置接口：initialAlliances=[{from,to,duration}]，势力使用ID，每组仅一次，duration须为正有限游戏秒。仅新建名册应用；可选持久化盟约字段必须成对存在并严格校验。运行node tests/test-scenario-alliances.cjs、node tests/test-scenario-affinities.cjs及node tests/test-scenario-184.cjs。

势力军令与占城成长：armyOrder为驻城主动效果，targets复用armyRoute验证本势力可达的敌方据点；hero.skillArmyOrder={skillId,ruleId,owner,target,expiresAt}保留原势力及绝对到期时间，军令不依赖发令者继续驻城。movement按armyDestination动态筛选，damage只统计同势力真实攻城队的当前人数门槛，技能直伤不加成，孤立沿用外部援助屏蔽。factionCaptureGrowth在普通城市占领事件记录skillFactionCaptures[owner][skillId]=[cityId]，按上限及城市去重；factionGrowthBonuses共用于生产、外交查询，仅当前有效君主提供，生产仍走城市技能排序。两个字段均为v20可选字段，新局和旧档缺失不补历史；有字段严格校验技能、势力、城市、唯一性、层数和截止时间。专项test-skill-simazhao.cjs 9项通过；未扩充默认试玩名单。

实际驻军增援事件：reinforcementReceived由receiveArmy在接收可战兵并合并士气之后、随军武将移交之前派发，仅己方增援、accepted>0、非占城时触发；和平与交战均可。本城besieged事实由技能条件决定用途：王平仍仅交战中触发并受60秒冷却限制，刘琦无交战限制及冷却。复用eventCandidates/eventMemory/commitSkillEvent、changeMorale与武将skillCooldowns，沿用来源、威慑、士气上限及v20校验；无新持久化字段。专项test-skill-wangping.cjs与test-skill-jieying.cjs。

武安国重锤：扩展公共normalAttack.everyAttacks以支持resetOnTargetChange与resetAfter=5及无冷却，复用attackCount/attackTarget、存档验证和release清理，不改变弓腰姬保留计数或白马扬威命中计数。shieldReductionIgnore仅在普通攻击兵种倍率中还原被忽略的盾兵减伤；盾兵数值读取现有单位目录，不写死30%。破军已忽略兵种减伤时不重复放大。旧档缺记录补零，读档保留合法计数，无新独立字段。 test-skill-wuanguo.cjs 8项覆盖主副将、每5次循环、换目标/脱战、未命中/格挡/护盾/连击、免疫、盾兵穿透边界、真实战斗和存档。

文丑追骑劲射：直接复用afterDamage命中事件、hitDamage与grantStatus成组效果及个人skillCooldowns，无新增引擎分支或持久化字段。追加伤害使用本人受伤修正后有效武力，复用护盾、延迟兵损和伤兵结算，不生成第二次普攻或递归反击。负面免疫只挡缴械，仍结算伤害并消费冷却；禁言阻止整包。鬼才缩短冷却至16秒，读档保留已保存截止时刻。 test-skill-zhuiqijinshe.cjs 9项覆盖主将/副将、野战/攻城、命中与护盾、伤势、免疫/禁言、共享兵损、同时致败、冷却和重复读档。

麴义伏楯待骑：复用battleEnter.once=sortie及命名护盾；驱散、脱战和读档不补发，盾值与原截止时刻保留，入城或覆灭清理。新增公共chargeDamageTaken修正，仅在真实骑兵冲撞额外分项中与普通技能减伤合并，按100%/50%/10%排序后结算，不能直接把整次攻击减半；其他兵种、属性、状态与士气倍率照常，破军沿用忽略技能减伤规则。无骑兵或地形禁止冲撞时不产生该分项，无新增存档字段。 test-skill-fushendaiqi.cjs 8项覆盖20%阈值、主副将/驻城、首野战机会、期限与驱散、动态冲撞分项、地形限制、减伤排序、破军、真实战斗及存档。

刘禅委政贤辅：公共economicPolitics增加governorPoliticsShare参数及最高原始政治/目标低于最高者事实；先查有效任命、以原属性比较和取值，再给本城有效治理政治添加贡献，不反过来参与最高值查询。君主、归属和任命变化即时重算，不写回武将属性，无新增存档字段，读档不累计。 test-skill-weizhengxianfu.cjs 6项覆盖95门槛、全部并列最高排除、三产政治、有效成长与原值区分、110封顶、非任官/盟友/关口、职位变化及重复读档。

曹叡明断督军：扩展公共armyOrder的ownBesieged目标与即时命名状态授予，复用hero.skillArmyOrder和主动冷却；castEffects复用来源职位事实判断当前君主。目标不再交战或施法者离城不续期、不撤销已发军令；目标非原己方时不提供增援加速，固志随守军正常失城清理。已授予记录保留原期限，读档不重置；鬼才只减冷却到80秒。无新增存档字段。 test-skill-mingdandujun.cjs 6项覆盖君主身份、被攻城与关口目标、预检原子性、新旧增援共同截止、最终目的地/阵营、固志独立时长、随军施法、禁言、鬼才及存档。

李儒鸩谋：直接复用condition战斗事件（显式限定野战/攻城，兼容攻城事件先于fighting标记更新）、grantStatus效果包与个人skillCooldowns，不新增专属引擎分支或存档字段。两个状态依次沿用免疫、洞察、反计及同名刷新规则；目标免疫仍消耗一次冷却，来源禁言阻止整包且不消耗。鬼才将冷却降至14.4秒，不改变8秒和30秒期限；读档保留原状态期限和冷却，不重复施加。 test-skill-zhenmou.cjs 8项覆盖主副将、野战/攻城、首次自动发动、18秒边界、换目标/脱战、免疫/禁言/洞察、鬼才、真实中毒封疗、驻城排除及重复读档。

黄权审势持重、张纮谏止轻进：复用出征军议预检、提交和名额，councilStatuses.bonuses配置移动或普攻减伤；可选army.councilModifiers仅记录heroId/skillId/ruleId，由目录实时派生条件与数值。来源离城或原城失守不撤销，受授部队入城或覆灭统一清理；隔绝期间整个外部修正包暂停，结束后恢复。减伤以原军议师和技能归组参与100%/50%/10%排序。沿用v20，新局和旧档缺失字段均不补发；有记录严格校验技能绑定、规则、唯一来源及名额关联。 `bonuses`仅允许movement/movementSpeed或damage/damageTaken百分比、可选类型化条件，grants在有bonuses时允许为空。专项见test-skill-council-modifiers.cjs。

韩忠困兽：复用recordSortieTroops、sortieTroopRatio、damage与morale修正，不新增专属引擎分支。成功出征记录可战兵基数，伤兵不改变基数，入城清理；旧档缺少出征基数时不猜补、不追授，下一次出征正常记录。 专项见test-skill-kunshou.cjs。

巧械助军、献图：复用councilModifiers与councilTasks；firstField/firstSiege各在对应战场首次实际接战时消费，记录绝对triggeredAt，换目标、脱战、驱散和读档不重触发。来源离城或失城保留，受授队入城或覆灭统一清理与释放名额。隔绝按既有军议规则暂停外部修正、阻止首次授予且不补发；旧档不追授缺失记录。 councilStatuses.bonuses新增siege/siegeContribution；followUp.on新增firstField与firstSiege；damage/wallReductionIgnore以add提供0～1的城防忽略比例，实际普攻城防系数为1−城防减伤×(1−智力穿透)×(1−忽略比例)，不改变其他减伤及城防耐久。test-skill-siege-council.cjs 9项覆盖逐队耐久贡献、首次野战/攻城分流、护盾及20秒期限、城防与智力穿透乘算、隔绝、离城、重复读档、真实战斗、入城覆灭返程清理及伪造记录校验。

王允奉汉：复用cityThreshold事件与skillEvents.rules[].consumed保存阈值锁存，个人skillCooldowns保存90秒冷却；和平脱战不重置锁存。冷却中或禁言时发生的跨阈值不延迟补发。grantModifiers与siegeSupportDecline保存15秒交战民心减损，鬼才仅缩短冷却至72秒；已触发的限时效果留在原城至到期，失城清除。沿用v20，无新必需字段；旧档缺少阈值历史时按加载时当前条件锁存，不追发士气，已有记录与截止时刻不重置。 test-skill-fenghan.cjs 9项覆盖严格30%边界、到城和换城、个人冷却与重新跌破、15秒民心范围、士气上限、禁言/鬼才、真实攻城、重复读档及非法记录。

成宜突阵：battleEnter.trigger.rearmAfter提供独立脱战门槛，沿用v20可选skillEvents规则记录中的entryUsed/entryIdle，不改变其他技能5秒会话重置。grantModifiers.condition使用当前事实暂停/恢复同一个限时修正，不重发或延长状态；移除增益后不因比例恢复补发。入城/覆灭清理，重新出征重置。旧档缺少独立计时字段时保守视为本次已进入，需连续脱战满门槛后恢复资格；重复读档保留原始截止时刻与已累计脱战时间。 test-skill-tuzhen.cjs 10项覆盖主副将、50%整边界、比例动态暂停恢复、原8秒截止、独立10秒脱战与5秒会话并存、野战/攻城转换、驱散、真实战斗、再次出征和旧档/非法记录。

袁熙幽州边务：出兵报价合并源城与拟出征部队的公共dispatchCost规则，携带unitType并按来源武将、技能、规则去重；与其他同类技能折扣加法叠加，科技折扣及向上取整沿用现有流程。本人出征按卸任前快照收费一次，离任后后续报价立即失效。无新存档字段，读档不累计折扣或补发资源。 test-skill-youzhoubianwu.cjs 8项覆盖主将/无将报价、既有骑兵、兵种与城市范围、征兵实际速率、马腾折扣去重叠加、本人出征扣费及卸任、失败原子性与重复读档。

淳于琼督守粮屯：复用resident、capacity/production与battleEnter会话；storesBurning与攻击方burnStores共用advanceStoreBurn扣粮，原焚仓仍为正面状态。未受攻暂停累计、12秒截止照常推进；离城立即失去粮仓/产粮加成，既有失火按原期限结束。负面免疫、洞察拦截和驱散共用状态接口，驱散后本场不补发；新旧v20存档保留pulseProgress和会话，旧档正在受攻不补触发。 test-skill-grainfire.cjs 8项覆盖产粮/容量、关口、完整四次扣粮、多队与攻击方焚仓、脱战重置、驱散免疫、离城、存档与非法状态。

公孙范引兵：直接组合battleEnter、friendlyEarlier和changeMorale的self/lowestFriend；同时首次到场不算加入已有战斗，副将与攻城不生效。目标选择先快照，沿用孤立、威慑限制；无独立处理器或新字段，复用skillEvents会话和旧档不重发规则。 test-skill-yinbing.cjs 4项覆盖最低士气其他队、主将与野战范围、同时接战、5秒脱战、存档、100上限及威慑。

曹休虎豹疾击：复用movement/chargeBonus条件修正与battleEnter出征一次标记。入战事件统一提供terrainId和waterType，无渡河用none，与移动和普通攻击查询一致；丘陵读取真实地图ID hills。骑兵占比变化即时影响移速/冲撞，已授予激昂保持原12秒截止，驱散、换目标、脱战或读档不重发；入城/覆灭清理，重新出征重新记录，旧档正在交战不补发。 test-skill-hubao.cjs 7项覆盖全部道路与骑兵50%边界、主副将、实际冲撞额外贡献、先不合格后合格野战、首场比例不足、激昂期限与驱散、真实接战、读档及重新出征。

陈泰解围振军：复用reinforce抵达事件、arrivalSite标记、changeMorale与grantStatus，target为本次抵达的己方据点，self为援军。沿用城下接战抵达口径，在入城合并前执行；部分/零容量不改变已实际抵达的授予，超容量兵力照常返程。仅路过、盟城、在途、到达已脱战和容量返程不触发。冷却中抵达仍记为已处理，原地等到冷却结束不补发；旧档抵达记录缺失按已到达处理，重复读档不重发。 test-skill-jiewei.cjs 8项覆盖实际入城75士气、部分/满容量、主将与抵达范围、城下拦截、跨出征冷却、阻塞到达不排队、威慑、存档及动作定义校验。

关兴雪恨：公共skillFacts新增opponentOwner字符串事实，复用条件数值修正及普攻结算；不写回属性、不新增持久化字段。换目标或对方易主实时重算，关兴既有奋烈绑定保留。 test-skill-xuehen.cjs 5项覆盖主副将/驻城、当前归属、逐次对手、实际野战/攻城双向伤害、技能兵损排除和v20读档。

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

华雄关前逞威：扩展公共combatTarget的firstContact模式，复用每场targets和skillCooldowns；首次接敌先记目标再检查有效武力与冷却，命中免疫仍正常消耗合法发动。旧档缺记录且已交战时只登记当前目标、不补发增益；已有记录读档不重置，无独立新存档字段。 test-skill-huaxiong.cjs 8项覆盖武力差含10、有效属性、普攻范围、首次接敌/换目标/冷却、脱战重置、免疫、主副将、实际战斗和旧档。

袁谭争胜：复用targetTroopRatio动态条件、unitDefeated击溃归因与激昂同名刷新；存档保留已有状态到期时间，不补发击溃奖励，无新持久化字段。 test-skill-zhengsheng.cjs 5项覆盖兵力等值与动态比较、普攻/野战范围、主副将、击溃归因、刷新、实际战斗和重复读档。

刘琮委政：复用eligibility/forbidOffice与canGovern统一资格校验，任命、初始化、旧档和AI共用；读档卸任同时清理依赖本城内政官的远程治理，无新持久化字段。 test-skill-weizheng.cjs 7项覆盖新旧任命、税收、AI、远程治理清理、定义校验及UI DOM禁选。

糜竺倾资相助：公共grantCityResources适配器报价不修改状态，成功施放才加资源与提交skillRuntime次数；固定资源不受基础产出0.9或其他生产倍率影响，无新存档字段。 test-skill-qingzi.cjs 7项覆盖独立容量、小数/满仓、原子预检、位置限制、转属与读档次数。

陈宫设策：扩展公共councilStatuses.contribution={attribute,ratio}，出兵预检计算快照，成功出兵保存可选army.councilAttributes=[{heroId,skillId,ruleId,value}]；严格验证定义、来源、占位及有限非负数值。新旧局无字段无需补值，读档不重算、不为旧部队补授。入城/覆灭及容量返程统一release清理。 test-skill-shece.cjs 8项覆盖90→18、补强顺序与无将队、反计/隔绝、来源离城、原子性与名额、重复读档及清理/非法字段。

郭图急攻邀功：直接复用councilStatuses.followUp.on=firstBattle、councilTasks及现有狂暴状态；行军时不提前生效、重复接战和读档不续时，无新存档字段。 test-skill-jigong.cjs 6项覆盖延期首战、野战/攻城真实入口、无冷却占位、离城/入城与重复读档。

本批司马昭与王平验证：司马昭专项9项、王平专项6项，公共技能接口、事件、生命周期、城池容量、伤兵、引擎115项、AI与军队策略、地图及DOM检查通过；完整目录210条的424个野战/守城情境通过，王平另补两个情境。徐晃长驱直入专项12项通过，其禁言断言已按既定零冷却技能规则修正。此次为自动逻辑与DOM检查，未做这三条技能的真实浏览器验收。300条原始描述保持不变，v20兼容保留。

普攻次数事件normalAttack：trigger={everyAttacks:N,cooldown:true}，仅随军主将/副将；combatHit记录本轮是否实际出手，settleHits在兵损前按原始普攻包派发，连击内部额外攻击不重复派发。共用eventEligible、commitSkillEvent及skillCooldowns，冷却中不累计；attackCount属于本次出征的skillEvents规则记录，不随换目标、比例不足、脱战重置，入城/覆灭统一清理。新局从0开始、旧记录缺失补0，有字段严格校验整数、阈值及冷却一致性。黄盖历战养士直接复用sustain与battleEnter，无专属处理器。专项test-skill-gongyaoji.cjs 7项与test-skill-lizhanyangshi.cjs 3项通过。

兵力阈值解除状态：事件grantStatus可选removeBelowTroops，限定自身军队、有限正阈值，不能与来源绑定或事件窗口混用。生成状态保存troopGuard={skillId,ruleId,at}并按定义验证来源、类型和期限；applyCasualties实际扣兵后及施加后立即cleanupTroopGuards，严格低于阈值时只删除带该标记的状态。状态可用性另做实时阈值检查，治疗不会补回已移除状态；同名状态被其他技能刷新后按新来源执行。字段为v20可选状态元数据，旧档缺失不补发，非法来源或未来施加时刻拒绝。凌统专项test-skill-lingtong.cjs 6项通过。

当前目录300条完整、0条部分、0条未启用，204名武将300个逻辑技能。原7条部分技能已补全：汉室正统驻城征兵与自然民心下限、救主抵达护盾、龙胆出征兵力阈值背水、挟天子主动进攻压缩余时、唯才君主招募概率/110%副将补强/出征士气、重门之策显式山地城市分支、宽厚容人统一叛变与强制下野保护。WorldMap新增据点terrainTags，只用于显式据点地形，不从相邻道路推断；山地城市为晋阳、天水、上庸、襄阳、武陵、零陵、建安。沿用v20，无新增迁移字段；support.shieldGranted为可选任务字段，旧档缺失合法，重复读档不重发护盾。

C组技能批量接入（2026-10-18，剩余19→16）：
- 袁绍·三公：现任君主使本势力结盟成功率+10个百分点、非硬拒绝招募成功率+20个百分点，两者均封顶95%。复用既有diplomacy/recruit钩子与allianceChance/recruitmentChance。
- 曹芳·密诏求援：君主指定一座正在受敌军攻城的己方据点，最终目的地为该据点的己方增援移速+25%持续15秒，冷却90秒；复用既有armyOrder军令接口。
- 诸葛瑾·安辑：主将或副将随军实际攻占据点入城时，清除该城本次占领整备并使该城民心恢复10点（上限100）；新增captureSupport取值处理，复用changePublicSupport钳制与既有skipRecovery。
以上均不新增存档字段、不改迁移、不扩充11将试玩名单；机器状态见skill-specifications.json（yuanshao.1/caofang.1/zhugejin.1 enabled，284完整/16未启用）。专项test-skill-sangong.cjs（5）、test-skill-caofang.cjs（6）、test-skill-anji.cjs（4）；同步test-skills.cjs与test-skill-events.cjs的目录计数断言至284。

C组再接两条（2026-10-18，剩余16→14）：
- 夏侯惇·刚烈：主将交战中实际受到普通攻击兵损后，向来源返还其20%作为真实伤害，不受减免/增伤（护盾仍可吸收）。新增`lossTaken`事件与`reflectLoss`真实伤害旁路（troopLossHit的true通道），反伤不再递归。
- 袁尚·回马箭：主将野战时每累计受到5次造成实际兵损的普通攻击，对最后一次攻击者造成有效武力30%直接伤害并缴械2秒；冷却20秒，冷却期间不累计，连续脱战5秒后清空计数。复用`lossTaken`事件计数与既有`hitDamage`口径。
机器状态286完整/14未启用；专项test-skill-ganglie.cjs（4）、test-skill-huimajian.cjs（3）；目录计数断言至286。

C组其余九条已接入（2026-10-18，剩余14→7）：
- 许攸·乌巢奇谋（军议首次攻城：本队焚仓12s＋守军断粮/疲敝20s；扩展councilStatuses.followUp.targetStatuses）。
- 李傕·纵兵犯阙（攻城耐久+20%、每15s守军恐慌、占城民心多−5；combatTime目标白名单＋captureSupport负值）。
- 于禁·毅重（整军/固志/交战士气扣除减半＋脱战5秒后每秒+2士气；新增peace事件钩子）。
- 关平·奋身（副将代主将受伤＋普攻减伤15%15s；新增injuryIntercept钩子与deputyIntercept）。
- 王允·密谋诛逆（相邻道路敌队承伤+15%8s＋不同己队命中每次−4士气≤3；castPacket负向修正＋markMorale命中计数）。
- 张纮·经略江东（内政税+20%/粮+15%＋扬州区域征兵+10%；新增regionAura与区域光环并入recruitmentRate）。
- 廖化·归军（改向军令＋移速+50%＋到达伤兵30%恢复；新增redirectArmy与army.redirectMark，含validate严格校验）。
- 曹芳·密诏求援（前次）、诸葛瑾·安辑（前次）见上。
专项：test-skill-wuchaozhimou/caofang/anji/ganglie/huimajian/lijue/yizhong/fenshen/mimouzhuni/jinglue/guijun/sangong。机器状态293完整/7未启用（招募5＋黄巾众2）。

首战护盾复用battleEnter的trigger.once=sortie及grantSortieStatus，野战与攻城共用首次标记。grantStatus允许until:unitEnd替代duration，仅限resident、自身城市、tether:true；复用skillGrant来源校验和实时失效，正面状态不得携入军队。朱然护盾驻守时保留至耗尽或失守，离城撤销；每20交战秒刷新且不叠量，连续脱战5秒重置周期。张昭远端治理由总摄众务共享数值乘0.5，按来源任职、直接道路相邻、己方普通城及职位空缺即时推导，无独立存档字段。专项：node tests/test-skill-resident-shields.cjs。

顾雍协理复用远程治理的copyProduction模式及原可选skillGovernance字段，目标内政官离任和城市失守统一永久解除。生产循环先更新城市状态，再对不含复制项的最终速率取临时快照，最后按既有粮仓、金库及粮食征兵上限增加库存。新局不生成支援记录，v20旧档不补发，有记录严格核验。专项node tests/test-skill-xieli.cjs；同时运行原选曹、生产资源、内政、AI治理、军队策略与引擎回归。

afterDamage可配置trigger={on:hit,everyHits:N,cooldown:true,resetOnTargetChange:true,resetAfter:5}。公共命中事件仅在条件满足、冷却就绪且本次普通攻击命中时累计，整份连击合并结算仍一次。attackCount与attackTarget:[id,owner]|null保存在原skillEvents规则行；交战对象变化时（即使未命中或武力不足）立即清零，连续脱战5秒也清零，冷却期间不累计。目标引用允许已离场的历史ID，非法格式及计数、冷却内非零计数拒绝。原normalAttack/everyAttacks规则仍保留孙尚香的出征计数，不受新重置策略影响。专项node tests/test-skill-baimayangwei.cjs及test-skill-gongyaoji.cjs。

新增trainingMoneyCost与unitType条件，用于出兵报价中各现代兵种的新增转换单价；沿用dispatchCost来源/君主查询，再叠科技训练费用折扣，合计向上取整。军费单算，已有兵种不重购。battleReduction可配置requiresPartner:true及limit:all，要求同场另一支可战兵达minimum且有真实主将的己方部队，随后覆盖全场己队；原陆抗按兵数排序最多两支的行为不变，同名去重及技能减伤排序共用。无新持久化字段。专项node tests/test-skill-guanxi.cjs。

incomingAttackCount是公共战斗事实：在同战场、存活且敌对的部队中，统计fieldTarget指向本队的数量；缴械、眩晕或本轮未命中不影响锁定计数。它与本队夹攻目标的coattackCount分开，不持久化。田豫奇兵复用condition/cooldown、grantStatus及grantModifiers；专项node tests/test-skill-qibing.cjs。

limitSortieStatus是battleEnter且once:sortie的有界动作：{kind:status,handler:limitSortieStatus,target:self,grant:出征规则ID,duration:秒数}。同技能同角色的引用规则必须仅授予一个grantSortieStatus。出征时复用sortieGrant标记来源；首战仅缩短仍存在且匹配本技能/武将/部队的状态，清除until与sortieGrant，保留普通expiresAt（护盾同步缩短shieldUntil）。不重新授予已驱散效果、不缩短他人覆盖的同名效果。首战记录沿用skillEvents，期限沿用已有状态字段，新局和v20旧档不增新字段。专项node tests/test-skill-lvfeng.cjs。

光环周期grantAuraStatus复用battleReduction当前名单与combatTime，正面skillGrant新增可选battleAt绑定源队本场野战；离场立即撤销该来源，名单变化只影响后续授予。多来源激昂只支付一份士气周期。afterDamage的perTarget:true与resetAfter:5复用skillEvents.targets逐目标去重；换目标保留、连续脱战5秒清空，v20有字段严格校验、读档不补发历史触发。接口与格式见SKILLS_API.md，专项见test-skill-sanchao.cjs与test-skill-xiejun.cjs。

`afterDamage`的`trigger:{on:"hit",cooldown:true,stackThreshold:{grant:同技能持续奋战规则ID,stacks:1至5}}`只允许授予一个目标grantStatus。同角色sustain规则必须产生奋战。combatHit记录本次命中各技能来源的层数变化，dispatchAttackEvents仅在指定来源从低于阈值变为达到阈值时提交；冷却中越线、满层保持不延后补发。数据沿用既有奋战stacks/targetId及hero.skillCooldowns；临时stackTransitions不写存档，旧档不会重放阈值事件。关银屏使用五层阈值。严纲只配置chargeBonus，仍由骑兵首次冲撞通道消费chargeUsed。

刘焉专属科技按184年冀州／宗室阶段接入底层（technologyProfile=liuyan，四项研究＋一项功业）：宗室名望、冀州刺史、保境自守、河北积谷、扫清州境，无特殊兵种。engine.js新增RUNTIME_FACTION_PROFILES与hasFactionTechnology，factionTechnologies按profile返回允许目录，createGame({factionTechnologyProfiles:{shu:'liuyan'}})为显式启用接口；预览档（bingzhou、yellowTurbans等）仍被validate拒绝，默认新局不含ly_前缀科技。四项效果直接沿用现有technologyBonus键（support／recruit／wear／repair／grain），前置营缮司与井田的同类加成照常相加。占城记录research[owner].liuyanCities（最多3条，仅非己方普通城市、去重）与触发时刻liuyanReignAt，均可选字段、旧档缺失不补发；完成后二者必须自洽，重复、含关口或缺失即读档失败。功业窗口征兵走独立通道recruitWindow，避免与永久recruit科技重复叠加；新出征士气+5含进攻与增援，不影响在外部队与源城。黄巾战局已启用本专属树，不改变荆襄试玩。验证：node tests/test-liuyan-runtime.cjs（7项：配置启用、预览档拒绝、付费与完成、四类效果、占城去重与关口排除、窗口与士气、记录校验）、test-technology-catalogue.cjs、test-unit-catalogue.cjs；未做真实浏览器验收。功业窗口边界按游戏时间直接推进（引擎判定只读s.time），只在窗口内做一次真实tick，避免真跑1200秒，专项单跑约2秒。

历史记录（2026-10-20已完成接入）：孙坚六项专属科技均进入黄巾主引擎；破虏先登为首次占领非己方普通城市后限时生效的功业。六项科技的规则和验证以本文件顶部接入记录、`technologies.js`及[TECHNOLOGY.md](TECHNOLOGY.md)为准。

占城口径对齐（司马昭路人皆知、孙策席卷江东）：两处规则文本由“敌方普通城市”改为“非己方普通城市（敌方或中立空城）”，与引擎既有判定一致——captureSkillEffects的factionCaptureGrowth只排除关口、己方与盟友，captureMorale只排除关口，中立（owner为null）城市本来就会计入。改动落在skills.js描述、skill-specifications.json的执行侧文字（implementation.detail、specification.clauses、openIssues.resolution.rule）、GAME_MECHANICS.md、SKILL_SPECIFICATIONS.md执行规格；原文逐字快照（source.text、hero-library-data.js、XLSX）未改动，SKILL_PENDING_DECISIONS.md已用node report-skill-decisions.cjs --write重生成（内容不变）。专项新增：test-skill-simazhao.cjs“中立空城计入层数、盟友与关口不计”；test-skill-lifecycle.cjs“孙策对中立空城仍回士气、关口不计”。验证：test-skills、test-skill-framework、test-skill-simazhao、test-skill-lifecycle、test-skill-guicai；因只改文本未跑test-skill-catalogue.cjs（约5分钟）。另注：荆襄可玩状态下中立城市需自身停止征兵才可能被攻下（否则会重新长出守军），真实剧本里应以剧本配置为准。

黄巾入口：主页“查看剧本”选择势力进入全国页面；scenario-play.js负责交互，scenario-war.js仅适配主引擎与旧档。返回主页自动保存，同势力接续，换势力覆盖前确认；独立存储键sanguo-yellow-184-v1，荆襄不受影响。

## 2026-10-19 主引擎全国配置与迁移契约

`createWorldGame(config)` 接收 `player/factionDefinitions/roster/cities/factionTechnologyProfiles`，初始化主引擎v22状态。`factionsFor/playerFaction/aiFactions/roadsFor` 是势力、玩家、AI和道路的公共查询；旧荆襄默认值不变。年度技能按 `startYear/startMonth` 换算，不把184年的武将预先成长到208年。237人到期出场记录保存在 `heroes[].arrival`，由同一时钟推进。中立城允许 `owner:null`，占领后才开始生产。

黄巾适配器禁止新增战斗、生产、外交、AI公式。`cityRates` 只读主引擎速率；`armies` 只是UI投影，真实存档仍为字符串军队ID和主引擎兵种字段。旧v1格式先完整校验，再迁移城市、军队路线与进度、主副将、混编、位置、时钟、日志、RNG和联盟；新机制从当前状态开始，不猜测旧伤兵、技能消耗或历史战果。旧返程标记保留，重复读取不重新扣费、补给或触发出征。

页面保留科技页及军议、驻扎、武将调遣、外交邀请/使臣/赠礼操作；出征军议在出兵面板选择，不另设技能栏目。推进一月分秒执行并让出渲染，仍使用engine.tick。通用和已实现的专属研究可用，preview项目不注册到战局研究或配属。

2026-10-19 验证：已对修改的JS/CJS执行语法检查；通过主引擎、技能框架/事件/状态、AI治理/集结、联盟/借道/外交、容量/驻扎/伤兵、金钱/研究/商业、兵种，以及全部test-scenario-*.cjs、人物登场、地图/地形、战局DOM、公孙瓒/刘焉专属等相关专项；未运行全量测试。新增test-scenario-main-engine.cjs的12项检查覆盖八势力、同状态战斗结果一致、主动技能、研究、占城补给、AI、中立据点、旧档往返/返程、登场和外交。另以固定种子连续推进80游戏秒，每10秒校验存档通过。

真实浏览器已验收黄巾进入/续档、研究扣费与进行中状态、袁术横征暴敛发动及120秒冷却、袁绍带兵出征与驻扎；控制台无错误。此次只验收上述操作，未逐个手动验收300条技能或所有战场组合。

2026-10-20 引擎逐步推进性能：阵亡战意快照仅为小步开始时已交战的部队建立；未交战部队在原同战场判定下本就没有观察者。AI内政官选拔改为逐人比较，每名候选只计算一次有效属性与治理评分；远程治理目标先汇总，再仅对命中的城市执行失效检查。任命、城防、经济和结算时序不变，不新增存档字段。

## 2026-10-22 技能上下文与结算热路径优化

本轮只改计算路径，不改玩法、数值、存档版本v22、随机序列或页面操作：

- `skillContext` 改为原地组装上下文，去掉每次钩子调用的整对象展开；按钩子字段裁剪来源事实，`SOURCE_FACT_KEYS` 未命中时来源复用空事实，事件钩子也不再构造逐人事实。
- 生产钩子按tick缓存来源列表；`effects.js` 的 `collect` 每个来源只合并一次上下文；`syncSkillStatuses` 在无持续/施放来源且无技能授予状态时直接返回；事件候选先按势力池判断是否有候选。
- `skillEffects` 对 capacity、repair、morale 增加前置判断：本势力无该钩子来源且单位无对应状态时直接返回空数组；production 另排除无生产/占城来源、无内政技能加成、无状态或城支加成的情形。避免为必然无结果的钩子构造完整上下文。
- `ownerProvidesHook` 按势力缓存钩子存在性，`setHeroOwner` 只失效新势力条目。

等价性：固定种子黄巾旁观，种子42的60/120/300游戏秒及种子7/99/424242的120秒，优化前完整状态JSON的SHA-1逐一相同；未改存档字段、迁移与随机序列。

本机固定种子120游戏秒旁观仿真（含AI，交错A/B各3轮，机器负载噪声较大，取最好一轮）：墙钟12.6秒→10.6秒，CPU 14.4秒→10.6秒。调用计数对比：`skillContext` 786,983→464,684次；capacity上下文361,710→124,135次；production 49,227→24,637次；morale 40,422→6,447次；repair 26,159→0次。计数对比只覆盖本轮最后的快速返回与原地上下文改动，早前优化已包含在基线快照中。

验证：138个非目录技能专项中118个通过，20个失败与优化前基线输出一致（均为既有过期断言）；test-engine、test-scenario-war 的失败也与基线逐行一致（忽略堆栈行）。test-scenario-main-engine、scenario-play/184、AI治理、军队策略、地图、兵种配属通过。未做真实浏览器验收。
