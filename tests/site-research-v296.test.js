const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers.js');
const app = loadApp();
const keys = t => app.CARE_PLAN_KNOWLEDGE.filter(r => r.re.test(t)).map(r => r.key);

test('v.296 rows carry scope, sources and review dates; each point matches its own check words', () => {
  assert.strictEqual(app.CPK_ROWS_296.length, 4);
  app.CPK_ROWS_296.forEach(r => {
    assert.ok(r.scope && r.source.length && r.checked && r.next, r.key);
    ['op', 'tp', 'ep'].forEach(s => r[s].forEach(([text, has]) => assert.ok(has.test(text), `${r.key}: ${text}`)));
    ['特になし', '問題なし'].forEach(t => assert.ok(!r.re.test(t)));
  });
  assert.ok(keys('出血性ショックの疑い').includes('shock'));
  assert.ok(!keys('告知にショックを受けた様子').includes('shock'));
  assert.ok(!keys('ショック状態ではない').includes('shock'));
  assert.ok(keys('餅を喉に詰まらせたことがある').includes('choking'));
  assert.ok(keys('窒息のリスクがある').includes('choking'));
  assert.ok(!keys('鼻が詰まる').includes('choking'));
  assert.ok(keys('偶発性低体温症で搬送').includes('accidental-hypothermia'));
  assert.ok(!keys('新生児の低体温症').includes('accidental-hypothermia'));
  assert.ok(!keys('低体温療法中').includes('accidental-hypothermia'));
  assert.ok(keys('ニボルマブ投与後3か月').includes('immune-checkpoint'));
});

test('v.296 bridge rules', () => {
  const find = (s, t) => app.RM_BRIDGE_RULES.some(r => r.s.test(s) && r.t.test(t));
  assert.ok(find('出血性ショック', '尿量の減少'));
  assert.ok(find('気道異物', '窒息'));
  assert.ok(find('偶発性低体温症', '不整脈'));
  assert.ok(find('ペムブロリズマブ投与', '間質性肺炎'));
});
