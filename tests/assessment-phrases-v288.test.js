'use strict';
const test = require('node:test');
const assert = require('node:assert');
const app = require('./app-helpers').loadApp();
const it = (id, type, ts, text) => ({ id, type, timestamp: ts, text });

test('v.288 定型文：記録の言葉に合う解釈・原因の因果文・予測を、語の組み合わせで作る', () => {
  const items = [it('a', 'o', '術後1日目', '腹腔鏡下S状結腸切除術を施行'), it('b', 's', '術後1日目', '「じっとしていれば3ぐらい。でも咳すると8ぐらい痛い」'), it('c', 'o', '術後1日目', '痰が絡むような咳があり、十分に喀出できていない')];
  const out = app.apComposeNeed(items, 1, id => `（${id}）`).join('\n');
  assert.match(out, /痰の喀出が十分にできず/);
  assert.match(out, /疼痛（.*咳すると8.*）があり、創の痛みのために深い呼吸や咳を控え/);
  assert.match(out, /この状態が続くと、/);
  assert.ok(!/このままでは、このままでは|おそれがあるおそれ/.test(out));
});

test('v.288 定型文：改善を示す記録は改善として書き、予防・リスクの記録や「安静時」を異常に数えない', () => {
  const out = app.apComposeNeed([it('a', 'o', '術後5日目', '咳は減少し、痰も少量')], 1, () => '').join('');
  assert.match(out, /改善に向かっている/);
  assert.ok(!app.ctxFact('転倒・褥瘡・便秘のリスクがある').abnormal.has('fall'));
  assert.ok(!app.ctxFact('手指に安静時振戦あり').concepts.has('immobility'));
});

test('v.288 定型文は修正提案の「定型文：」行で足せる', () => {
  const { proposals, errors } = app.ctxParseProposals('定型文：睡眠｜解釈｜夜間の頻尿が睡眠を分断している\n定型文：排尿 → 睡眠｜夜間の頻尿で何度も目が覚め、眠りが分断されている');
  assert.strictEqual(errors.length, 0);
  app.ctxApplyProposals(proposals);
  assert.ok(app.apPhrasesOf('sleep').interp.includes('夜間の頻尿が睡眠を分断している'));
  assert.match(app.apEdge('urine', 'sleep'), /夜間の頻尿/);
  app.ctxApplyProposals([]);
  assert.ok(!app.apPhrasesOf('sleep').interp.includes('夜間の頻尿が睡眠を分断している'));
});
