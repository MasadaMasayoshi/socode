'use strict';
const test = require('node:test');
const assert = require('node:assert');
const app = require('./app-helpers').loadApp();
const pc = p => [...app.ctxProblemConcepts(p)].sort().join(',');

test('v.286 看護問題の名前の字面に引っぱられない（不安定・混乱・ガス・術後）', () => {
  assert.strictEqual(pc('血糖不安定リスク状態'), 'glucose');
  assert.strictEqual(pc('睡眠パターン混乱'), 'sleep');
  assert.strictEqual(pc('ガス交換障害'), 'resp');
  assert.strictEqual(pc('術後呼吸器合併症リスク状態'), 'resp');
  assert.strictEqual(pc('廃用症候群リスク状態'), 'mobility');
  assert.strictEqual(pc('縫合不全リスク状態（吻合部）'), 'leak');
});

test('v.286 要因に使わない記録：検査値のmg/dL、過去の手術歴、心配の言葉の中の語、抜去したもの', () => {
  assert.ok(!app.ctxFact('BUN 28 mg/dL').concepts.has('med'));
  assert.ok(!app.ctxFact('5年前に白内障の手術歴がある').abnormal.has('surgery'));
  assert.ok(!app.ctxFact('「点滴が始まると思うと怖いです」').abnormal.has('drain'));
  assert.ok(app.ctxFact('「点滴が始まると思うと怖いです」').abnormal.has('anxiety'));
  assert.ok(!app.ctxFact('尿道カテーテル抜去').abnormal.has('drain'));
});

test('v.286 要因の選び方：問題に関連の強い記録（咳で痛む → 呼吸の問題の疼痛）を選び、縫合不全にライン類を入れない', () => {
  const src = ['腹腔鏡下S状結腸切除術を施行', '「夜は痛くて何回も起きました」', '「じっとしていれば3ぐらい。でも咳すると8ぐらい痛い」', '硬膜外チューブ留置中', 'ドレーン排液は淡血性'];
  const r = app.ctxFactorsFor('非効果的呼吸パターン', src, 4);
  assert.match(JSON.stringify(r), /咳すると8/);
  const l = app.ctxFactorsFor('縫合不全リスク状態（吻合部）', src, 4);
  assert.ok(!/チューブ|ドレーン/.test(JSON.stringify(l)));
  assert.match(JSON.stringify(l), /切除術/);
});
