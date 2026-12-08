'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers.js');
const app = loadApp();
const keys = t => app.CARE_PLAN_KNOWLEDGE.filter(r => r.re.test(t)).map(r => r.key);

test('v.305 rows carry scope, sources and review dates; each point matches its own check words', () => {
  assert.strictEqual(app.CPK_ROWS_305.length, 4);
  app.CPK_ROWS_305.forEach(r => {
    assert.ok(r.scope && r.source.length && r.checked && r.next, r.key);
    ['op', 'tp', 'ep'].forEach(s => r[s].forEach(([text, has]) => assert.ok(has.test(text), `${r.key}: ${text}`)));
    ['特になし', '問題なし'].forEach(t => assert.ok(!r.re.test(t)));
  });
});

test('v.305 triggers skip negated and unrelated records', () => {
  [['妊娠高血圧腎症で入院', 'hypertensive-pregnancy'], ['右尿管結石', 'urolithiasis'], ['腰椎圧迫骨折で入院', 'vertebral-compression-fracture'], ['トイレで失神した', 'syncope']]
    .forEach(([t, k]) => assert.ok(keys(t).includes(k), t));
  [['妊娠高血圧症候群はなし', 'hypertensive-pregnancy'], ['胆石症', 'urolithiasis'], ['陳旧性圧迫骨折', 'vertebral-compression-fracture'], ['失神は認めず', 'syncope'], ['熱失神', 'syncope']]
    .forEach(([t, k]) => assert.ok(!keys(t).includes(k), t));
  assert.ok(!keys('妊娠高血圧腎症で入院').includes('hypertension'));
  assert.ok(keys('高血圧症の既往').includes('hypertension'));
});

test('v.305 bridges are conditional chains', () => {
  const hit = (a, b) => app.RM_BRIDGE_RULES.some(r => r.s.test(a) && r.t.test(b));
  [['妊娠高血圧腎症', '子癇'], ['尿管結石', '腎盂腎炎'], ['腰椎圧迫骨折', '離床困難'], ['起立性低血圧', '失神'], ['失神', '転倒']]
    .forEach(([a, b]) => assert.ok(hit(a, b), `${a}>${b}`));
});
