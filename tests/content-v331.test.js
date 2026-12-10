'use strict';
// v.331 Content of the assessment: one certainty per problem, no overreach from one event, the main causal path of pain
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

test('今ある問題として立てた問題を、推論の段落で「可能性…これだけでは言えない」と弱めない', () => {
  const d = app.buildFocusDraft(load('脳梗塞_架空'), 2);
  if (/嚥下障害が現在の問題/.test(d.focusProblem)) assert.doesNotMatch(d.focusAnalysis, /嚥下障害の可能性を考える。ただし、これだけで/);
});

test('一度の転倒だけから「ふらつきがあり、転倒しやすい」と決めつけない', () => {
  const t = app.buildFocusDraft(load('患者36'), 4).focusAnalysis;
  assert.doesNotMatch(t, /人混みの中で転倒し[^。]*から、ふらつきや動作の不安定さがある/);
});

test('術後・骨折の痛みは、安静を経由した連鎖にしない（安静は「あわせて」の要因）', () => {
  const t = app.buildFocusDraft(load('患者36'), 4).focusAnalysis;
  assert.doesNotMatch(t, /をきっかけに、安静による活動量の低下[^。]*が生じ、痛み/);
});

test('v.332 看護問題ごとに一つの筋で語る（痛みの文がまとまり、可動性の文の前に来る）・連鎖は回り道しない', () => {
  const t = app.buildFocusDraft(load('患者36'), 4).focusAnalysis.split('\n');
  const firstMob = t.findIndex(l => /移動・活動の制限があると考える/.test(l));
  const lastPain = t.map((l, i) => (/疼痛があると考える|痛みが動作によって強まって/.test(l) ? i : -1)).filter(i => i >= 0).pop();
  assert.ok(firstMob > lastPain, `${lastPain} < ${firstMob}`);
  assert.doesNotMatch(t.join('\n'), /排便の滞り[^。]*さらに栄養の不足[^。]*身体可動性障害/);
  assert.doesNotMatch(t.join('\n'), /不安として不安/);
});
