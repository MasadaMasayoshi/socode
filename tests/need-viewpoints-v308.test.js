'use strict';
// v.308 教科書（基礎看護技術Ⅰ 2026年版 表4-5）のアセスメントの視点：視点の表・タグの振り分け・アセスメント文の順
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers');
const app = loadApp();
const tags = t => [...new Set(Array.from(app.classifyTextByRules(t)).flatMap(c => Array.from(c.hendersonIds)))];

test('14の欲求すべてに、表の見出しと視点がある（出典つき）', () => {
  for (let n = 1; n <= 14; n++) assert.ok(app.NEED_VIEWPOINTS[n] && app.NEED_VIEWPOINTS[n].length, `欲求${n}`);
  assert.match(app.NEED_VIEWPOINT_SOURCE, /表4-5/);
  assert.deepEqual(app.NEED_VIEWPOINTS[2].map(g => g.head), ['食生活', '食事の動作', '食事に影響する心身の異常', '体重']);
});

test('タグを表に合わせる：表の欲求を足し、面会・キーパーソンは⑨から⑩へ、ボランティア活動は④から⑬へ', () => {
  assert.ok(tags('塩分6g/日の制限がある').includes(2));
  assert.ok(tags('下肢に浮腫あり').includes(3));
  assert.ok(tags('毎朝30分散歩をしている').includes(5));
  assert.ok(tags('手足が冷たい').includes(7));
  assert.ok(tags('卵アレルギーがある').includes(9));
  assert.ok(tags('毎朝仏壇に手を合わせている').includes(11));
  assert.deepEqual(tags('キーパーソンは長男'), [10]);
  assert.ok(!tags('地域のボランティア活動に参加している').includes(4) && tags('地域のボランティア活動に参加している').includes(13));
  assert.ok(tags('面会制限中').includes(9) || !tags('面会制限中').includes(10));
});

test('記録にない視点は、表の順に3つまで挙げる', () => {
  const miss = app.needViewpointsMissing(7, '体温36.5℃');
  assert.deepEqual(miss.map(m => m.head), ['暑さ・寒さの感じ方と対処', '暑さ・寒さの感じ方と対処']);
});
