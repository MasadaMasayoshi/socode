'use strict';
// v.320 Multi-step causal chain: cause of the cause, recorded at every link, counter-evidence limits the claim, forward risks
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers');
const app = loadApp();
const cp = cards => ({ items: cards.map(([type, text, ts], i) => ({ id: 'c' + i, type, text, timestamp: ts, hendersonIds: [3, 4] })) });
const L = { c0: 'O-1', c1: 'O-2', c2: 'O-3', c3: 'O-4' };

test('便秘：手術→安静→便秘の筋道を、どの段にも記録を付けて書き、反証があれば言い切らない', () => {
  const c = cp([['o', '右大腿骨人工骨頭置換術を施行。', '術後1日目'], ['o', 'ベッド上安静・患肢固定中。', '術後1日目'], ['o', '排便なし(3日目)。腹部膨満あり。', '術後3日目']]);
  const out = app.chainSentences(c, 3, [{ problem: '便秘' }], L, { bowel: '腸蠕動があること（O-4）' });
  assert.equal(out.length, 1);
  assert.match(out[0].text, /^手術（右大腿骨人工骨頭置換術を施行）（O-1）をきっかけに、安静による活動量の低下（ベッド上安静・患肢固定中）（O-2）が生じ、排便の滞り（排便なし\(3日目\)）（O-3）として便秘につながっていると考える。ただし、腸蠕動があること（O-4）もあり、手術の影響が今も強く続いているとは言い切れない。/);
});

test('否定の記録（「むせ込みなし」）や目的の文は筋道の段にしない。問題そのものが記録にない問題には筋道を作らない', () => {
  const c = cp([['o', '脳梗塞の既往。', '入院時'], ['o', 'むせ込みなし。', '入院2日目']]);
  assert.equal(app.chainSentences(c, 2, [{ problem: '嚥下障害' }], L).length, 0);
});

test('問題の名前から概念へ：「家族の不安」は不安ではなく家族の負担として扱う', () => {
  assert.equal(app.chConceptOf('家族の不安（退院後の生活の変化に関連）'), 'family');
  assert.equal(app.chConceptOf('便秘'), 'bowel');
});
