'use strict';
// v.323 The background of the patient's words, and life before admission compared with the body now
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers');
const app = loadApp();
const cp = cards => ({ items: cards.map(([type, text, ts, needs], i) => ({ id: 'c' + i, type, text, timestamp: ts, hendersonIds: needs })) });
const L = { c0: 'S-1', c1: 'O-1', c2: 'O-2', c3: 'O-3' };

test('発言の背景：本人の言葉を、記録された背景（独居・入院前の自立）と合わせて読み、可能性として書く', () => {
  const c = cp([['s', '「トイレぐらい自分で行ける。人の世話にはなりたくない」', '術後2日目', [8]], ['o', '独居', '入院前', [9]], ['o', '入院前は日常生活動作は自立していた', '入院前', [8]]]);
  const t = app.lifeQuoteSentences(c, 8, L).join('');
  assert.match(t, /^「トイレぐらい自分で行ける。人の世話にはなりたくない」（S-1）という言葉は、独居であること（O-1）、入院前は日常生活動作は自立していたこと（O-2）と合わせて考えると、/);
  assert.match(t, /可能性がある/);
});

test('本人の言葉でないもの（O記録・医師の言葉・見当識の乱れ）は背景づけしない', () => {
  const bg = ['o', '独居', '入院前', [9]];
  assert.equal(app.lifeQuoteSentences(cp([['o', '「自分で行ける」と話す', '術後2日目', [8]], bg]), 8, L).length, 0);
  assert.equal(app.lifeQuoteSentences(cp([['s', '「ここはどこ?家に帰りたい」', '術後1日目', [8]], ['o', '畑仕事をしていた', '入院前', [9]]]), 8, L).length, 0);
  assert.equal(app.lifeQuoteSentences(cp([['s', '「家にも体重計はある」', '入院3日目', [2]], bg]), 2, L).length, 0);
});

test('背景が記録にないときは、発言の意味を推測しない', () => {
  assert.equal(app.lifeQuoteSentences(cp([['s', '「迷惑かけてすまんね」', '入院2日目', [10]]]), 10, L).length, 0);
});

test('入院前の生活の場と今の体を比べ、自宅で新たな危険になることを書く（欲求9のみ）', () => {
  const c = cp([['o', '自宅は2階建てで寝室は2階', '入院前', [9]], ['o', '歩行器で病棟内歩行、ふらつきあり', '術後7日目', [4, 9]]]);
  const t = app.lifeCompare(c, 9, { c0: 'O-1', c1: 'O-2' });
  assert.match(t, /^入院前の生活の場は自宅は2階建てで寝室は2階（O-1）であり、現在は歩行器で病棟内歩行（O-2）である。/);
  assert.match(t, /階段の昇り降りが新たな危険になる可能性がある/);
  assert.match(t, /それだけで自宅で安全に暮らせるとは言えない/);
  assert.equal(app.lifeCompare(c, 4, {}), '');
});
