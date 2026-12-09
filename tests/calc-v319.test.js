'use strict';
// v.319 Numeric calculation: BMI, energy intake vs requirement (estimate), urine per kg, oxygen-carrying capacity
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers');
const app = loadApp();
const cp = cards => ({ items: cards.map(([text, ts], i) => ({ id: 'c' + i, type: 'o', text, timestamp: ts, hendersonIds: [1, 2, 3] })) });
const L = { c0: 'O-1', c1: 'O-2', c2: 'O-3', c3: 'O-4' };

test('BMI と、提供量×摂取率による摂取エネルギーの推定、必要量との比較', () => {
  const t = app.calcSentences(cp([['身長150cm、体重45kg', '入院時'], ['食事：常食 1,600kcal', '術後2日目'], ['昼食5割、夕食5割摂取', '術後2日目']]), 2, L).join('');
  assert.match(t, /BMIを計算すると約20で、普通体重にあたる/);
  assert.match(t, /1日分を見積もると約800kcalとなり、提供量の約50%にとどまる（推定値）/);
  assert.match(t, /約1130〜1350kcalで、約330kcal以上不足している可能性がある/);
});

test('材料がなければ計算しない（推定の数字を作らない）', () => {
  assert.deepEqual(app.calcSentences(cp([['昼食5割摂取', '入院2日目']]), 2, L), []);
});

test('酸素運搬：SpO2 が保たれていても Hb が低ければ、運べる酸素の量の低下として書く。程度で言い方を変える', () => {
  const low = app.calcSentences(cp([['SpO2 97%', '入院2日目'], ['Hb 8.4g/dL', '入院2日目']]), 1, L).join('');
  assert.match(low, /SpO2は97%（O-1）と酸素の取り込みは保たれているが、Hbは8.4g\/dL（O-2）と基準（男性13g\/dL）より低いため、血液が全身に運べる酸素の量は少なくなっていると考える/);
  const mild = app.calcSentences(cp([['Hb 12.1g/dL', '入院2日目']]), 1, L).join('');
  assert.match(mild, /やや少なくなっている可能性がある/);
});

test('尿量を体重あたりの時間量にして目安と比べる', () => {
  const t = app.calcSentences(cp([['体重50kg', '入院時'], ['尿量 500mL/日', '入院2日目']]), 3, L).join('');
  assert.match(t, /体重1kgあたり約0\.42mL\/時である。目安の0\.5mL\/kg\/時を下回っており/);
});
