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

test('入院前・術前の文は、入院後の変化を見る基準なので、重点アセスメントから外さない', () => {
  const units = [
    { text: '入院前は、屋外は杖歩行であった（O-1）。', kind: 'pre' },
    { text: '術前は自立していた（O-2）。', kind: 'now' },
    { text: '「歩けない」（S-1）より、動作に困難があると考える。', kind: 'now' },
    { text: '以上から、姿勢は満たされていないと判断する。', kind: 'judge' }
  ];
  const out = app.jdShape(units, { mode: 'problem', usedIds: new Set(), main: [], problems: [] }, {}).map(u => u.text);
  assert.ok(out.includes('入院前は、屋外は杖歩行であった（O-1）。'));
  assert.ok(out.includes('術前は自立していた（O-2）。'));
});

test('今の状態に至った道筋：入院前の状態→きっかけ→治療・制限→今の状態を一文でつなぐ', () => {
  const units = [{ text: '以上から、姿勢は満たされていないと判断する。', kind: 'judge' }];
  const bp = { mode: 'problem', usedIds: new Set(), main: [], problems: [{ kind: 'actual' }],
    pathway: { pre: { id: 'a', text: '屋内は自立、屋外は杖歩行' }, onset: { id: 'b', text: '自宅で転倒し' }, treat: { id: 'c', text: 'ベッド上安静' }, state: '自分で体を動かす・歩くことが難しい', problem: '身体可動性障害' } };
  const out = app.jdShape(units, bp, { a: 'O-1', b: 'O-2', c: 'O-3' }).map(u => u.text);
  assert.equal(out[0], '入院前は屋内は自立、屋外は杖歩行であった（O-1）が、自宅で転倒した後（O-2）、ベッド上安静となった後（O-3）、現在は自分で体を動かす・歩くことが難しい状態にある。入院前からのこの変化が、身体可動性障害につながっていると考える。');
});
