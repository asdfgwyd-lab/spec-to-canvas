import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { inspectPrototype } from './inspect.mjs';

function ensure(condition, message) {
  if (!condition) throw new Error(message);
}

function ticketSpec(markdown) {
  const normalized = markdown.replaceAll('\r\n', '\n');
  const headings = ['Requirements', 'Constraints'];
  const sections = headings.map(name => {
    const heading = new RegExp(`^##[ \\t]+${name}[ \\t]*$`, 'm');
    return normalized.split(heading)[1]?.split(/^#{1,2}[ \t]/m)[0].trim() ?? '';
  });
  const ids = [...sections[0].matchAll(/^\s*(?:[-*]\s+)?(R[1-9]\d*)\s*(?:\([^\n]*\)\s*)?[:：]/gm)].map(match => match[1]);
  ensure(ids.length, 'BMAD 工单的 Requirements 章节缺少 R 编号');
  ensure(new Set(ids).size === ids.length, 'BMAD 工单的 Requirements 章节含重复 R 编号');
  const revision = createHash('sha256').update(JSON.stringify(sections)).digest('hex');
  return { ids: new Set(ids), revision: `sha256:${revision}` };
}

function validate(trace, ids) {
  const { target, boards, actions, scenarios } = trace;
  ensure(target?.fileId && target?.pageId, '关联记录缺少 Penpot 目标文件或页面 ID');
  ensure(typeof trace.specRevision === 'string' && /^sha256:[a-f\d]{64}$/.test(trace.specRevision), '关联记录缺少有效规格版本');
  ensure(boards && actions && Array.isArray(scenarios) && scenarios.length, '关联记录缺少画板、动作或场景');
  const safeKey = /^[a-z][a-z\d_-]*$/i;
  const boardIds = new Set();
  const actionIds = new Set();
  const scenarioIds = new Set();
  const flows = new Map();
  for (const [key, board] of Object.entries(boards)) {
    ensure(safeKey.test(key) && board.id && board.title && board.texts && !boardIds.has(board.id), `画板 ${key} 缺少信息或对象 ID 重复`);
    boardIds.add(board.id);
  }
  for (const [key, action] of Object.entries(actions)) {
    ensure(action.id && !actionIds.has(action.id) && Object.hasOwn(boards, action.from) && Object.hasOwn(boards, action.to), `动作 ${key} 的对象 ID 重复或画板不存在`);
    actionIds.add(action.id);
  }
  for (const scenario of scenarios) {
    ensure(scenario.id && !scenarioIds.has(scenario.id), `缺少场景编号或编号重复 ${scenario.id}`);
    scenarioIds.add(scenario.id);
    ensure(Array.isArray(scenario.requires) && scenario.requires.length && Array.isArray(scenario.path) && scenario.path.length,
      `场景 ${scenario.id} 缺少需求编号或点击路径`);
    for (const id of scenario.requires) ensure(ids.has(id), `场景 ${scenario.id} 引用了工单中不存在的需求 ${id}`);
    ensure(Object.hasOwn(boards, scenario.start) && Object.hasOwn(boards, scenario.end), `场景 ${scenario.id} 的起点或终点不存在`);
    const flow = scenario.flowName ?? scenario.flowId;
    ensure(typeof flow === 'string' && flow.trim() && (!flows.has(flow) || flows.get(flow) === scenario.start),
      `场景 ${scenario.id} 缺少 Penpot 演示入口或起点与共享入口不一致`);
    flows.set(flow, scenario.start);
    let current = scenario.start;
    for (const step of scenario.path) {
      ensure(Object.hasOwn(actions, step) && actions[step].from === current, `场景 ${scenario.id} 在 ${current} 无法执行 ${step}`);
      current = actions[step].to;
    }
    ensure(current === scenario.end, `场景 ${scenario.id} 落在 ${current}，预期 ${scenario.end}`);
  }
}

function verify(trace, receipt) {
  ensure(trace.specRevision === receipt.specRevision, 'Penpot 回执和关联记录的规格版本不一致');
  for (const key of ['fileId', 'pageId']) {
    ensure(trace.target[key] === receipt.target?.[key], `回执与 Penpot 目标不一致 ${key}`);
  }
  const errors = [];
  for (const [key, expected] of Object.entries(trace.boards)) {
    const observed = receipt.boards?.[key];
    if (observed?.id !== expected.id || observed.title !== expected.title || observed.visible !== true) {
      errors.push(`画板 ${key} 缺失、改名或隐藏`);
      continue;
    }
    for (const [id, text] of Object.entries(expected.texts)) {
      const actual = observed.texts?.[id];
      if (actual?.text !== text || actual?.visible !== true) {
        errors.push(`画板 ${key} 的文字 ${id} 缺失、隐藏或与记录不一致`);
      }
    }

    const expectedLinks = new Map(Object.entries(trace.actions)
      .filter(([, action]) => action.from === key)
      .map(([name, action]) => [action.id, { name, destinationId: trace.boards[action.to].id }]));
    for (const link of observed.links ?? []) {
      const expectedLink = expectedLinks.get(link.id);
      if (!expectedLink) {
        errors.push(`画板 ${key} 出现未记录的跳转 ${link.id}`);
        continue;
      }
      expectedLinks.delete(link.id);
      const edge = link.interactions?.[0];
      if (link.visible !== true || link.interactions?.length !== 1 || edge?.trigger !== 'click' ||
          edge.type !== 'navigate-to' || edge.destinationId !== expectedLink.destinationId) {
        errors.push(`画板 ${key} 的动作 ${expectedLink.name} 不可见或跳转异常`);
      }
    }
    for (const { name } of expectedLinks.values()) errors.push(`画板 ${key} 缺少动作 ${name}`);
  }
  for (const scenario of trace.scenarios) {
    const flow = scenario.flowName ?? scenario.flowId;
    if (receipt.flowStarts?.[flow] !== trace.boards[scenario.start].id) {
      errors.push(`场景 ${scenario.id} 的 Penpot 演示入口缺失或起点不一致`);
    }
  }
  ensure(!errors.length, errors.join('\n'));
  return { structure: 'verified', playback: 'pending', scenarios: trace.scenarios.map(({ id }) => id) };
}

function impact(trace, ids, changed) {
  for (const id of changed) ensure(ids.has(id), `BMAD 工单没有需求 ${id}`);
  const scenarios = trace.scenarios.filter(scenario => scenario.requires.some(id => changed.includes(id)));
  const actions = [...new Set(scenarios.flatMap(scenario => scenario.path))];
  return {
    requirements: changed,
    unmapped: changed.filter(id => !scenarios.some(scenario => scenario.requires.includes(id))),
    scenarios: scenarios.map(({ id }) => id),
    boards: [...new Set([
      ...scenarios.map(scenario => scenario.start),
      ...actions.map(action => trace.actions[action].to),
    ])],
    actions,
  };
}

try {
  const [command, ticketPath, tracePath, ...args] = process.argv.slice(2);
  ensure(ticketPath && ((command === 'revision' && !tracePath) || (tracePath && (
    (command === 'verify' && args.length === 1) ||
    (command === 'inspect' && args.length === 0) ||
    (command === 'impact' && args.length > 0)
  ))), '用法：node prototype/trace.mjs revision <BMAD 工单> 或 <inspect|verify|impact> <BMAD 工单> <关联记录> [Penpot 读回文件或需求编号]');
  const { ids, revision } = ticketSpec(readFileSync(ticketPath, 'utf8'));
  if (command === 'revision') {
    console.log(revision);
  } else {
    const trace = JSON.parse(readFileSync(tracePath, 'utf8'));
    validate(trace, ids);
    if (command === 'inspect') {
      const { target, boards, specRevision } = trace;
      const flowRefs = trace.scenarios.map(({ flowName, flowId }) => flowName != null
        ? { field: 'name', value: flowName }
        : { field: 'id', value: flowId });
      process.stdout.write(`return (${inspectPrototype.toString()})(penpot, ${JSON.stringify({ target, boards, specRevision, flowRefs })});\n`);
    } else {
      if (command === 'verify') ensure(trace.specRevision === revision, '关联记录的规格版本与当前 BMAD 工单不一致');
      const result = command === 'verify'
        ? verify(trace, JSON.parse(readFileSync(args[0], 'utf8')))
        : impact(trace, ids, [...new Set(args)]);
      console.log(JSON.stringify(result, null, 2));
    }
  }
} catch (error) {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
}
