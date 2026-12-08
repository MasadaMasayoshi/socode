'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers.js');
const app = loadApp();
const keys = t => app.CARE_PLAN_KNOWLEDGE.filter(r => r.re.test(t)).map(r => r.key);

test('v.310 rows carry scope, sources and review dates; each point matches its own check words', () => {
  assert.strictEqual(app.CPK_ROWS_310.length, 6);
  app.CPK_ROWS_310.forEach(r => {
    assert.ok(r.scope && r.source.length && r.checked && r.next, r.key);
    ['op', 'tp', 'ep'].forEach(s => r[s].forEach(([text, has]) => assert.ok(has.test(text), `${r.key}: ${text}`)));
    ['特になし', '問題なし'].forEach(t => assert.ok(!r.re.test(t)));
  });
  assert.strictEqual(new Set(app.CARE_PLAN_KNOWLEDGE.map(r => r.key)).size, app.CARE_PLAN_KNOWLEDGE.length);
});

test('v.310 triggers skip negations and topical forms; bridges connect', () => {
  [['副腎不全で補充中', 'adrenal-insufficiency'], ['多発性骨髄腫で入院', 'multiple-myeloma'], ['DICを合併', 'dic'], ['感染性心内膜炎の治療中', 'infective-endocarditis'], ['タクロリムス内服中', 'tacrolimus'], ['メルカゾール開始', 'thiamazole']]
    .forEach(([t, k]) => assert.ok(keys(t).includes(k), t));
  [['副腎不全は否定', 'adrenal-insufficiency'], ['DICスコア2点', 'dic'], ['DICOM画像', 'dic'], ['感染性心内膜炎の予防', 'infective-endocarditis'], ['タクロリムス軟膏を塗布', 'tacrolimus'], ['チアマゾール中止', 'thiamazole']]
    .forEach(([t, k]) => assert.ok(!keys(t).includes(k), t));
  const hit = (a, b) => app.RM_BRIDGE_RULES.some(r => r.s.test(a) && r.t.test(b));
  [['副腎不全', 'ショック'], ['多発性骨髄腫', '脊髄圧迫'], ['脊髄圧迫', '下肢麻痺'], ['敗血症', 'DIC'], ['DIC', '出血'], ['感染性心内膜炎', '脳梗塞'], ['タクロリムス', '腎機能障害'], ['チアマゾール', '無顆粒球症'], ['無顆粒球症', '感染']]
    .forEach(([a, b]) => assert.ok(hit(a, b), `${a}>${b}`));
});
