'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers.js');
const app = loadApp();
const keys = ['dementia', 'delirium', 'hyperkalemia', 'hyponatremia', 'caregiver-burden', 'discharge-difficulty'];
const rowsFor = t => app.CARE_PLAN_KNOWLEDGE.filter(r => r.re.test(t)).map(r => r.key);

test('rows carry source, scope, edition and review dates', () => {
  keys.forEach(k => {
    const r = app.CARE_PLAN_KNOWLEDGE.filter(x => x.key === k);
    assert.strictEqual(r.length, 1, k);
    assert.ok(r[0].source.length && r[0].scope && r[0].edition && r[0].checked && r[0].next && r[0].op.length && r[0].tp.length && r[0].ep.length, k);
  });
});

test('triggers match general terms and not unrelated records', () => {
  assert.ok(rowsFor('アルツハイマー型認知症').includes('dementia'));
  assert.ok(!rowsFor('認知症高齢者の日常生活自立度 Ⅰ').includes('dementia'));
  assert.ok(rowsFor('術後せん妄').includes('delirium'));
  assert.ok(rowsFor('高K血症').includes('hyperkalemia'));
  assert.ok(rowsFor('低Na血症').includes('hyponatremia'));
  assert.ok(rowsFor('老老介護で介護疲れがある').includes('caregiver-burden'));
  assert.ok(rowsFor('一人暮らし').includes('discharge-difficulty'));
  assert.ok(!rowsFor('食事は全量摂取。歩行は自立。').some(k => keys.includes(k)));
});

test('conditional chains connect cause, change and effect', () => {
  const link = (s, t) => app.RM_BRIDGE_RULES.some(r => r.s.test(s) && r.t.test(t));
  assert.ok(link('サイアザイド系利尿薬', '低ナトリウム血症') && link('低ナトリウム血症', '意識の変化'));
  assert.ok(link('腎機能の低下', '高カリウム血症') && link('高カリウム血症', '不整脈'));
  assert.ok(link('夜間の不穏', '介護負担') && link('介護負担', '在宅療養の継続が難しい'));
});
