'use strict';
// v.312 記録どうしの関係（関連づけ）：条件の違い・本人の言葉と観察の一致・入院前と今・性格からの予測・核の一文・接続語
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers');
const app = loadApp();
const cp = cards => ({ items: cards.map(([type, text, ts, needs], i) => ({ id: 'c' + i, type, text, timestamp: ts, hendersonIds: needs })) });
const L = { c0: 'O-1', c1: 'O-2', c2: 'S-1', c3: 'O-3', c4: 'O-4' };

test('条件の違い：安静時と動作時の痛みの差を、記録を2つ引いて1つの意味にする', () => {
  const r = app.afRelations(cp([['o', '安静時NRS 2。', '術後2日目', [4]], ['o', '歩行時NRS 6。', '術後2日目', [4]]]), 4, L);
  const c = r.relations.find(x => x.type === 'condition');
  assert.ok(c, JSON.stringify(r.relations));
  assert.match(c.text, /安静時のNRSは2だが、動いたときは6に強まる（O-1・O-2）ことから、痛みが動作によって強まっている可能性がある/);
});

test('本人の言葉と観察の一致：同じ欲求で、言葉と所見がそろうときだけ「考える」', () => {
  const r = app.afRelations(cp([['o', '朝食は主食2割摂取。', '入院2日目', [2]], ['o', '妻は面会時に涙ぐんでいた。', '入院2日目', [2]], ['s', '「食欲がない」と話す。', '入院2日目', [2]]]), 2, L);
  const a = r.relations.find(x => x.type === 'agree');
  assert.ok(a);
  assert.match(a.text, /「食欲がない」という言葉と、朝食は主食2割摂取という観察（O-1・S-1）がそろっていることから、食事が十分に摂れていないと考える/);
});

test('入院前と今：住まいの説明や予定の文は比べない', () => {
  const r = app.afRelations(cp([['o', '入院前は自立していた。', '入院前', [6]], ['o', '上衣の更衣は一部介助を要した。', '入院3日目', [6]]]), 6, L);
  const b = r.relations.find(x => x.type === 'before');
  assert.ok(b);
  assert.match(b.text, /^入院前は自立していたが、現在は上衣の更衣は一部介助を要した（O-1・O-2）。/);
  const none = app.afRelations(cp([['o', '入院前：住居 2階建て(階段あり)。', '入院前', [4]], ['o', '車いす移動が安定していたら歩行訓練。', '術後3日目', [4]]]), 4, L);
  assert.ok(!none.relations.some(x => x.type === 'before'));
});

test('性格からの予測は、いちばん関係の深い欲求でだけ述べ、言葉は鉤括弧ごと引く', () => {
  const c = cp([['s', '夫からは「普段は心配性です」と話があった。', '入院時', [10]]]);
  const r10 = app.afRelations(c, 10, L), r14 = app.afRelations(c, 14, L);
  assert.match(r10.relations.find(x => x.type === 'trait').text, /^夫が「普段は心配性です」と話している（O-1）ことから、/);
  assert.ok(!r14.relations.some(x => x.type === 'trait'));
});

test('接続語：話題の違う文を「一方、」でつながない', () => {
  assert.equal(app.natRelation('喫煙歴は20本/日×40年である。', '酸素1Lに減量より、酸素化は保たれている。'), '');
});
