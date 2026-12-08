'use strict';
// v.284 rows: hypokalemia, hypoglycemia, anaphylaxis.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./app-helpers');
const app = loadApp();
const KEYS = ['hypokalemia', 'hypoglycemia', 'anaphylaxis'];
const rowsFor = t => Array.from(app.CARE_PLAN_KNOWLEDGE).filter(r => KEYS.includes(r.key) && r.re.test(t)).map(r => r.key);

test('rows carry metadata and match only their own topic', () => {
  const rows = Array.from(app.CARE_PLAN_KNOWLEDGE).filter(r => KEYS.includes(r.key));
  assert.equal(rows.length, 3);
  rows.forEach(r => assert.ok(r.scope && r.source.length && r.edition && r.checked && r.next && r.op.length && r.tp.length && r.ep.length, r.key));
  assert.deepEqual(rowsFor('低K血症'), ['hypokalemia']);
  assert.deepEqual(rowsFor('夜間に低血糖'), ['hypoglycemia']);
  assert.deepEqual(rowsFor('アナフィラキシーの既往'), ['anaphylaxis']);
  ['血清K 4.0', '血糖 110', '食物アレルギーなし'].forEach(t => assert.deepEqual(rowsFor(t), [], t));
});

test('relation chains', () => {
  const has = (s, t) => Array.from(app.RM_BRIDGE_RULES).some(r => r.s.test(s) && r.t.test(t));
  assert.ok(has('フロセミドの内服', '低カリウム血症'));
  assert.ok(has('低カリウム血症', '不整脈'));
  assert.ok(has('低血糖', '転倒'));
  assert.ok(has('アナフィラキシー', '血圧低下'));
  assert.ok(!has('下痢なし', '低カリウム血症'));
});
