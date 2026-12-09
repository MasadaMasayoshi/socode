'use strict';
// v.322 Why a restriction is set (reason, risk, affected actions per need) and ADL broken into component actions
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers');
const app = loadApp();
const cp = cards => ({ items: cards.map(([text, ts, needs], i) => ({ id: 'c' + i, type: 'o', text, timestamp: ts, hendersonIds: needs })) });
const L = { c0: 'O-1', c1: 'O-2', c2: 'O-3', c3: 'O-4' };

test('禁忌肢位：人工骨頭の後方アプローチでは、理由（後方の支えの弱さ）・守れないときのこと・影響する動作を書く', () => {
  const c = cp([['右人工骨頭置換術（後方アプローチ）を施行', '手術当日', [4]], ['股関節90度以上の屈曲禁止、内旋禁止', '術後1日目', [4, 6]]]);
  const t4 = app.restrictionSentences(c, 4, L).join('');
  assert.match(t4, /^股関節90度以上の屈曲禁止（O-2）が指示されている。人工骨頭置換術を後方から行うと/);
  assert.match(t4, /脱臼しやすいため/);
  assert.match(t4, /この制限は、低い椅子やベッドからの立ち上がり/);
  assert.match(app.restrictionSentences(c, 6, L).join(''), /靴下や靴をはく/);
});

test('適用条件：人工骨頭の記録がなければ、股関節の禁忌肢位の理由は書かない', () => {
  assert.equal(app.restrictionSentences(cp([['内旋禁止', '術後1日目', [4]]]), 4, L).length, 0);
});

test('記録に理由が書かれていれば（〜のため）、その理由を使う', () => {
  const t = app.restrictionSentences(cp([['NPPV装着中のため絶食', '入院1日目', [2]]]), 2, L).join('');
  assert.match(t, /^絶食（O-1）が指示されている。記録では「NPPV装着中」とされている。/);
});

test('動作の分解：構成動作ごとの介助量と、記録のない動作', () => {
  const t = app.adlBreakdown(cp([['寝返りは一部介助', '術後2日目', [4]], ['端座位は見守りで可能', '術後2日目', [4]]]), 4, L);
  assert.match(t, /^動作に分けてみると、寝返りは一部介助（O-1）、端座位は見守り（O-2）である。起き上がり・立ち上がり・立位・移乗の記録はなく/);
});
