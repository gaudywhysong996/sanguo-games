#!/usr/bin/env node
'use strict';

const fs = require('fs');

function block(lines) {
  process.stderr.write(lines.join('\n') + '\n');
  process.exit(2);
}

function failClosed(reason) {
  block([
    '[qoder-bash-guard] 已按失败关闭（fail closed）拒绝本次 Bash 调用：' + reason,
    '',
    '这通常说明 hook 输入格式异常或 hook 配置损坏。',
    '请检查 tools/qoder-hook-settings.json 中的 PreToolUse hook 配置；',
    '若要启用防护，qoderclicn 必须带 --settings tools/qoder-hook-settings.json 运行。'
  ]);
}

let raw;
try {
  raw = fs.readFileSync(0, 'utf8');
} catch (error) {
  failClosed('无法读取 hook 标准输入（stdin）。');
}

let payload;
try {
  payload = JSON.parse(raw.replace(/^\uFEFF/, ''));
} catch (error) {
  failClosed('hook 输入不是合法 JSON。');
}

if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
  failClosed('hook 输入不是 JSON 对象。');
}

const toolName = payload.tool_name;
if (typeof toolName !== 'string' || toolName.trim() === '') {
  failClosed('hook 输入缺少有效的 tool_name。');
}

if (toolName.toLowerCase() !== 'bash') {
  process.exit(0);
}

const toolInput = payload.tool_input;
if (!toolInput || typeof toolInput !== 'object' || Array.isArray(toolInput)) {
  failClosed('Bash 调用的 tool_input 缺失或不是对象。');
}

const command = toolInput.command;
if (typeof command !== 'string' || command.trim() === '') {
  failClosed('Bash 调用的 tool_input.command 缺失、不是字符串或为空。');
}

if (command.includes('<<')) {
  block([
    '[qoder-bash-guard] 已拒绝：Bash 命令包含 heredoc 标记 <<。',
    '',
    '原因：Qoder 的 Bash 工具曾把 heredoc 误解析成巨量后台输出，导致会话卡死。',
    '',
    '请改用以下任一写法后重试：',
    '1. 需要多行内容：先用 Write 工具写入 .cjs / .py / .sh 文件，再执行 node / python / bash 该文件；',
    '2. 单行小查询：python -c "..." 或 node -e "..."；',
    '3. 追加文本：printf \'%s\\n\' "内容" >> 文件；',
    '4. 命令中的左移运算符（如 a << 2）：改用等价写法（如 a * (2 ** 2)）或放进脚本文件。',
    '',
    '注意：此 hook 只拦截含 << 的 Bash 命令，不能限制其它原因产生的异常输出；',
    '长命令请自行限制时间与输出（例如 timeout 60 ... | head -n 100）。'
  ]);
}

process.exit(0);
