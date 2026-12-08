// v.286: indwelling-catheter row, two reinforced rows and one chain.
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers.js');
const app = loadApp();
const row = k => app.CARE_PLAN_KNOWLEDGE.filter(r => r.key === k);

test('the catheter row is unique, sourced and narrow', () => {
  assert.strictEqual(row('urinary-catheter').length, 1);
  const r = row('urinary-catheter')[0];
  assert.ok(r.source.length === 2 && r.scope && r.checked && r.next && r.op.length && r.tp.length && r.ep.length);
  assert.ok(r.re.test('膀胱留置カテーテル挿入中')); assert.ok(!r.re.test('中心静脈カテーテル')); assert.ok(!r.re.test('特になし'));
});

test('existing dementia and hypokalemia rows are reinforced, not duplicated', () => {
  ['dementia', 'hypokalemia'].forEach(k => assert.strictEqual(row(k).length, 1, k));
  assert.ok(row('dementia')[0].source.some(s => /意思決定支援ガイドライン/.test(s)));
  assert.ok(row('hypokalemia')[0].source.some(s => /平成30年6月/.test(s)));
});

test('catheter -> urinary tract infection -> delirium chains', () => {
  const hit = (a, b) => app.RM_BRIDGE_RULES.some(r => r.s.test(a) && r.t.test(b));
  assert.ok(hit('膀胱留置カテーテル', '尿路感染')); assert.ok(hit('尿路感染', 'せん妄')); assert.ok(!hit('中心静脈カテーテル', '尿路感染'));
});
