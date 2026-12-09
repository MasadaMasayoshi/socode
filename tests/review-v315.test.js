'use strict';
// v.315 Review of all cases: patient's own words count as the symptom, no theory names as causes, no repeated record lines, new relation rules
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers');
const app = loadApp();
const cp = cards => ({ items: cards.map(([type, text, ts, needs], i) => ({ id: 'c' + i, type, text, timestamp: ts, hendersonIds: needs })), carePlans: {} });

test('本人が「不安」と言葉にしている記録は、不安の症状の記録として推論を言い切る', () => {
  const c = cp([['s', '「これからどうなるのか不安だよ」と話す。', '入院2日目', [10]]]);
  c.carePlans = {}; // the topic needs a plan; analyze the topic directly
  const r = app.crAnalyzeTopic(c, { ...app.CR_TOPICS.find(t => t.id === 'anxiety') });
  assert.equal(r.status, 'supported');
});

test('解釈の文がすでに引いた記録だけを並べた文は、重ねて出さない', () => {
  const units = [
    { text: '「不安だよ」（S-1）より、見通しが持てないことが不安につながっていると考えられる。', kind: 'now' },
    { text: '入院後は、「不安だよ」と話した（S-1）。', kind: 'now' },
    { text: '以上から、コミュニケーションは満たされていないと判断する。', kind: 'judge' }
  ];
  const out = app.jdShape(units, { mode: 'problem', usedIds: new Set(['a']), main: [], problems: [] }, { a: 'S-1' }).map(u => u.text);
  assert.ok(!out.some(t => /^入院後は/.test(t)));
});

test('診断名の記録と、本人の不安の言葉を結ぶ型がある', () => {
  assert.ok(app.REL_RULES.some(r => r.id === 'dx>anxQ'));
  assert.ok(app.REL_RULES.some(r => r.id === 'dx>questionQ'));
});
