'use strict';
const test = require('node:test');
const assert = require('node:assert');
const app = require('./app-helpers').loadApp();

test('v.284 注意機構：否定は語のすぐ後ろだけ（「痛くて夜は眠れなかった」は痛み・睡眠の問題がある記録）', () => {
  const f = app.ctxFact('「痛くて夜は眠れなかった」');
  assert.ok(f.abnormal.has('pain') && f.abnormal.has('sleep'));
  const g = app.ctxFact('睡眠：7時間。眠剤の使用なく、寝つき良好。');
  assert.ok(!g.abnormal.has('sleep'));
  assert.ok(app.ctxFact('疼痛なし').negated.has('pain'));
});

test('v.284 看護問題の患者固有の要因：せん妄に高齢・疼痛・睡眠の記録が選ばれ、良い睡眠の記録は選ばれない', () => {
  const src = ['氏名：K氏 78歳 女性', '「痛くて夜は眠れなかった」', '「眠れました」', '疼痛なし', 'SpO2 98%'];
  const f = app.ctxFactorsFor('急性混乱リスク状態（術後せん妄）', src, 4);
  const txt = JSON.stringify(f);
  assert.match(txt, /高齢/); assert.match(txt, /疼痛/); assert.match(txt, /睡眠/);
  assert.ok(!/眠れました|疼痛なし|SpO2/.test(txt));
});

test('v.284 変化：同じ条件の値どうしを比べ、小さな差は変化と言わない', () => {
  const it = (id, ts, text) => ({ id, timestamp: ts, text, type: 'o' });
  const t = app.ctxTrends([it('a', '術後1日目', 'NRS 6/10(動作時)、NRS 2/10(安静時)'), it('b', '術後3日目', 'NRS 3/10(動作時)'), it('c', '術後1日目', 'SpO2 97%'), it('d', '術後3日目', 'SpO2 98%')]);
  assert.strictEqual(t.length, 1);
  assert.match(t[0].sentence, /動作時のNRSは術後1日目の6から術後3日目の3へ/);
  assert.match(t[0].sentence, /痛みは軽くなっている/);
});

test('v.284 注意：問いに関連の強い記録を選ぶ（否定された記録や無関係な記録は選ばない）', () => {
  const pick = app.ctxPickFact('下肢の腫脹・痛み・左右差', ['SpO2 98%(室内気)、呼吸音清明', '右下肢の腫脹あり、左右差あり', '下肢の腫脹なし']);
  assert.strictEqual(pick, '右下肢の腫脹あり、左右差あり');
});
