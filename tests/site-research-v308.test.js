'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers.js');
const app = loadApp();
const keys = t => app.CARE_PLAN_KNOWLEDGE.filter(r => r.re.test(t)).map(r => r.key);

test('v.308 rows carry scope, sources and review dates; each point matches its own check words', () => {
  assert.strictEqual(app.CPK_ROWS_308.length, 3);
  app.CPK_ROWS_308.forEach(r => {
    assert.ok(r.scope && r.source.length && r.checked && r.next, r.key);
    ['op', 'tp', 'ep'].forEach(s => r[s].forEach(([text, has]) => assert.ok(has.test(text), `${r.key}: ${text}`)));
    ['特になし', '問題なし'].forEach(t => assert.ok(!r.re.test(t)));
  });
  assert.strictEqual(new Set(app.CARE_PLAN_KNOWLEDGE.map(r => r.key)).size, app.CARE_PLAN_KNOWLEDGE.length);
});

test('v.308 triggers skip negated records; bridges connect', () => {
  [['介護放棄の疑い', 'elder-abuse-concern'], ['ヤングケアラーの可能性', 'young-carer'], ['アミオダロン内服中', 'amiodarone']]
    .forEach(([t, k]) => assert.ok(keys(t).includes(k), t));
  [['高齢者虐待防止の研修', 'elder-abuse-concern'], ['アミオダロンなし', 'amiodarone']].forEach(([t, k]) => assert.ok(!keys(t).includes(k), t));
  const hit = (a, b) => app.RM_BRIDGE_RULES.some(r => r.s.test(a) && r.t.test(b));
  [['介護疲れ', '介護放棄'], ['アミオダロン内服', '間質性肺炎'], ['間質性肺炎', '呼吸困難'], ['ヤングケアラー', '欠席']]
    .forEach(([a, b]) => assert.ok(hit(a, b), `${a}>${b}`));
});
