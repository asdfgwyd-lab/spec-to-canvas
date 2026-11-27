import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const example = join(root, 'examples/expense-approval');
const ticket = join(example, 'requirements.md');
const read = name => JSON.parse(readFileSync(join(example, name), 'utf8'));
const cli = (...args) => execFileSync(process.execPath, ['prototype/trace.mjs', ...args], {
  cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
});

function withFile(t, name, contents) {
  const dir = mkdtempSync(join(tmpdir(), 'prototype-trace-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, name);
  writeFileSync(path, contents);
  return path;
}

const withJson = (t, name, value) => withFile(t, name, JSON.stringify(value));

const trace = join(example, 'trace.json');
const receipt = join(example, 'simulated-receipt.json');

test('verifies all nine business scenarios, leaving playback pending', () => {
  const result = JSON.parse(cli('verify', ticket, trace, receipt));
  assert.equal(result.structure, 'verified');
  assert.equal(result.playback, 'pending');
  assert.deepEqual(result.scenarios, [
    'RETURN-RESUBMIT', 'NEW-AT-THRESHOLD', 'NEW-BELOW-THRESHOLD',
    'LEGACY-IN-FLIGHT', 'PAYMENT-RETRY', 'UNAUTHORIZED', 'NON-TRAVEL-ABOVE', 'PAYMENT-UNKNOWN',
    'LEGACY-RETURN-RESUBMIT',
  ]);
});

test('a legacy policy change includes an old claim returned and resubmitted', () => {
  const result = JSON.parse(cli('impact', ticket, trace, 'R4'));
  assert.deepEqual(result.scenarios, ['LEGACY-IN-FLIGHT', 'LEGACY-RETURN-RESUBMIT']);
  assert.ok(result.actions.includes('resubmitLegacy'));
  assert.ok(!result.actions.includes('approveToFinance'));
});

test('a rule change selects the three new-order routes and preserves the old-order route', () => {
  const result = JSON.parse(cli('impact', ticket, trace, 'R3'));
  assert.deepEqual(result.scenarios, ['NEW-AT-THRESHOLD', 'NEW-BELOW-THRESHOLD', 'NON-TRAVEL-ABOVE']);
  assert.ok(result.boards.includes('finance'));
  assert.ok(!result.boards.includes('legacyManager'));
  assert.ok(!result.actions.includes('retryPayment'));
});

test('rejects a retry link on a payment with an unknown result', t => {
  const observed = read('simulated-receipt.json');
  observed.boards.unknownPayment.links.push({ id: 'extra-retry', visible: true, interactions: [
    { trigger: 'click', destinationId: 'board-paid' },
  ] });
  assert.throws(() => cli('verify', ticket, trace, withJson(t, 'unknown-payment.json', observed)), /unknownPayment.*extra-retry/);
});

test('catches a changed amount and a link that skips finance', t => {
  const observed = read('simulated-receipt.json');
  observed.boards.manager.texts['amount-manager'].text = '¥2,999';
  observed.boards.manager.links[1].interactions[0].destinationId = 'board-payment';
  assert.throws(() => cli('verify', ticket, trace, withJson(t, 'drift.json', observed)), error => {
    assert.match(error.stderr, /manager.*amount-manager/);
    assert.match(error.stderr, /manager.*approveToFinance/);
    return error.status === 1;
  });
});

test('rejects a newly linked approval action for an unauthorized user', t => {
  const observed = read('simulated-receipt.json');
  observed.boards.forbidden.links.push({ id: 'extra-approve', visible: true, interactions: [
    { trigger: 'click', destinationId: 'board-payment' },
  ] });
  assert.throws(() => cli('verify', ticket, trace, withJson(t, 'unauthorized.json', observed)), /forbidden.*extra-approve/);
});

test('identifies a broken correction route even if each board exists', t => {
  const mapping = read('trace.json');
  mapping.scenarios[0].path = ['submit', 'returnMissingInvoice', 'resubmit'];
  assert.throws(() => cli('verify', ticket, withJson(t, 'trace.json', mapping), receipt), /RETURN-RESUBMIT.*resubmit/);
});

test('a click scenario cannot verify with no checked steps', t => {
  const mapping = read('trace.json');
  const scenario = mapping.scenarios[0];
  scenario.path = [];
  scenario.end = scenario.start;
  assert.throws(() => cli('verify', ticket, withJson(t, 'empty-path.json', mapping), receipt), /RETURN-RESUBMIT.*点击路径/);
});

test('refuses scenario requirements outside the BMAD ticket', t => {
  const mapping = read('trace.json');
  mapping.scenarios[0].requires.push('R99');
  assert.throws(() => cli('impact', ticket, withJson(t, 'trace.json', mapping), 'R2'), /R99/);
});

test('unknown canvas identity cannot produce a verification receipt', t => {
  const observed = read('simulated-receipt.json');
  observed.target.pageId = 'other-page';
  assert.throws(() => cli('verify', ticket, trace, withJson(t, 'wrong-page.json', observed)), /目标.*pageId/);
});

test('an unchanged requirement ID cannot make old evidence pass against a new ticket', t => {
  const updated = readFileSync(ticket, 'utf8').replace('达到 ¥3,000', '达到 ¥4,000');
  const newerTicket = withFile(t, 'requirements.md', updated);
  assert.throws(() => cli('verify', newerTicket, trace, receipt), /规格版本/);
  assert.deepEqual(JSON.parse(cli('impact', newerTicket, trace, 'R3')).scenarios,
    ['NEW-AT-THRESHOLD', 'NEW-BELOW-THRESHOLD', 'NON-TRAVEL-ABOVE']);
});

test('an old inspection receipt cannot verify the new mapping revision', t => {
  const observed = read('simulated-receipt.json');
  observed.specRevision = 'sha256:' + '0'.repeat(64);
  assert.throws(() => cli('verify', ticket, trace, withJson(t, 'old-receipt.json', observed)), /回执.*规格版本/);
});

test('rejects a retargeted Penpot demo flow entry', t => {
  const observed = read('simulated-receipt.json');
  observed.flowStarts = { ...observed.flowStarts, 'flow-legacyManager': 'board-finance' };
  assert.throws(() => cli('verify', ticket, trace, withJson(t, 'bad-flow.json', observed)), /LEGACY-IN-FLIGHT.*起点/);
});

test('verifies real Penpot flows that expose only a name and starting board', async t => {
  const mapping = read('trace.json');
  const observed = read('simulated-receipt.json');
  observed.flowStarts = Object.fromEntries(Object.entries(observed.flowStarts)
    .map(([id, board]) => ['演示 · ' + id, board]));
  for (const item of mapping.scenarios) {
    item.flowName = '演示 · ' + item.flowId;
    delete item.flowId;
  }
  const namedTrace = withJson(t, 'named-trace.json', mapping);
  const namedReceipt = withJson(t, 'named-receipt.json', observed);
  assert.equal(JSON.parse(cli('verify', ticket, namedTrace, namedReceipt)).structure, 'verified');
  const flows = Object.entries(observed.flowStarts).map(([name, id]) => ({ name, startingBoard: { id } }));
  const penpot = { currentFile: { id: observed.target.fileId }, currentPage: {
    id: observed.target.pageId, root: { children: [] }, flows,
  } };
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  const inspect = new AsyncFunction('penpot', cli('inspect', ticket, namedTrace));
  assert.deepEqual((await inspect(penpot)).flowStarts, observed.flowStarts);
  flows.push({ ...flows[0] });
  assert.equal((await inspect(penpot)).flowStarts[flows[0].name], null);
});

test('generated Penpot readback observes nested links and text without canvas writes', async () => {
  const layout = read('simulated-receipt.json');
  const screens = Object.values(layout.boards).map(board => ({
    id: board.id, name: board.title, type: 'board', showInViewMode: board.visible,
    children: [{ id: `layout-${board.id}`, type: 'board', showInViewMode: false, children: [
      ...Object.entries(board.texts).map(([id, item]) => ({ id, type: 'text', characters: item.text, hidden: !item.visible })),
      ...board.links.map(link => ({ id: link.id, type: 'rect', hidden: !link.visible,
        interactions: link.interactions.map(i => ({ trigger: i.trigger, action: { type: i.type ?? 'navigate-to', destination: { id: i.destinationId } } })),
      })),
    ] }],
  }));
  const flows = Object.entries(layout.flowStarts ?? {}).map(([id, boardId]) => ({ id, startingBoard: { id: boardId } }));
  const penpot = Object.freeze({ currentFile: { id: layout.target.fileId },
    currentPage: { id: layout.target.pageId, root: { children: screens }, flows } });
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  const source = cli('inspect', ticket, trace);
  const observed = await new AsyncFunction('penpot', source)(penpot);
  assert.deepEqual(observed, layout);
});

test('readback exposes an untracked URL action without returning its address', async () => {
  const layout = read('simulated-receipt.json');
  const extra = { id: 'extra-url', type: 'rectangle',
    interactions: [{ trigger: 'click', action: { type: 'open-url', url: 'https://example.invalid/' } }] };
  const penpot = { currentFile: { id: layout.target.fileId }, currentPage: { id: layout.target.pageId,
    flows: [], root: { children: [{ type: 'board', id: 'board-forbidden',
      name: layout.boards.forbidden.title, children: [extra] }] } } };
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  const observed = await new AsyncFunction('penpot', cli('inspect', ticket, trace))(penpot);
  assert.deepEqual(observed.boards.forbidden.links, [{ id: 'extra-url', visible: true,
    interactions: [{ type: 'open-url', trigger: 'click', destinationId: null }] }]);
});
