'use strict';
const test = require('node:test');
const assert = require('node:assert');
const app = require('./app-helpers').loadApp();

const PROPOSAL = `【注意機構の修正提案】
概念：嚥下｜語：むせ、嚥下|異常：むせ、嚥下困難
概念：睡眠｜異常：夜間覚醒
因果：嚥下 → 栄養
因果を外す：薬剤 → 排便
測定：疼痛｜フェイススケール｜小さいほど良い｜差：2
否定：否定的
因果：未知の概念 → 栄養
ふつうの文章の行は無視される`;

test('v.285 修正提案：書式の行を読み、概念・因果・測定・否定を注意機構に重ねる', () => {
  const { proposals, errors } = app.ctxParseProposals(PROPOSAL);
  assert.strictEqual(proposals.length, 7);
  assert.strictEqual(errors.length, 0);
  const r = app.ctxApplyProposals(proposals);
  assert.strictEqual(r.applied.length, 6);
  assert.match(r.skipped[0], /未知の概念/);
  assert.ok(app.ctxFact('食事中にむせる').abnormal.has('swallow')); // 「嚥下」は組み込みの概念にあるので、その概念に語が足される
  assert.ok(app.ctxFact('夜間覚醒が2回').abnormal.has('sleep'));
  const f = app.ctxFactorsFor('栄養摂取量不足リスク状態', ['食事中にむせあり'], 4);
  assert.match(JSON.stringify(f), /嚥下/);
  const t = app.ctxTrends([{ id: 'a', timestamp: '術後1日目', text: 'フェイススケール 4' }, { id: 'b', timestamp: '術後3日目', text: 'フェイススケール 1' }]);
  assert.match(t[0].sentence, /フェイススケールは術後1日目の4から術後3日目の1へ/);
  assert.ok(app.ctxFact('疼痛は否定的').negated.has('pain'));
});

test('v.285 修正提案：消すと組み込みの知識だけに戻り、同じ提案を二度入れても結果は同じ', () => {
  app.ctxApplyProposals(app.ctxParseProposals('概念：試験概念｜語：ぴよぴよ').proposals);
  assert.ok(app.ctxFact('ぴよぴよ').concepts.has('u:試験概念'));
  app.ctxApplyProposals([]);
  assert.ok(!app.ctxFact('ぴよぴよ').concepts.has('u:試験概念'));
  assert.ok(app.CTX_CAUSES.some(([a, b]) => a === 'med' && b === 'bowel'));
  const { proposals } = app.ctxParseProposals(PROPOSAL);
  const n1 = (app.ctxApplyProposals(proposals), app.CTX_CAUSES.length);
  const n2 = (app.ctxApplyProposals([...proposals, ...proposals]), app.CTX_CAUSES.length);
  assert.strictEqual(n1, n2);
  app.ctxApplyProposals([]);
});

test('v.285 修正依頼の書き出しに、注意機構へ返す提案の書式と今ある知識が入る', () => {
  const g = app.ctxProposalGuideText();
  assert.match(g, /【注意機構の修正提案】/);
  assert.match(g, /因果：<原因の概念> → <結果の概念>/);
  assert.match(g, /今ある因果：.*疼痛→睡眠/);
});
