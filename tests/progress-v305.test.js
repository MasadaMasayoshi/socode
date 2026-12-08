'use strict';
// v.305 段階3：経過（改善・悪化・維持）を、充足判定とは別に、事実の変化から判定する
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers');
const app = loadApp();
const cpOf = rows => ({ id: 'p', items: rows.map(([ts, text, n = 4, type = 'o'], k) => ({ id: 'c' + k, type, timestamp: ts, text, hendersonIds: [n] })) });

test('未充足のままでも、制限の解除と動ける範囲の広がりから改善傾向と判定する（痛みが残っていても）', () => {
  const cp = cpOf([
    ['術後1日目 14:45', '本日、PTとともにベッド上でセッティング・SLR・足関節ROMの訓練実施。荷重をかけ、疼痛増強 ペインスケール2→6のため車椅子移乗は中止。'],
    ['術後2日目 10:00', '【昨日疼痛のため車いす移乗拒否し、本日より車椅子移乗しトイレ移動可。】'],
    ['術後2日目 10:30', '端坐位→車いすへ移乗行う。ペインスケール「6」になったと。']
  ]);
  const p = app.afProgress(cp, 4);
  assert.equal(p.value, 'improving');
  assert.deepEqual(p.dims.filter(d => d.dir === 'better').map(d => d.key).sort(), ['mobility', 'restriction']);
  assert.match(app.focusProgressText(p, {}), /^経過をみると、/);
});

test('本人の言葉・目標・訓練の予定の一覧は、できたことの記録として比べない', () => {
  const cp = cpOf([
    ['術後1日目 8:00', '退院目標：杖歩行で自宅退院'],
    ['術後1日目 9:00', '介助で車椅子、起立訓練、杖歩行訓練、階段昇降、床動作訓練'],
    ['術後2日目 9:00', '「早く自分一人でトイレに行けるようになりたい」と話す', 4, 's']
  ]);
  assert.equal(app.afProgress(cp, 4).value, 'unknown');
});

test('条件の違う値（安静時と歩行時のSpO2）は比べず、同じ条件どうしで比べる', () => {
  const cp = cpOf([
    ['入院1日目', 'SpO2 91%', 1], ['入院3日目', '歩行器で病棟トイレまで歩行、SpO2 88%まで低下', 1], ['入院4日目', 'SpO2 95%', 1]
  ]);
  const p = app.afProgress(cp, 1);
  assert.equal(p.value, 'improving');
  assert.deepEqual(p.dims.map(d => [d.name, d.from.val, d.to.val]), [['SpO2', 91, 95]]);
});

test('判定の経過と事実の経過を合わせる：変化なし＋改善→改善、改善＋悪化→混在', () => {
  const f = { value: 'improving', label: '改善傾向', dims: [{ dir: 'better' }] };
  assert.equal(app.afMergeProgress({ value: 'unchanged' }, f).value, 'improving');
  assert.equal(app.afMergeProgress({ value: 'worsening', label: '悪化傾向' }, f).value, 'mixed');
  assert.equal(app.afMergeProgress({ value: 'improving', label: '改善傾向' }, { value: 'unknown', dims: [] }).value, 'improving');
});
