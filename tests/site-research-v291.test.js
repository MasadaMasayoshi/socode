'use strict';
// v.291: magnesium oxide, methotrexate, oral bisphosphonate, C. difficile infection.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./app-helpers');
const app = loadApp();
const KEYS = ['magnesium-oxide', 'methotrexate', 'oral-bisphosphonate', 'cdiff-infection'];
const hit = t => Array.from(app.CARE_PLAN_KNOWLEDGE).filter(r => KEYS.includes(r.key) && r.re.test(t)).map(r => r.key);

test('each row is unique with source, scope, review dates and OP/TP/EP', () => {
  KEYS.forEach(k => {
    const r = Array.from(app.CARE_PLAN_KNOWLEDGE).filter(x => x.key === k);
    assert.equal(r.length, 1, k);
    assert.ok(r[0].source.length && r[0].scope && r[0].checked && r[0].next && r[0].op.length && r[0].tp.length && r[0].ep.length, k);
  });
});

test('triggers follow drug or confirmed infection and skip look-alikes', () => {
  [['酸化マグネシウム錠を内服', 'magnesium-oxide'], ['リウマトレックス内服中', 'methotrexate'], ['アレンドロン酸を週1回内服', 'oral-bisphosphonate'], ['CDトキシン陽性', 'cdiff-infection']]
    .forEach(([t, k]) => assert.ok(hit(t).includes(k), t));
  ['硫酸マグネシウム点滴', 'CDトキシン陰性', 'CDI陰性', '抗菌薬投与後の下痢', '特になし'].forEach(t => assert.deepEqual(hit(t), [], t));
});

test('chains connect cause, change and consequence', () => {
  const find = (s, t) => Array.from(app.RM_BRIDGE_RULES).some(r => r.s.test(s) && r.t.test(t));
  assert.ok(find('酸化マグネシウム内服', '高マグネシウム血症') && find('高マグネシウム血症', '徐脈'));
  assert.ok(find('メトトレキサート内服', '骨髄抑制'));
  assert.ok(find('アレンドロン酸', '顎骨壊死'));
  assert.ok(find('抗菌薬の投与', '偽膜性腸炎') && find('偽膜性腸炎', '下痢'));
});
