'use strict';
// v.327: renin-angiotensin inhibitors, statins, nitrates, pregnancy loss, designated-disease subsidy.
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers.js');
const app = loadApp();
const keys = t => app.CARE_PLAN_KNOWLEDGE.filter(r => r.re.test(t)).map(r => r.key);

test('v.327 rows carry scope, sources and review dates; each point matches its own check words; keys stay unique', () => {
  assert.strictEqual(app.CPK_ROWS_327.length, 5);
  app.CPK_ROWS_327.forEach(r => {
    assert.ok(r.scope && r.source.length && r.checked && r.next, r.key);
    ['op', 'tp', 'ep'].forEach(s => r[s].forEach(([text, has]) => {
      assert.ok(has.test(text), `${r.key}: ${text}`);
      assert.doesNotMatch(text, /もらう|もらい|もらっ/, r.key);
    }));
    ['特になし', '問題なし'].forEach(t => assert.ok(!r.re.test(t), `${r.key}: ${t}`));
  });
  assert.strictEqual(new Set(app.CARE_PLAN_KNOWLEDGE.map(r => r.key)).size, app.CARE_PLAN_KNOWLEDGE.length);
});

test('v.327 triggers fire on records and skip negations and look-alike words', () => {
  [['エナラプリル内服中', 'ras-inhibitor'], ['ARBを服用', 'ras-inhibitor'], ['アトルバスタチン内服', 'statin'], ['ロスバスタチン錠', 'statin'], ['ニトロペン舌下錠を携帯', 'nitrate'], ['死産後は眠れないと話す', 'pregnancy-loss'], ['流産を2回経験', 'pregnancy-loss'], ['指定難病の受給者証あり', 'designated-disease-subsidy']]
    .forEach(([t, k]) => assert.ok(keys(t).includes(k), t));
  [['シスタチンC 1.2', 'statin'], ['ニスタチン含嗽', 'statin'], ['ソマトスタチンアナログ', 'statin'], ['ACE阻害薬の内服なし', 'ras-inhibitor'], ['切迫流産で入院', 'pregnancy-loss'], ['流産・死産歴なし', 'pregnancy-loss'], ['流産0回', 'pregnancy-loss'], ['イソソルビド内服', 'nitrate']]
    .forEach(([t, k]) => assert.ok(!keys(t).includes(k), t));
});

test('v.327 bridges connect', () => {
  const hit = (a, b) => app.RM_BRIDGE_RULES.some(r => r.s.test(a) && r.t.test(b));
  [['エナラプリル', '高カリウム血症'], ['高カリウム血症', '不整脈'], ['アトルバスタチン', '横紋筋融解症'], ['横紋筋融解症', '急性腎障害'], ['ニトログリセリン', '血圧低下'], ['血圧低下', '転倒'], ['死産', '不眠']]
    .forEach(([a, b]) => assert.ok(hit(a, b), `${a}>${b}`));
});
