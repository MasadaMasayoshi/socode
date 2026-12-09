'use strict';
// v.311 臨床推論の型を看護計画の問題に広げる：リスク状態の推論・根拠の強さの言い方・不足情報の目的・参考例の形の結論・質の物差し
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers');
const app = loadApp();
const topic = id => app.CR_TOPICS.find(t => t.id === id);
const cp = texts => ({ items: texts.map((t, i) => ({ id: 'c' + i, type: 'o', text: t, timestamp: '入院3日目' })) });

test('リスク状態は危険因子の数で言い方を変える（2つ以上：考えられる／1つ：可能性）', () => {
  const two = app.crAnalyzeTopic(cp(['82歳、女性。', '起立時にふらつきあり。歩行器を使用。']), topic('fall'));
  assert.equal(two.status, 'supported');
  assert.match(app.crNarrative(two, { c0: 'O-1', c1: 'O-2' }).join(''), /転倒・転落を起こすおそれがあると考える/);
  const one = app.crAnalyzeTopic(cp(['ふらつきあり。']), topic('fall'));
  assert.equal(one.status, 'suspected');
  assert.match(app.crNarrative(one, { c0: 'O-1' }).join(''), /を起こす可能性がある/);
});

test('喫煙歴・転倒歴は危険因子として数える', () => {
  const r = app.crAnalyzeTopic(cp(['喫煙歴：20本/日×40年。', '全身麻酔で手術を施行。']), topic('resp'));
  assert.ok(r.supported.some(x => x.label === '喫煙歴'));
});

test('不足情報は、その情報で何を判断できるかまで書く', () => {
  const r = app.crAnalyzeTopic(cp(['82歳。ふらつきあり。']), topic('fall'));
  assert.match(app.crNarrative(r, {}).join(''), /記録にない情報として、住まいの環境[^。]*を確認し、退院後も安全に移動できるかを判断する/);
});

test('「不安定な血糖値」を不安の問題として扱わない', () => {
  assert.equal(topic('anxiety').plan.test('不安定な血糖値のリスク状態'), false);
  assert.ok(topic('anxiety').plan.test('不安（診断・生活の変化に関連）'));
});

test('質の物差し：関連づけ・結論の形が点に表れる', () => {
  const weak = app.cvQualityScore('入院1日目はSpO2 90%（O-1）。入院3日目はSpO2 94%（O-2）。');
  const good = app.cvQualityScore('SpO2は90%から94%へ上がり、酸素も減量された（O-1・O-2）ことから、酸素化は改善していると考えられる。一般に、ガス交換障害とは酸素の取り込みが不十分な状態である。この患者では、肺のうっ血（O-3）が関係していると考えられる。よって、肺のうっ血により、息苦しさがある（ガス交換障害）。観察を続ける必要がある。');
  assert.ok(good.total > weak.total + 15, `${good.total} vs ${weak.total}`);
  assert.ok(weak.parts.selection < good.parts.selection);
});
