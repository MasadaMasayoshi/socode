'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers.js');
const app = loadApp();
const keys = t => app.CARE_PLAN_KNOWLEDGE.filter(r => r.re.test(t)).map(r => r.key);

test('v.307 rows carry scope, sources and review dates; each point matches its own check words', () => {
  assert.strictEqual(app.CPK_ROWS_307.length, 3);
  app.CPK_ROWS_307.forEach(r => {
    assert.ok(r.scope && r.source.length && r.checked && r.next, r.key);
    ['op', 'tp', 'ep'].forEach(s => r[s].forEach(([text, has]) => assert.ok(has.test(text), `${r.key}: ${text}`)));
    ['特になし', '問題なし'].forEach(t => assert.ok(!r.re.test(t)));
  });
});

test('v.307 triggers skip negated and unrelated records', () => {
  [['細菌性髄膜炎で入院', 'bacterial-meningitis'], ['テオフィリン徐放錠を内服', 'theophylline'], ['フェニトイン内服中', 'phenytoin']]
    .forEach(([t, k]) => assert.ok(keys(t).includes(k), t));
  [['細菌性髄膜炎は否定', 'bacterial-meningitis'], ['無菌性髄膜炎', 'bacterial-meningitis'], ['ホスフェニトインを投与', 'phenytoin']]
    .forEach(([t, k]) => assert.ok(!keys(t).includes(k), t));
});

test('v.307 bridges are conditional chains', () => {
  const hit = (a, b) => app.RM_BRIDGE_RULES.some(r => r.s.test(a) && r.t.test(b));
  [['中耳炎', '細菌性髄膜炎'], ['細菌性髄膜炎', 'けいれん'], ['テオフィリン内服', '頻脈'], ['フェニトイン内服', '眼振'], ['抗てんかん薬の中断', 'てんかん発作']]
    .forEach(([a, b]) => assert.ok(hit(a, b), `${a}>${b}`));
});
