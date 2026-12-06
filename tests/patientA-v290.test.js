'use strict';
const test = require('node:test');
const assert = require('node:assert');
const app = require('./app-helpers').loadApp();

test('v.290 否定・根拠の照合：「痛みの訴えはなし(NRS 0)」「痛くないから」は疼痛の所見にしない', () => {
  assert.ok(!app.ctxFact('右足底に潰瘍あり。痛みの訴えはなし(NRS 0)。').abnormal.has('pain'));
  assert.ok(!app.ctxFact('2週間前から右足の裏に傷ができたが「痛くないから放っておいた」').abnormal.has('pain'));
  assert.ok(app.ctxFact('「咳をすると痛い」').abnormal.has('pain'));
});

test('v.290 根拠に症状がない実在の問題は候補にする（多尿を便秘の根拠にしない）', () => {
  const cp = { items: [{ id: 'a', type: 'o', text: '口渇・多尿・倦怠感が増強し、10/3に受診。' }, { id: 'b', type: 'o', text: '排便なし3日間、腹部膨満あり' }] };
  assert.strictEqual(app.cvProblemStatus(cp, { problem: '便秘', evidenceIds: ['a'] }).kind, 'candidate');
  assert.strictEqual(app.cvProblemStatus(cp, { problem: '便秘', evidenceIds: ['b'] }).kind, 'actual');
});

test('v.290 手術をしていない患者に「術後」と書かず、発熱の記録がないのに「発汗で水分が失われる」と書かない', () => {
  const t = app.ctxTrends([{ id: 'a', type: 'o', timestamp: '入院3日目', text: 'CRP 3.8 mg/dL' }, { id: 'b', type: 'o', timestamp: '入院6日目', text: 'CRP 1.2 mg/dL' }]);
  assert.match(t[0].sentence, /入院3日目の3\.8から入院6日目の1\.2/);
  assert.match(t[0].sentence, /炎症所見は改善傾向にある/);
  assert.ok(!app.apEdgeFits('infection', 'fluid', '右足底の潰瘍は縮小、発赤は軽減'));
  assert.ok(app.apEdgeFits('glucose', 'fluid', '血糖 412mg/dL'));
});

test('v.290 低血糖・手技の習得と改善・夜間排尿と睡眠を、記録に即して書く', () => {
  const it = (id, ts, type, text) => ({ id, timestamp: ts, type, text });
  const items = [
    it('a', '入院3日目', 'o', 'HbA1c 11.2 %'),
    it('b', '入院5日目', 's', '夕食前血糖 118mg/dL。「少しふらふらする。手が震える」と訴え、血糖測定で62mg/dL。'),
    it('c', '入院4日目', 's', '針の取り付けは自分でできたが、単位の合わせ方を2回間違える。「覚えることが多くて頭に入らない」'),
    it('d', '入院6日目', 'o', 'インスリンの単位合わせは1回で正しくできるようになった。注射部位は前回と場所を変えている。'),
    it('e', '入院3日目', 'o', '夜間、トイレに2回起きる。')
  ];
  const g = app.apComposeNeed([items[0], items[1]], 2, () => '', { allItems: items }).join('');
  assert.match(g, /長期間にわたって高血糖/); assert.match(g, /低血糖の症状が出現/);
  const k = app.apComposeNeed([items[2]], 14, () => '', { allItems: items }).join('');
  assert.match(k, /必要な手技をまだ十分に習得できていない/); assert.match(k, /正しくできるようになっており、その後は改善がみられている/);
  const sl = app.apComposeNeed([], 5, () => '', { allItems: items }).join('');
  assert.match(sl, /夜間の排尿のために、睡眠が中断されている可能性がある/);
});
