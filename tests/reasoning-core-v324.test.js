'use strict';
// v.324 One reasoning structure for the assessment and the care plan; a self-check of the text (applicable items only)
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers');
const app = loadApp();
const cp = cards => ({ items: cards.map(([type, text, ts, needs], i) => ({ id: 'c' + i, type, text, timestamp: ts, hendersonIds: needs })) });

test('看護計画：制限の指示から、変わる動作の援助（TP）と、制限の理由の説明（EP）を作る', () => {
  const c = cp([['o', '右人工骨頭置換術（後方アプローチ）を施行', '手術当日', [4]], ['o', '股関節90度以上の屈曲禁止', '術後1日目', [4, 6]]]);
  const add = app.rcPlanLines(c, { problem: '脱臼リスク状態', relatedNeeds: [4] });
  assert.match(add.tp.join(''), /^股関節90度以上の屈曲禁止の指示を守れるよう、低い椅子やベッドからの立ち上がり/);
  assert.match(add.ep.join(''), /必要な理由（股関節の後ろの支えが弱く/);
  assert.match(add.ep.join(''), /自分の言葉で言ってもらう/);
});

test('指示で許されている動作（トイレ歩行のみ可）は、制限で変わる動作に入れない', () => {
  const c = cp([['o', 'ベッド上安静(トイレ歩行のみ可)', '入院1日目', [4]]]);
  const tp = app.rcPlanLines(c, { problem: '便秘', relatedNeeds: [3] }).tp.join('');
  assert.doesNotMatch(tp, /トイレでの排泄/);
});

test('看護計画のOP：記録にある原因と、使っている薬の副作用のうち、その問題に関わるものだけを足す', () => {
  const c = cp([['o', 'オキシコドン内服中', '術後3日目', [1, 3]], ['o', '3日間排便なし、腹部膨満あり', '術後3日目', [3]]]);
  const op = app.rcPlanLines(c, { problem: '便秘', relatedNeeds: [3] }).op.join('\n');
  assert.match(op, /便秘（オキシコドン（オピオイド（医療用麻薬））を使っているため）/);
  assert.doesNotMatch(op, /眠気|呼吸抑制/);
});

test('同じ観察が計画にすでにあれば、言い方が違っても重ねない', () => {
  const c = cp([['o', '創部痛 NRS6、痛みで深呼吸ができない', '術後1日目', [1]], ['o', '体を動かすと痛みが強い。離床は進まず', '術後1日目', [4]]]);
  const op = app.rcPlanLines(c, { problem: '身体可動性障害', relatedNeeds: [4] }, { op: ['疼痛の程度（NRS）と動作への影響'] }).op;
  assert.ok(!op.some(l => /痛みの強さ/.test(l)));
});

test('自己チェック：この患者・欲求に当てはまる項目だけを数え、最終の文に残っているかを見る', () => {
  const c = cp([['s', '「痛い」', '術後1日目', [1]], ['o', 'NRS6', '術後1日目', [1]]]);
  const core = { calc: [], chain: [], counters: {}, treat: ['ロキソプロフェン（O-2）を使っている。'], restrict: [], voice: [], home: '', problems: [{ problem: '急性疼痛' }], missing: false };
  const r = app.rcSelfCheck('「痛い」（S-1）と話し、NRS6（O-1）である。よって、急性疼痛と考え、援助が必要である。', core, c, 1);
  const keys = r.items.map(i => i.key);
  assert.ok(keys.includes('treat') && !keys.includes('calc') && !keys.includes('home'));
  assert.equal(r.failed.join(','), 'treat,risk');
});
