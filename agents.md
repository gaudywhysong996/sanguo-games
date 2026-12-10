# 开发 agent 交接入口（短版，2026-10-27 重构）

本文件是唯一默认入口，只读这一份；逐批长日志已归档，禁止再在本文件顶部追加历史记录。最新事实以源码、`data/skill-specifications.json`（技能机器源）与专题文档为准；文档与磁盘现值冲突时以磁盘为准并就地修正，不保留过期快照。历史档案默认不加载，仅追溯时用 `grep` 按日期或标题检索，不整读。开发批次记录写 `更新日志.md`（玩家向），技术契约改动直接更新 docs/ 对应文档当前段落。

## 项目模式（现状）

- 原生 JavaScript，无服务器、构建流程、npm 依赖；浏览器直接打开 `index.html` 运行，脚本加载顺序见 `docs/ARCHITECTURE.md` 与 `docs/DEVELOPMENT.md`。
- 可玩战局四个：荆襄（10 城＋武关、3 势力、11 将）、184 黄巾全国（46 城＋10 关、8 势力）、190 反董卓联盟（17 势力，董卓／马腾／公孙瓒／刘焉／孙坚五家已用独立科技树）、九伐中原（`scenario-jiufa*.js` 雍益细图，开局 234 年十月、256 人名册与 50 将驻城（开局魏君主曹叡，239年功业后曹芳入册继位）、42 处据点初始钱粮兵，收入与战局已接入，独立存储键）。预览一处：全国地图浏览页（atlas.js）。
- 全局武将 264 人（九伐以 `s_jiangwei` 替换普通姜维，184／190 未配置；特殊吕布、陈宫、曹操、袁绍、张飞、吕蒙可在斗蛐蛐使用，不配置战局登场）；神将钟会为钟会架空形态。技能目录 `src/skills.js` 共 369 条；君主性格 38 人。

## 任务路由（按需加载，勿全读）

| 任务 | 读 |
|---|---|
| 快速定位模块与函数 | `docs/CODEMAP.md`；复杂装配与双入口再读 `docs/ARCHITECTURE.md` |
| 玩法公式、结算顺序、规则例外 | `docs/GAME_MECHANICS.md` |
| 状态结构、迁移契约、验证与调试命令 | `docs/DEVELOPMENT.md` |
| 城市／税收／行军／兵种／科技数值 | `docs/CITY_BALANCE.md`、`docs/MONEY_BALANCE.md`、`docs/MARCH_GEOGRAPHY.md`、`docs/ARMY_COMPOSITION.md`、`docs/TECHNOLOGY.md` |
| 九伐魏蜀功业／科技时间轴（仅用户要求时更新） | `docs/JIUFA_TIMELINE.md` |
| 九伐中原 236—249 年功业与科技设计建议 | `docs/JIUFA_236_249_MERITS_TECH.md` |
| 九伐架空分支年份与剧情框架（设计草案） | `docs/JIUFA_BRANCH_FRAMEWORK.md` |
| 技能与状态接口 | `docs/SKILLS_API.md`、`docs/STATUS_EFFECTS.md`、`docs/SKILL_PENDING_DECISIONS.md` |
| AI 后续评估／技能设计 | `docs/AI_BEHAVIOR_OPTIMIZATION_PLAN.md`、`docs/SKILL_FRAMEWORK_DESIGN.md`（设计入口，非现行接口） |
| 武将登场与归属（184/190 唯一来源） | `docs/HERO_APPEARANCES.md`、`src/hero-appearances.js` |
| 关系与招募 | `docs/RELATIONSHIPS.md`；数据只在 `src/relationships-data.js`、查询与评分只在 `src/relationships.js` |
| 玩家操作 | `README.md`；玩家向更新史 `更新日志.md` |
| 追溯旧设计与技能实施摘要 | `docs/archive/AI_BEHAVIOR_OPTIMIZATION_PLAN_20261104.md`、`docs/archive/SKILL_FRAMEWORK_DESIGN_20261104.md`、`docs/archive/SKILL_DECISIONS_HISTORY_20261104.md` |
| 追溯 2026-10-27 之前的批次改动 | `docs/archive/AGENTS_HISTORY_20261027.md`、`docs/archive/DEVELOPMENT_HISTORY_20261027.md` |

## 必须保持的架构与兼容边界

