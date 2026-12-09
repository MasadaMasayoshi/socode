'use strict';
// v.313 関係の型の表（REL_RULES）：原因と結果の記録の組を、欲求をまたいで探す
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers');
const app = loadApp();
const cp = cards => ({ items: cards.map(([type, text, ts, needs], i) => ({ id: 'c' + i, type, text, timestamp: ts, hendersonIds: needs })) });
const L = { c0: 'O-1', c1: 'O-2', c2: 'S-1' };
const rules = (c, n) => app.afRelations(c, n, L).relations.filter(r => r.type === 'rule');

test('型の表は60以上あり、型ごとに欲求・言い方・根拠の強さを持つ', () => {
  assert.ok(app.REL_RULES.length >= 60);
  assert.ok(app.REL_RULES.every(r => r.needs.length && r.say && ['B', 'C', 'R'].includes(r.lv)));
});

test('欲求をまたぐ原因と結果：痛み（姿勢の記録）と夜間の覚醒（睡眠の記録）', () => {
  const r = rules(cp([['o', '体動時NRS 6。', '術後2日目', [4]], ['o', '夜間2回覚醒。', '術後2日目', [5]]]), 5);
  assert.ok(r.length);
  assert.match(r[0].text, /^体動時NRS 6（O-1）、夜間2回覚醒（O-2）。これらを合わせると、痛みが睡眠を妨げていると考える。$/);
});

test('治療食の味と本人の言葉：減塩食と「味がない」', () => {
  const r = rules(cp([['o', '心臓食 塩分6g。', '入院2日目', [2]], ['s', '「味がなくて食べられない」', '入院3日目', [2]]]), 2);
  assert.match(r.map(x => x.text).join(''), /治療食の味の物足りなさが、食事量の低下につながっていると考える/);
});

test('弱い値・問いかけ・10割は所見にしない', () => {
  assert.equal(rules(cp([['o', '疼痛NRS:安静時2。', '産褥2日目', [4]], ['o', '朝食摂取10割。', '産褥2日目', [2]]]), 2).length, 0);
  assert.equal(rules(cp([['o', '疼痛について尋ねると首を振る。', '入院2日目', [4]], ['o', '朝食2割摂取。', '入院2日目', [2]]]), 2).length, 0);
});

test('同じ型は、関係が成り立ついちばん先の欲求でだけ述べる', () => {
  const c = cp([['o', 'Hb 8.4 g/dL。', '入院1日目', [1, 4]], ['o', '倦怠感あり。', '入院1日目', [1, 4]]]);
  assert.ok(rules(c, 1).some(r => r.rule === 'anemia>tired'));
  assert.ok(!rules(c, 4).some(r => r.rule === 'anemia>tired'));
});
