'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers.js');
const app = loadApp();
const keys = t => app.CARE_PLAN_KNOWLEDGE.filter(r => r.re.test(t)).map(r => r.key);

test('v.309 rows carry scope, sources and review dates; each point matches its own check words', () => {
  assert.strictEqual(app.CPK_ROWS_309.length, 4);
  app.CPK_ROWS_309.forEach(r => {
    assert.ok(r.scope && r.source.length && r.checked && r.next, r.key);
    ['op', 'tp', 'ep'].forEach(s => r[s].forEach(([text, has]) => assert.ok(has.test(text), `${r.key}: ${text}`)));
    ['特になし', '問題なし'].forEach(t => assert.ok(!r.re.test(t)));
  });
  assert.strictEqual(new Set(app.CARE_PLAN_KNOWLEDGE.map(r => r.key)).size, app.CARE_PLAN_KNOWLEDGE.length);
  assert.ok(keys('PICC留置中').includes('central-line'));
});

test('v.309 triggers skip removal and negative tests; bridges connect', () => {
  [['右下腿ギプス固定中', 'cast-traction'], ['左下腿切断後', 'lower-limb-amputation'], ['腸重積で整復後', 'intussusception'], ['RSウイルス感染で入院', 'rsv-bronchiolitis']]
    .forEach(([t, k]) => assert.ok(keys(t).includes(k), t));
  [['ギプス除去後', 'cast-traction'], ['RSウイルス抗原陰性', 'rsv-bronchiolitis'], ['RSウイルスワクチン接種', 'rsv-bronchiolitis']]
    .forEach(([t, k]) => assert.ok(!keys(t).includes(k), t));
  const hit = (a, b) => app.RM_BRIDGE_RULES.some(r => r.s.test(a) && r.t.test(b));
  [['ギプス固定', 'コンパートメント症候群'], ['コンパートメント症候群', '虚血'], ['下腿切断', '屈曲拘縮'], ['屈曲拘縮', '歩行困難'], ['細気管支炎', '哺乳量の低下'], ['哺乳量の低下', '脱水']]
    .forEach(([a, b]) => assert.ok(hit(a, b), `${a}>${b}`));
});
