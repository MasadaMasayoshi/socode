'use strict';
// v.285 rows: febrile neutropenia, hypercalcemia, GI bleeding, hepatic encephalopathy, financial hardship.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./app-helpers');
const app = loadApp();
const KEYS = ['febrile-neutropenia', 'hypercalcemia', 'gi-bleeding', 'hepatic-encephalopathy', 'financial-hardship'];
const rowsFor = t => Array.from(app.CARE_PLAN_KNOWLEDGE).filter(r => KEYS.includes(r.key) && r.re.test(t)).map(r => r.key);

test('rows carry metadata and match only their own topic', () => {
  const rows = Array.from(app.CARE_PLAN_KNOWLEDGE).filter(r => KEYS.includes(r.key));
  assert.equal(rows.length, 5);
  rows.forEach(r => assert.ok(r.scope && r.source.length && r.edition && r.checked && r.next && r.op.length && r.tp.length && r.ep.length, r.key));
  assert.deepEqual(rowsFor('好中球減少を認める'), ['febrile-neutropenia']);
  assert.deepEqual(rowsFor('高Ca血症'), ['hypercalcemia']);
  assert.deepEqual(rowsFor('黒色便あり'), ['gi-bleeding']);
  assert.deepEqual(rowsFor('肝性脳症の既往'), ['hepatic-encephalopathy']);
  assert.deepEqual(rowsFor('医療費が心配と話す'), ['financial-hardship']);
  ['好中球 4000', '血清Ca 9.2', '便の色は普通', '肝機能は正常', '医療保険に加入'].forEach(t => assert.deepEqual(rowsFor(t), [], t));
});

test('relation chains', () => {
  const rules = Array.from(app.RM_BRIDGE_RULES);
  const has = (s, t) => rules.some(r => r.s.test(s) && r.t.test(t));
  assert.ok(has('発熱性好中球減少症', '敗血症'));
  assert.ok(has('骨転移', '高カルシウム血症'));
  assert.ok(has('高Ca血症', '脱水'));
  assert.ok(has('NSAIDsの内服', '消化管出血'));
  assert.ok(has('消化管出血', '貧血'));
  assert.ok(has('消化管出血', '肝性脳症'));
  assert.ok(has('肝性脳症', '転倒'));
  assert.ok(has('経済的な不安', '受診の中断'));
  assert.ok(!has('吐血なし', '貧血'));
  assert.ok(!has('抗凝固薬は中止', '下血'));
});
