'use strict';
// v.317 Faith with no record is met (owner rule), smoking in 呼吸 only when the lungs are affected, pathway built from atomic facts
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers');
const app = loadApp();
const mk = text => ({ id: 'p', title: 'A氏', sourceText: text, items: Array.from(app.classifyTextByRules(text)).map((c, i) => ({ ...c, id: 'c' + i })), carePlans: {}, myAssessments: {}, selectedDiagnosisIds: [], diagnosisCandidates: [] });

test('信仰の記録がなく、治療と食い違う記録もなければ、信仰は充足と判定する', () => {
  const cp = mk('右大腿骨頸部骨折で人工骨頭置換術を施行した。\n入院前は自立していた。');
  const r = app.ruleSufficiencyFor(cp)[11];
  assert.equal(r.all.verdict, 'met');
  const d = app.buildFocusDraft(cp, 11);
  assert.match(d.focusAnalysis, /治療や療養生活と食い違う信仰・価値観[^。]*の記録もない/);
  assert.match(d.focusAnalysis, /以上から、信仰は概ね満たされていると判断する。/);
});

test('輸血を受けないという記録があれば、記録なしの充足にしない', () => {
  const cp = mk('右大腿骨頸部骨折で人工骨頭置換術を施行した。\n本人は信仰上の理由で輸血を受けないと話している。');
  assert.notEqual((app.ruleSufficiencyFor(cp)[11].all || {}).noRecord, true);
});

test('呼吸：肺に影響する記録がなければ、喫煙の記録は重点アセスメントに出さない', () => {
  const cp = mk('入院前：喫煙歴は20本/日、60歳で禁煙。\n入院2日目、SpO2 97%（室内気）。呼吸苦なし。');
  assert.doesNotMatch(app.buildFocusDraft(cp, 1).focusAnalysis, /喫煙/);
});

test('呼吸は循環も含む：心臓・血管の病気があれば、喫煙歴を心臓・血管への影響として書く', () => {
  const cp = mk('入院前：喫煙歴は20本/日、60歳で禁煙。\n既往：高血圧、陳旧性心筋梗塞。\n入院2日目、SpO2 97%（室内気）。');
  const t = app.buildFocusDraft(cp, 1).focusAnalysis;
  assert.match(t, /喫煙歴[^。]*禁煙後も心臓・血管への影響が残っている可能性があるため、血圧・脈拍や胸部の症状を確かめる必要がある/);
});
