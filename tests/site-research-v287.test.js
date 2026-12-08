'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers');
const app = loadApp();
const KEYS = ['warfarin', 'doac', 'digoxin', 'lithium'];
const hits = t => app.CARE_PLAN_KNOWLEDGE.filter(r => KEYS.includes(r.key) && r.re.test(t)).map(r => r.key).join();

test('v287 rows trigger on their own drug only', () => {
  [['ワーファリン内服中', 'warfarin'], ['アピキサバンを内服', 'doac'], ['ジゴキシン内服', 'digoxin'], ['炭酸リチウム内服', 'lithium']]
    .forEach(([t, k]) => assert.strictEqual(hits(t), k, t));
  ['リチウムイオン電池の補聴器', '高血圧症', '特になし'].forEach(t => assert.strictEqual(hits(t), '', t));
});

test('v287 rows carry sources and bridges form paths', () => {
  const rows = app.CARE_PLAN_KNOWLEDGE.filter(r => KEYS.includes(r.key));
  assert.strictEqual(rows.length, KEYS.length);
  assert.ok(rows.every(r => r.source.length && r.scope && r.op.length && r.tp.length && r.ep.length));
  const has = (a, b) => app.RM_BRIDGE_RULES.some(r => r.s.test(a) && r.t.test(b));
  assert.ok(has('脱水', 'リチウム中毒') && has('リチウム中毒', 'ふらつき'));
  assert.ok(has('低カリウム血症', 'ジギタリス中毒') && has('ジギタリス中毒', '不整脈'));
});
