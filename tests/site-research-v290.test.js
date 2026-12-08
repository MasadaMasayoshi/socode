'use strict';
// v.290: drug-class rows (diuretic, systemic corticosteroid, antipsychotic).
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./app-helpers');
const app = loadApp();
const KEYS = ['corticosteroid', 'loop-diuretic', 'antipsychotic'];
const hit = t => app.CARE_PLAN_KNOWLEDGE.filter(r => KEYS.includes(r.key) && r.re.test(t)).map(r => r.key);

test('each row has a source, scope, review dates and OP/TP/EP', () => {
  KEYS.forEach(k => {
    const r = app.CARE_PLAN_KNOWLEDGE.filter(x => x.key === k);
    assert.equal(r.length, 1, k);
    assert.ok(r[0].source.length && r[0].scope && r[0].checked && r[0].next && r[0].op.length && r[0].tp.length && r[0].ep.length, k);
  });
});

test('triggers follow the drug class and skip look-alikes', () => {
  [['プレドニゾロン内服', 'corticosteroid'], ['フロセミド内服', 'loop-diuretic'], ['クエチアピン内服', 'antipsychotic']].forEach(([t, k]) => assert.ok(hit(t).includes(k), t));
  ['ステロイド外用薬', '吸入ステロイド', '抗利尿ホルモン', '抗不安薬', '特になし'].forEach(t => assert.deepEqual(Array.from(hit(t)), [], t));
});

test('chains connect drug, effect and consequence', () => {
  const find = (s, t) => app.RM_BRIDGE_RULES.some(r => r.s.test(s) && r.t.test(t));
  assert.ok(find('利尿薬', '低カリウム血症') && find('低カリウム血症', '不整脈'));
  assert.ok(find('プレドニゾロンの自己中止', '副腎不全'));
  assert.ok(find('抗精神病薬', '過鎮静') && find('過鎮静', '誤嚥性肺炎'));
});
