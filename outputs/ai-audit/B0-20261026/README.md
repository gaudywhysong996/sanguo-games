# B0 AI 行为诊断基线（2026-10-26）

本目录是 AI 行为优化 B0 批次的可复现基线与回退点，不参与游戏运行，也不进存档。

## 回退点

|文件|SHA-256 前缀|说明|
|---|---|---|
|`engine.before-a01.js`|`350df1451536fa75`|A01 修复前，等于计划文档记录的本轮基准|
|`engine.after-a01.js`|`4307a61f88afb235`|A01 修复后，即当前 `src/engine.js`|

回退：把 `engine.before-a01.js` 复制回 `src/engine.js`，并还原 `tests/test-ai-alliance.cjs` 中三条新增用例。

## 工具

- `tools/audit-ai-behavior.cjs`：固定种子推进战局，按 tick 用公共只读接口差分状态，输出 JSON 汇总与人读摘要。不写战局字段、不消耗存档随机数、不产生军情。
- `tools/compare-ai-behavior.cjs`：比较同场景／同种子／同模式的两份报告，打印计数差与统兵官覆盖、终局对比。

## 生成命令

`node` 在本机 Git Bash 的 PATH 中不存在，用 Electron 代替：

```sh
export ELECTRON_RUN_AS_NODE=1
E="D:/Qoder CN/Qoder CN.exe"
OUT=outputs/ai-audit/B0-20261026
$E tools/audit-ai-behavior.cjs --scenario 184 --mode observer --seeds 777,12345,987654321 --seconds 900 --out $OUT --label baseline
$E tools/audit-ai-behavior.cjs --scenario 190 --mode observer --seeds 777,987654321 --seconds 600 --out $OUT --label baseline
$E tools/audit-ai-behavior.cjs --scenario jingxiang --mode observer --seeds 777,987654321 --seconds 600 --out $OUT --label baseline
$E tools/audit-ai-behavior.cjs --scenario 184 --mode player --seeds 987654321 --seconds 300 --out $OUT --label sanity
$E tools/audit-ai-behavior.cjs --scenario 190 --mode player --seeds 987654321 --seconds 300 --out $OUT --label sanity
$E tools/audit-ai-behavior.cjs --scenario jingxiang --mode player --seeds 987654321 --seconds 300 --out $OUT --label sanity
```

`index-*.json` 记录每次运行的场景、种子、时长与四份源码哈希（engine／world-map／skills／technologies）。本轮全部报告哈希一致：engine `4307a61f…`、world-map `8094b297…`、skills `36619dc3…`、technologies `4b0d04e1…`，Node `v24.18.0`，`dt=0.25`。

## 覆盖范围与已知边界

已覆盖：出征（含主将有无与原因码 `no_eligible_leader`／`governor_retained_only_leader`／`eligible_leader_not_assigned`）、调遣（任务分桶、调走后无统兵官、300 秒内往返）、城池·秒（关口／城市 × 承压／前线／后方 × 无将／单将／多将）、联合进攻（开单、占城、取消、达需求、累计投入）、运输（发车、到达、交付、在途峰值、道路失守）、研究（空闲势力·秒、立项、完成）、结盟、城市易手、每 60 秒存档往返校验、tick 耗时。

未覆盖（B0 边界）：技能实际施放与跳过原因、AI 内部拒绝原因码（`operation_limit`、`remote_defense_veto` 等需要引擎内的开发观察接口）、战役中后期需求随守军变化的重算（当前只在开单时报价一次）。

`summary.realSeconds` 与 `tickCostMs` 反映本机负载，不作为行为指标比较。
