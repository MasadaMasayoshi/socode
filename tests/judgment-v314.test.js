'use strict';
// v.314 判断設計書：役割ごとの根拠の選択・選ばなかった理由・段の順の並べ直し・質の物差し（第2版）
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers');
const app = loadApp();

const SRC = '右大腿骨頸部骨折で人工骨頭置換術を施行した。\n入院前は自立していた。\n術後2日目、創部痛があり、動かすと手術したところが痛い。NRS5。\n術後2日目、看護師の見守りでゆっくりと車いすに移乗。\n術後2日目、「歩くと痛いから怖い」と話す。\n術後2日目、体温36.5℃。';
function draft(need) {
  const items = Array.from(app.classifyTextByRules(SRC)).map((c, i) => ({ ...c, id: 'c' + i }));
  const cp = { id: 'p', title: 'A氏', sourceText: SRC, items, carePlans: {}, myAssessments: {}, selectedDiagnosisIds: [], diagnosisCandidates: [] };
  app.buildCarePlansByRules(cp);
  return app.buildFocusDraft(cp, need);
}

test('判断設計書は、根拠を役割ごとに選び、選ばなかった記録には理由を残す', () => {
  const bp = draft(4).focusBlueprint;
  assert.ok(bp && Array.isArray(bp.main) && Array.isArray(bp.rejected));
  const roles = bp.main.concat(bp.support).map(c => c.role);
  assert.equal(new Set(roles).size, roles.length, '同じ役割を2つ選ばない');
  assert.ok(bp.rejected.every(r => r.why));
});

test('並べ直し：解釈のない記録の文は、設計書で選んだ記録だけを残し、段の順（経緯→いま→原因→…→判定）に並べる', () => {
  const units = [
    { text: '術後2日目は体温36.5℃であった（O-9）。', kind: 'now' },
    { text: '以上から、姿勢は満たされていないと判断する。', kind: 'judge' },
    { text: '今回は、人工骨頭置換術を施行した（O-1）。', kind: 'event' },
    { text: '術後2日目はNRS5であった（O-3）。', kind: 'now' }
  ];
  const bp = { mode: 'problem', usedIds: new Set(['a']) };
  const out = app.jdShape(units, bp, { a: 'O-3' }).map(u => u.text);
  assert.deepEqual(out, ['今回は、人工骨頭置換術を施行した（O-1）。', '術後2日目はNRS5であった（O-3）。', '以上から、姿勢は満たされていないと判断する。']);
});

test('質の物差し（第2版）：関連づけは文の数ではなく水準で採点し、正確性は合否で別に見る', () => {
  const list = app.cvQualityScore2('入院1日目はSpO2 90%（O-1）。入院3日目はSpO2 94%（O-2）。', { auditIssues: 1 });
  assert.equal(list.pass, false);
  assert.equal(list.linkLevel, 0);
  const good = app.cvQualityScore2('安静時NRS 2（O-1）、荷重時NRS 6（O-2）。これらを合わせると、痛みが歩行を妨げていると考える。一方で、鎮痛薬で和らいでいる（O-3）。「早く歩きたい」と話していることから、意欲がある。動く前に鎮痛を図る必要がある。');
  assert.equal(good.pass, true);
  assert.ok(good.linkLevel >= 3, String(good.linkLevel));
});
