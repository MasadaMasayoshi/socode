'use strict';
// v.321 Drugs (purpose, action, what to watch, observed side effect) and general anaesthesia effects with recovery findings; several causes at once
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers');
const app = loadApp();
const cp = cards => ({ items: cards.map(([text, ts, needs], i) => ({ id: 'c' + i, type: 'o', text, timestamp: ts, hendersonIds: needs })) });
const L = { c0: 'O-1', c1: 'O-2', c2: 'O-3', c3: 'O-4' };

test('薬：目的・注意点を書き、その欲求の記録に副作用の所見があれば関わりの可能性として書く', () => {
  const t = app.txDrugSentences(cp([['内服：ノルバスク5mg 1錠朝', '入院時', [1]], ['起立時にめまいあり', '術後2日目', [1]]]), 1, L).join('');
  assert.match(t, /ノルバスク（カルシウム拮抗薬）（O-1）は高血圧・狭心症の治療に使われて(?:いる|おり)/);
  assert.match(t, /起立時にめまいあり（O-2）がみられ、この薬の作用（めまい）が関わっている可能性がある/);
});

test('中止・予定の薬は使用中として書かない', () => {
  assert.equal(app.txDrugSentences(cp([['ノルバスクは手術のため中止', '術前', [1]]]), 1, L).length, 0);
});

test('全身麻酔：腸の動きへの影響を書き、腸蠕動ありの記録があれば言い切らない', () => {
  const c = cp([['全身麻酔下で人工骨頭置換術を施行', '手術当日', [3]], ['排便なし、腸蠕動あり', '術後2日目', [3]]]);
  const t = app.txAnesthesiaSentence(c, 3, L);
  assert.match(t, /^全身麻酔（O-1）を受けており、麻酔と手術操作の影響で腸の動き（腸蠕動）が一時的に低下し/);
  assert.match(t, /腸蠕動あり（O-2）と記録されており、腸の動きは回復しつつあると考えられるため、麻酔の影響が今も続いているとは言い切れない/);
});

test('原因はひとつに決めない：同じ問題に記録のある直接の原因が複数あれば並べる', () => {
  const c = { items: [['右大腿骨人工骨頭置換術を施行。全身麻酔', '術後1日目'], ['ベッド上安静・患肢固定中。', '術後1日目'], ['76歳、女性', '入院時'], ['排便なし(3日目)。腹部膨満あり。', '術後3日目']].map(([text, ts], i) => ({ id: 'c' + i, type: 'o', text, timestamp: ts, hendersonIds: [3] })) };
  const t = app.chainSentences(c, 3, [{ problem: '便秘' }], L)[0].text;
  assert.match(t, /^全身麻酔と手術/);
  assert.match(t, /あわせて、加齢（76歳）（O-3）も排便の滞りに関わっていると考える/);
});
