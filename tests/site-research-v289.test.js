const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers.js');
const app = loadApp();
const keys = t => Array.from(app.CARE_PLAN_KNOWLEDGE).filter(r => r.re.test(t)).map(r => r.key);

test('v.289 rows are unique and carry source, scope, review dates and OP/TP/EP', () => {
  ['blood-transfusion', 'enteral-tube', 'central-line'].forEach(k => {
    const found = Array.from(app.CARE_PLAN_KNOWLEDGE).filter(r => r.key === k);
    assert.strictEqual(found.length, 1, k);
    const r = found[0];
    assert.ok(r.source.length && r.scope && r.edition && r.checked && r.next, k);
    assert.ok(r.op.length && r.tp.length && r.ep.length, k);
    ['', '特になし', '問題なし'].forEach(t => assert.ok(!r.re.test(t), k));
  });
});

test('v.289 triggers stay out of neighbouring concepts', () => {
  assert.ok(keys('赤血球製剤の輸血を実施').includes('blood-transfusion'));
  assert.ok(!keys('輸血歴なし').includes('blood-transfusion'));
  assert.ok(keys('胃ろうから経管栄養').includes('enteral-tube'));
  assert.ok(!keys('PEG-IFNを投与').includes('enteral-tube'));
  assert.ok(keys('CVカテーテル挿入中').includes('central-line'));
  assert.ok(!keys('中心静脈圧を測定').includes('central-line'));
  assert.ok(!keys('急性腎盂腎炎').includes('nephritis'), 'pyelonephritis is not lupus nephritis');
  assert.ok(keys('ループス腎炎').includes('nephritis'));
});

test('v.289 relation bridges', () => {
  const has = (a, b) => Array.from(app.RM_BRIDGE_RULES).some(r => r.s.test(a) && r.t.test(b));
  [['栄養チューブの抜けかけ', '誤嚥'], ['胃瘻の交換', '腹膜炎'], ['中心静脈カテーテル', '血流感染'], ['輸血', '呼吸困難']]
    .forEach(([a, b]) => assert.ok(has(a, b), a + '>' + b));
});
