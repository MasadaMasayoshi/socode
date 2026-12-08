'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers');
const app = loadApp();
const KEYS = ['pneumonia', 'pyelonephritis-uti', 'acute-kidney-injury', 'nsaids'];
const hits = t => app.CARE_PLAN_KNOWLEDGE.filter(r => KEYS.includes(r.key) && r.re.test(t)).map(r => r.key).join();

test('v288 rows trigger on their own condition only', () => {
  [['誤嚥性肺炎で入院', 'pneumonia'], ['急性腎盂腎炎', 'pyelonephritis-uti'], ['膀胱炎の治療中', 'pyelonephritis-uti'],
    ['急性腎障害', 'acute-kidney-injury'], ['AKIと診断', 'acute-kidney-injury'], ['ロキソプロフェン内服', 'nsaids']]
    .forEach(([t, k]) => assert.strictEqual(hits(t), k, t));
  ['間質性肺炎', '肺炎球菌ワクチン接種済み', '肺炎予防の口腔ケア', '尿路感染予防', '出血性膀胱炎', 'ロキソプロフェンテープ貼付', 'TAKIさん']
    .forEach(t => assert.strictEqual(hits(t), '', t));
});

test('v288 rows carry sources and bridges form paths', () => {
  const rows = app.CARE_PLAN_KNOWLEDGE.filter(r => KEYS.includes(r.key));
  assert.strictEqual(rows.length, KEYS.length);
  assert.ok(rows.every(r => r.source.length && r.scope && r.op.length && r.tp.length && r.ep.length));
  const has = (a, b) => app.RM_BRIDGE_RULES.some(r => r.s.test(a) && r.t.test(b));
  assert.ok(has('脱水', '急性腎障害') && has('急性腎障害', '高カリウム血症') && has('高カリウム血症', '不整脈'));
  assert.ok(has('腎盂腎炎', '敗血症') && has('肺炎', '低酸素'));
});
