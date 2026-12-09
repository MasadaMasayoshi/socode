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
