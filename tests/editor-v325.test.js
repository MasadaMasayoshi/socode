'use strict';
// v.325 Editing the finished assessment text: repeated claims, cut-off quotes, unknown-but-said causes, event clauses
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers');
const app = loadApp();

test('同じ原因→結果を言い直すだけの行は、記録の番号がほかで引かれていれば消す（強い言い方を残す）', () => {
  const lines = ['排便なし（O-7）、腹部膨満（O-4）から便秘があると考える。この患者では、手術や麻酔の影響で腸の動きが落ちていることが関係していると考える。',
    '腸蠕動音は微弱（O-4）。これらを合わせると、手術や麻酔の影響で、腸の動きがまだ戻りきっていないと考える。'];
  const r = app.edTidy(lines);
  assert.equal(r.lines.length, 1);
  assert.match(r.lines[0], /^排便なし（O-7）/);
});

test('ほかで引かれていない記録を含む行は、言い直しでも消さない。反証（ただし）も消さない', () => {
  const a = app.edTidy(['手術や麻酔の影響で腸の動きが落ちていると考える（O-3）。', '腸蠕動音は微弱（O-9）。これらを合わせると、手術や麻酔の影響で腸の動きが落ちていると考える。']);
  assert.equal(a.lines.length, 2);
  const b = app.edTidy(['手術（O-3）の影響で腸の動きが落ちていると考える。', 'ただし、排ガスあり（O-3）と記録されており、麻酔の影響が今も続いているとは言い切れない。']);
  assert.equal(b.lines.length, 2);
});

test('「が関わっているかは記録からはわからない」に、本文で原因として挙げたものを入れない', () => {
  const r = app.edTidy(['加齢（O-1）による食欲の低下が、食事の摂取量に影響していると考える。', '高齢・味が合わないことが関わっているかは記録からはわからない。']);
  assert.equal(r.lines[1], '味が合わないことが関わっているかは記録からはわからない。');
});

test('閉じていない引用（「のみ）の文と、所見のない出来事の句（手術室へ入室、）を外す', () => {
  const r = app.edTidy(['「飲み込みにくい。', '手術室へ入室、腸蠕動音は微弱（O-4）。']);
  assert.equal(r.lines.join('|'), '腸蠕動音は微弱（O-4）。');
});

test('v.331 同じ本人の言葉の解釈は1回（記録を多くつないだ読みを残す）・記録の言い直しだけの行と、同じ「保たれている」の言い直しは消す', () => {
  const r = app.edTidy([
    '「こんなに痛くちゃ動けないし」（S-3）という言葉から、苦痛が本人の行動や休息に影響していると考える。',
    '「こんなに痛くちゃ動けないし」という言葉と、患肢は疼痛のため評価不可という観察（O-13・S-3）がそろっていることから、痛みが日常の動作を直接妨げていると考える。',
    'また、患肢は疼痛のため評価不可（O-13）。',
    '酸素2L投与下でSpO2 95%（O-2）より、酸素化は保たれている。',
    '入院後すぐに酸素投与を開始（O-5）、SpO2 95%（O-2）。これらを合わせると、酸素化は保たれている。'
  ]);
  const t = r.lines.join('\n');
  assert.doesNotMatch(t, /苦痛が本人の行動/);
  assert.match(t, /痛みが日常の動作を直接妨げている/);
  assert.doesNotMatch(t, /^また、患肢は/m);
  assert.equal((t.match(/保たれている/g) || []).length, 1);
});
