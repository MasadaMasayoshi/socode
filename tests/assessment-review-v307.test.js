'use strict';
// v.307 全事例のアセスメントの見直しで見つかった誤りの元（どの患者にも効く直し方）
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers');
const app = loadApp();
const F = t => app.ctxFact({ id: 'x', type: 'o', text: t });

test('解釈・指導の記録、心理的な「ショック」、出来事の年齢、既往の手術は、今の異常・高齢・手術として数えない', () => {
  assert.equal(F('透析導入に伴う心理的ショックと、生活の変化への適応が課題である。').abnormal.has('circulation'), false);
  assert.equal(F('退院に向けて、血圧低下時の対応を指導した。').abnormal.size, 0);
  assert.equal(F('75歳 白内障手術(両眼)').concepts.has('age'), false);
  assert.equal(F('75歳 白内障手術(両眼)').concepts.has('surgery'), false);
  assert.ok(F('B氏 82歳 男性').concepts.has('age'));
});

test('手術を受けた患者かどうかは、今回の入院の記録で決める（既往の手術・手術歴は除く）', () => {
  assert.equal(app.kwProfileFromText('B氏、82歳、男性。75歳 白内障手術(両眼)。心不全で入院。').surgical, false);
  assert.equal(app.kwProfileFromText('腹腔鏡下胃全摘術を施行。術後1日目。').surgical, true);
  assert.ok(app.kwHasDrain('SBチューブ挿入中(血性排液ごく少量)'));
});

test('動作の名詞で終わる記録は「〜である」にしない', () => {
  assert.equal(app.focusPredicate('SpO2 88%まで低下し2分で回復', false, ''), 'SpO2 88%まで低下し2分で回復した');
});

test('記録にない器具（ドレーン・硬膜外・PCA）の語を、自動作成の計画の行から外す', () => {
  const cp = { id: 'p', items: [{ id: 'a', type: 'o', text: '肺炎で入院。末梢点滴中。', hendersonIds: [1] }], carePlans: {} };
  const plan = { op: ['点滴・ドレーンを抜こうとする行動', '鎮痛薬（硬膜外・PCA・オピオイドなど）による眠気', 'ドレーン排液の量・性状'], tp: ['ライン・ドレーン類を整理し、固定する'], ep: [] };
  app.cpAdaptDeviceWords(cp, plan);
  assert.deepEqual(plan.op, ['点滴を抜こうとする行動', '鎮痛薬（オピオイドなど）による眠気']);
  assert.deepEqual(plan.tp, ['ライン類を整理し、固定する']);
});