- 存档版本 v22（兼容 v1～v21）。四个战局独立存储：`sanguo-demo-v1`（荆襄）、`sanguo-yellow-184-v1`（184）、`sanguo-coalition-190-v1`（190）、`sanguo-jiufa-253-v1`（九伐）。
- 随机性只用 `rngState`；非明确玩法变更不得新增随机数消耗点。
- 新增持久化字段成套处理：建局初值、`validate` 非法值拒绝、旧版本迁移、重复读档幂等、专项测试；可选字段缺失时不得猜测历史状态。
- `engine.js` 纯状态，禁止 DOM/浏览器存储；城市原始 `rate`/`grainRate`/`moneyRate` 不改写，节奏倍率只运行时应用、不落盘；道路查询用 `roadsFor(state)`，行军时间用 `world-map.js` 地理数据，不回退屏幕坐标。
- 关系数据只在 `relationships-data.js`（`HeroRelationshipData(C)` 工厂，index.html 里排在 heroes 之后、relationships 之前），关系查询与招募评分只在 `relationships.js`，两边不复制第二份配置；科技与兵种数值只在 `technologies.js`/`units.js`，技能只在 `skills.js`，AI 驻城评分与调动决策只在 `engine-ai-officers.js`，玩家／AI 共用的调遣行程与校验只在 `engine-transfers.js`；AI 防守与战役行动只在 `engine-ai-operations.js`，AI 主动施技只在 `engine-ai-casting.js`（施技白名单仍由 `engine-ai-officers.js` 单一拥有）；城市生产/容量与攻城即时效果只在 `engine-production.js`，战斗结算只在 `engine-combat.js`，战斗事件/伤兵/驻营/状态只在 `engine-battle-events.js`，动量/行军/出征校验/武将状态只在 `engine-actions.js`；`engine.js` 注入依赖并保留同名绑定，反向依赖用一行同名转发闭包，两边不重复定义；引擎和 UI 不复制第二套常量。
- XLSX、`outputs/`、`src/hero-library-data.js` 是人工快照：不自动导入、不回写、不删除；`tests/` 回归资产不因数量多而删除。

## 最小验证矩阵

按改动只跑相关专项（`node tests/test-x.cjs` 单跑）；全量约 9 分钟，默认不跑；未跑要如实声明。

| 改动 | 最低检查 |
|---|---|
| 任何 JS | `node --check` 改动文件 |
| 引擎／存档／通用数值 | `test-engine.cjs`；改模块边界或加载顺序再加 `test-engine-modules.cjs`（测试读源码统一走 `browser-source.cjs`） |
| 地图／道路 | `test-world-map.cjs`；道路加 `test-terrain.cjs`；九伐中原加 `test-scenario-jiufa.cjs` |
| AI 治理／出兵 | `test-ai-governance.cjs`、`test-army-strategy.cjs`、`test-ai-target-bias.cjs`、`test-ai-target-scoring.cjs`、`test-ai-opportunity-strike.cjs`；改 `engine-ai-operations.js`／`engine-ai-casting.js` 或其注入顺序加 `test-engine-modules.cjs`，施技行为本身加 `test-field-cast-ai.cjs`、`test-station-ai.cjs` |
| 外交／借道 | `test-alliance.cjs`、`test-allied-passage.cjs`、`test-faction-diplomacy.cjs` |
| 容量／驻扎／伤兵 | `test-city-capacity.cjs`、`test-camp-wounded.cjs`、`test-camp-grain.cjs` |
| 金钱／科技／商业 | `test-money.cjs`、`test-research.cjs`、`test-commerce.cjs`、`test-technology-catalogue.cjs` |
| 关系／招募评分 | `test-relationships.cjs`（含数据/查询模块边界与双入口回归）、`test-recruit-officer.cjs`、`test-skill-recruit-chance.cjs`；改数据模块或加载顺序加 `test-engine-modules.cjs` |
| 兵种与编成 | `test-unit-composition.cjs`、`test-attachments.cjs`、`test-unit-catalogue.cjs` |
| 技能／状态 | 对应 `test-skill-*.cjs` 加 `test-skills.cjs`、`test-skill-framework.cjs`、`test-status-effects.cjs` |
| 登场／全国剧本 | `test-hero-appearances.cjs`、`test-hero-arrivals.cjs`、对应 `test-scenario-*.cjs`；184 名册数据／旧档用 `test-scenario-184-roster.cjs`（可带 affinities／alliances／garrisons／resources／save 单节）；190 五家独立树用 `test-scenario-190-faction-trees.cjs`（可带 dongzhuo／gongsun／liuyan／mateng／sunjian 单节） |
| 浏览器交互 | `test-battle-ui.cjs`、`test-scenario-play.cjs`；真实浏览器验收另做人工检查 |

测试失败先判断是源码、断言、环境还是过期诊断脚本，不为通过而放宽正式规则。

## Bash 工具约定（hook 手动加载）

- 本项目 hook 未自动加载；所有 `qodercli` 调用必须加 `--settings tools/qoder-hook-settings.json`，否则不得声称 Bash guard 生效。guard 对无效输入 fail closed，并拒绝含 `<<` 的命令；Qoder Bash 禁用 heredoc，多行内容先写临时脚本。长命令用工具自身 timeout，异常输出立即检查。

## 多人并发约定

- 同一目录可能有其他会话并行开发：修改 `agents.md`、`docs/DEVELOPMENT.md`、`更新日志.md` 及数值文档前，先 `grep` 磁盘现值，按现值做增量修改；禁止用记忆中的旧快照整段回写。
- UTF-8、小范围编辑，不做无关重排或覆盖他人工作；发现并发冲突按累计需求复核落盘。

## 交付与文档规则

- 交付说明写清：改了什么与为何、跑了哪些专项测试、是否做过真实浏览器验收、仍有哪些限制。逻辑与 DOM 测试不等于视觉验收；preview 项不得写成已实装。
- 用户当前请求优先；无明确要求时保留现有数值、操作方式、可玩范围与旧档兼容。
- 不擅自改荆襄名单与范围；不新增散落文档，确需新增放 `docs/` 并登记进上方路由表。
- 本入口保持 ≤120 行／≤9000 字节；超出即裁剪或分流到专题文档，不再堆积。
