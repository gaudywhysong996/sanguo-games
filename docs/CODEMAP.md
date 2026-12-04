# 开发快速定位

先读 `agents.md` 的边界与专项验证表。需要定位代码时用本页；具体公式或存档契约才打开对应专题文档，避免整读大文件。

| 要改什么 | 先定位 | 继续看 |
|---|---|---|
| 新功业、剧情弹窗、科技效果 | `src/technologies.js` 中的条目 ID；`src/engine-faction-events.js` 的 `awardEventTech`、`awardFactionControlTechs`、战斗功业函数 | `docs/TECHNOLOGY.md` 对应段；存档校验在 `src/engine.js` 的 `validateResearch` |
| 九伐野战功业 | `src/engine-faction-events.js` 的 `recordLongyouVictory`、`awardJiufaFieldDefeat`；`src/engine-battle-events.js` 的 `settleHits` 与 `src/engine.js` 的 `fieldBattles` 调用点 | `tests/test-scenario-jiufa-duangu.cjs`；剧本地名在 `src/scenario-jiufa.js` |
| AI 出兵、目标、调遣 | `src/engine-ai-operations.js`、`engine-ai-targeting.js`、`engine-ai-officers.js`；连续失利蓄兵在 `engine-ai-operations.js` 的 `observeAssaults`／`assaultGoal` | `tests/test-ai-assault-reserve.cjs`、`docs/GAME_MECHANICS.md`；调用与依赖装配在 `src/engine.js` |
| 地图、道路、运输 | `src/scenario-jiufa.js`／`src/world-map.js`、`engine-map.js`、`engine-supply-transport.js` | `docs/MARCH_GEOGRAPHY.md` |
| 斗蛐蛐 | `src/field-duel.js` 管界面，`src/engine-field-duel.js` 管选路、建局与沙盒时钟 | `GameEngine.fieldDuel` 保持原入口，共用正式战局的行军与野战结算 |
| 邓艾屯粮与出征 | `src/engine-production.js` 的 `jiufaReserveOfficer`、`jiufaReserveCommander`、`jiufaReserveStacks` | 驻城入库与带储出征在生产模块，AI 选将共用主将资格和储层计算 |
| 武将技能、状态 | `src/skills.js`、`engine-skill-events.js`、`effects.js` | `data/skill-specifications.json`、`docs/SKILLS_API.md` |
| 页面与存档交互 | `src/app.js`、`scenario-play.js`；加载顺序看 `index.html` | `docs/DEVELOPMENT.md` |
| 城市生产、征兵、容量与攻城损耗 | `src/engine-production.js`；战斗伤害在 `src/engine-combat.js` | `tests/test-city-capacity.cjs`、`tests/test-money.cjs` |
| 战斗事件、伤兵、驻营、状态 | `src/engine-battle-events.js`；技能战斗触发仍在 `src/engine-skill-events.js` | `tests/test-battle-ui.cjs`、`tests/test-camp-wounded.cjs` |
| 动量、行军、出征校验、武将状态 | `src/engine-actions.js`；技能原语仍在 `src/engine.js` | `tests/test-army-strategy.cjs`、`tests/test-ai-governance.cjs` |
| 玩家／AI 武将调遣、途中失守、调遣存档 | `src/engine-transfers.js`；AI 选人及调动时机在 `src/engine-ai-officers.js` | `tests/test-engine.cjs`、`tests/test-ai-governance.cjs`；道路判定仍在 `src/engine.js` |

查函数用 `rg -n 'function 名称|名称=' src/`；查条目用 `rg -n '条目ID' src/technologies.js tests/ docs/`。先读命中附近几十行，再按需打开 `docs/ARCHITECTURE.md` 或玩法专题。不要把历史批次日志作为当前源码事实。

九伐蜀国科技树增项时，旧功业回归中的总条目数只在 `tests/test-scenario-jiufa-achievements.cjs` 的 `JIUFA_SHU_TREE_SIZE` 更新一次；新功业行为用对应专项检查。

目录按运行职责找：`src/` 是浏览器按 `index.html` 顺序直接加载的源码，`tests/` 是 Node 专项回归，`data/` 是机器可读技能规格，`docs/` 是当前契约与设计资料（旧批次在 `docs/archive/`），`tools/` 是开发工具，`outputs/` 与根目录 XLSX 是人工快照。不要按剧本另复制一套引擎；新增纯状态模块仍放 `src/engine-*.js`，并同时登记浏览器加载顺序与 `tests/browser-source.cjs` 的 `ENGINE_DEPS`。

`engine.js` 已按依赖环拆出生产、战斗结算、战斗事件、行动与斗蛐蛐等职责。剩余候选：武将成长／伤病（持久化校验多，须整簇迁移）、战斗推进 `fieldBattles`／`validate`（相互依赖与结算顺序最多）、AI 引线（`aiOfficerRound` 等在 `engine-ai-*` 注入环上）。每次只搬一簇，维持单一实现、相同公开 API 与固定种子状态等价，并以 `node tools/check-engine-deps.cjs` 自检注入，不以移动文件或新增目录代替边界梳理。
