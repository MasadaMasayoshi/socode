const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers.js');
const app = loadApp();
const keys = t => app.CARE_PLAN_KNOWLEDGE.filter(r => r.re.test(t)).map(r => r.key);

test('v.303 rows carry scope, sources and review dates; each point matches its own check words', () => {
  assert.strictEqual(app.CPK_ROWS_303.length, 4);
  app.CPK_ROWS_303.forEach(r => {
    assert.ok(r.scope && r.source.length && r.checked && r.next, r.key);
    ['op', 'tp', 'ep'].forEach(s => r[s].forEach(([text, has]) => assert.ok(has.test(text), `${r.key}: ${text}`)));
    ['特になし', '問題なし'].forEach(t => assert.ok(!r.re.test(t)));
  });
});

test('v.303 triggers skip negated and unrelated records', () => {
  [['抗精神病薬を増量した', 'neuroleptic-malignant'], ['悪性症候群の疑い', 'neuroleptic-malignant'], ['人工呼吸器を装着中', 'mechanical-ventilation'], ['挿管下で管理', 'mechanical-ventilation'],
    ['上部消化管内視鏡を予定', 'gi-endoscopy'], ['大腸カメラを受ける', 'gi-endoscopy'], ['肝生検を実施', 'liver-biopsy']]
    .forEach(([t, k]) => assert.ok(keys(t).includes(k), t));
  [['抗精神病薬を内服', 'neuroleptic-malignant'], ['悪性症候群は否定', 'neuroleptic-malignant'], ['非侵襲的人工呼吸器を使用', 'mechanical-ventilation'], ['人工呼吸器は希望しない', 'mechanical-ventilation'],
    ['膀胱鏡検査を予定', 'gi-endoscopy'], ['胃内視鏡の歴あり', 'gi-endoscopy'], ['腎生検を実施', 'liver-biopsy'], ['肝生検は中止', 'liver-biopsy']]
    .forEach(([t, k]) => assert.ok(!keys(t).includes(k), t));
});

test('v.303 bridges are conditional chains', () => {
  const hit = (a, b) => app.RM_BRIDGE_RULES.some(r => r.s.test(a) && r.t.test(b));
  [['抗精神病薬の増量', '悪性症候群'], ['悪性症候群', '嚥下障害'], ['気管挿管', '人工呼吸器関連肺炎'], ['鎮静下の内視鏡', '呼吸抑制'], ['肝生検', '腹腔内出血']]
    .forEach(([a, b]) => assert.ok(hit(a, b), `${a}>${b}`));
  assert.ok(!hit('肝生検の歴', '腹腔内出血'));
});
