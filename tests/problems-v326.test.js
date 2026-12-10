'use strict';
// v.326 Nursing problems: one problem for one disturbance from one cause; interventions are not symptoms
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./app-helpers');
const app = loadApp();
const load = name => {
  const f = fs.readdirSync(path.join(__dirname, 'golden/cases')).find(x => x.includes(name));
  const text = fs.readFileSync(path.join(__dirname, 'golden/cases', f), 'utf8').replace(/\r\n?/g, '\n');
  const cp = { id: 'p1', title: 'T', sourceText: text, items: Array.from(app.classifyTextByRules(text)).map((c, i) => ({ id: 'c' + i, text: c.text, type: c.type, timestamp: c.timestamp, hendersonIds: Array.from(c.hendersonIds) })) };
  app.cpEnsureBuilt(cp);
  return cp;
};

test('同じ原因（手術・麻酔）からの腸の動きの低下と便秘は、一つの看護問題にまとめ、便秘の所見を引き継ぐ', () => {
  const p = app.buildFocusDraft(load('大腸がん術後'), 3).focusProblem;
  assert.match(p, /消化管運動機能障害/);
  assert.doesNotMatch(p, /^#\d 便秘/m);
  assert.match(p, /症状・状態：[^\n]*排便なし/);
});

test('看護問題の欄：処置や評価（〜を開始・〜による評価）は症状ではなく実施中の介入に書き、「#1と同じ」には中身を添える', () => {
  const p = app.buildFocusDraft(load('パーキンソン病'), 2).focusProblem;
  assert.doesNotMatch(p, /症状・状態：[^\n]*(?:開始|による嚥下評価)/);
  assert.doesNotMatch(p, /と同じ$/m);
});

test('v.327 複数の欲求に付いた記録は、その欲求に当たる文だけで語る（痰が出せないことを「食事」の経過・判断の根拠にしない）', () => {
  const cp = load('パーキンソン病');
  assert.doesNotMatch(app.buildFocusDraft(cp, 2).focusAnalysis, /自力での排出が困難/);
  assert.doesNotMatch(app.buildFocusDraft(cp, 10).focusAnalysis, /転倒し」（O-\d+）という記録から、コミュニケーション/);
});
