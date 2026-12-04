# B2 批次：调遣类别排队与 ETA 预订

改前：`engine.before-b2.js`（sha256 `4199a069…`，已含同日“苍天已死”等其他会话改动，不是 B1 的 `engine.after-b1.js`）。
改后：`engine.after-b2.js`（sha256 `520fda38…`，等于当前 `src/engine.js`）。
回退：把 `engine.before-b2.js` 复制回 `src/engine.js`，并把本目录的 `test-ai-governance.cjs` 等测试副本复制回 `tests/`（B2 只改了其中两项换防断言的写法）。

## 复现指标

```sh
OUT=outputs/ai-audit/B2-20261026
node tools/audit-ai-behavior.cjs --scenario 184 --seeds 777,12345,987654321 --seconds 900 --label after-b2 --out $OUT
node tools/audit-ai-behavior.cjs --scenario 190 --seeds 777,987654321 --seconds 600 --label after-b2 --out $OUT
node tools/audit-ai-behavior.cjs --scenario jingxiang --seeds 777,987654321 --seconds 600 --label after-b2 --out $OUT
# B1 → B2 逐 seed 差分
node tools/compare-ai-behavior.cjs outputs/ai-audit/B1-20261026/after-b1-184-observer-777s900.json $OUT/after-b2-184-observer-777s900.json
```

本机 `node` 不在 Git Bash 的 PATH 中时，用 `ELECTRON_RUN_AS_NODE=1 "<Qoder 可执行文件>" <脚本>` 代替 `node`。

## 本批测试

`test-ai-officer-priority.cjs` 11 项（新增，走真实 `tick`）、`test-ai-governance.cjs` 27 项、`test-ai-officer-facts.cjs` 8 项、`test-army-strategy.cjs` 40 项、`test-station-ai.cjs` 8 项、`test-ai-stationed.cjs` 8 项、`test-ai-opportunity-strike.cjs` 8 项、`test-ai-target-scoring.cjs` 5 项、`test-ai-alliance.cjs` 22 项、`test-engine.cjs` 117 项、`test-city-capacity.cjs` 17 项、`test-supply-transport.cjs` 8 项、`test-faction-exile.cjs` 7 项、`test-scenario-main-engine.cjs`、`test-scenario-184.cjs`、`test-scenario-190.cjs`、`test-scenario-play.cjs`、`test-battle-ui.cjs` 15 项、`test-observer-mode.cjs` 全部退出码 0；未跑全量，未做真实浏览器验收。

## 指标摘要（三 seed 合计，B1 → B2）

184：前线无统兵官城池·秒 2885.3→2387.5，后方 5223→4304.3，调走最后统兵官 9→4，震荡 69→64；出征 517（无将 213）→616（无将 268），战役 140 开／83 占→134 开／69 占，城易手 92 占／50 失→83 占／41 失（净差 42→42）。190 基本持平（无将 235→220）。荆襄两 seed 全程数值完全相同。所有报告 `validate` 与存读档往返失败 0 次。

关口无统兵官城池·秒 10252→11152 是“常规驻城技能安置退到类别 6”的直接后果，是否单独为关口加档留待 B4。
