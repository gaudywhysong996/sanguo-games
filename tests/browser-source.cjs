// 测试专用的“按浏览器加载顺序读源码”入口。
// 大量回归测试用 vm 直接执行 src 下的源码文本；engine.js 现在依赖
// engine-technology.js、engine-ai-officers.js、engine-ai-targeting.js、engine-ai-operations.js、engine-ai-casting.js、
// engine-faction-events.js、engine-diplomacy.js、engine-skill-events.js、engine-roster.js、
// engine-supply-transport.js 与 engine-transfers.js（index.html 里都排在它前面），所以读取
// engine 源码时要按同样顺序把依赖模块拼在前面。这里只做文本读取与拼接：不执行代码、
// 不改写注册表、不注入任何数据，各测试自己的 SkillCatalogue 注入与源码 .replace 仍然有效。
// 用法：const {readBrowserSource}=require('./browser-source.cjs');
//       readBrowserSource('engine.js') // 亦接受 'src/engine.js'
const fs = require('fs'), path = require('path');
const SRC = path.join(__dirname, '..', 'src');
// 依赖顺序与 index.html 的 <script> 顺序一致（由 test-engine-modules.cjs 断言）。
const ENGINE_DEPS = ['engine-map.js', 'equipment-data.js', 'equipment.js', 'engine-technology.js', 'engine-ai-officers.js', 'engine-ai-targeting.js', 'engine-ai-operations.js', 'engine-ai-casting.js', 'engine-faction-events.js', 'engine-diplomacy.js', 'engine-skill-events.js', 'engine-roster.js', 'engine-supply-transport.js', 'engine-transfers.js','engine-production.js','engine-combat.js','engine-battle-events.js','engine-actions.js','engine-field-duel.js'];

function basename(name) {
  let b = String(name).replace(/^(\.\.\/)*src\//, '').replace(/^.*[\\/]/, '');
  if (!b.endsWith('.js')) b += '.js';
  return b;
}
function readSource(name) {
  return fs.readFileSync(path.join(SRC, basename(name)), 'utf8');
}
function readBrowserSource(name) {
  const b = basename(name);
  if (b !== 'engine.js') return readSource(b);
  return [...ENGINE_DEPS, 'engine.js'].map(readSource).join('\n');
}
module.exports = { readBrowserSource, readSource, basename, ENGINE_DEPS };
