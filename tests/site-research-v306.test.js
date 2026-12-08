'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers.js');
const app = loadApp();
const keys = t => app.CARE_PLAN_KNOWLEDGE.filter(r => r.re.test(t)).map(r => r.key);

test('v.306 rows carry scope, sources and review dates; each point matches its own check words', () => {
  assert.strictEqual(app.CPK_ROWS_306.length, 4);
  app.CPK_ROWS_306.forEach(r => {
    assert.ok(r.scope && r.source.length && r.checked && r.next, r.key);
    ['op', 'tp', 'ep'].forEach(s => r[s].forEach(([text, has]) => assert.ok(has.test(text), `${r.key}: ${text}`)));
    ['特になし', '問題なし'].forEach(t => assert.ok(!r.re.test(t)));
  });
});

test('v.306 triggers skip negated and unrelated records', () => {
  [['頸髄損傷で入院', 'autonomic-dysreflexia'], ['重症筋無力症の治療中', 'myasthenia-gravis'], ['ギラン・バレー症候群と診断', 'guillain-barre'], ['腹膜透析を導入', 'peritoneal-dialysis']]
    .forEach(([t, k]) => assert.ok(keys(t).includes(k), t));
  [['脊髄損傷はない', 'autonomic-dysreflexia'], ['重症筋無力症は否定', 'myasthenia-gravis'], ['GBS陽性の妊婦', 'guillain-barre'], ['腹膜透析は希望しない', 'peritoneal-dialysis'], ['血液透析中', 'peritoneal-dialysis']]
    .forEach(([t, k]) => assert.ok(!keys(t).includes(k), t));
});

test('v.306 bridges are conditional chains', () => {
  const hit = (a, b) => app.RM_BRIDGE_RULES.some(r => r.s.test(a) && r.t.test(b));
  [['頸髄損傷', '自律神経過反射'], ['便秘', '自律神経過反射'], ['自律神経過反射', '血圧上昇'], ['重症筋無力症', '嚥下障害'], ['感染', '筋無力症クリーゼ'], ['ギラン・バレー症候群', '呼吸不全'], ['腹膜透析', '腹膜炎']]
    .forEach(([a, b]) => assert.ok(hit(a, b), `${a}>${b}`));
});
