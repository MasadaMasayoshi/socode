'use strict';
// v.302 知識の索引：知識があるかは、収録した知識のタイトルだけで照合する（本文の語・タイトルの括弧の中は使わない）
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./app-helpers.js');
const app = loadApp();

test('索引はタイトルだけで照合し、本文やタイトルの括弧の中の語では「知識あり」にしない', () => {
  const idx = [app.knowledgeIndexEntry({ title: 'COPD（肺炎を合併しやすい）', kind: '看護計画の知識', source: 'test' })];
  assert.strictEqual(app.knowledgeIndexFind('肺炎', idx).length, 0);
  assert.strictEqual(app.knowledgeIndexFind('COPD', idx)[0].how, 'exact');
  // 本文（観察項目）にだけ出る語は見つからない
  const body = app.CARE_PLAN_KNOWLEDGE.map(r => ['op', 'tp', 'ep'].map(k => (r[k] || []).map(x => x[0]).join(' ')).join(' ')).join(' ');
  assert.ok(body.includes('反回神経'));
  assert.strictEqual(app.knowledgeIndexFind('反回神経').length, 0);
});

test('索引の照合：一致・タイトルの一部・より広いタイトル（種類を表す言い方）を分け、薬は商品名でも見つかる', () => {
  assert.ok(app.knowledgeIndexFind('心不全').some(h => h.how === 'exact'));
  assert.ok(app.knowledgeIndexFind('ダンピング症候群').some(h => h.how === 'in-title'));
  const asp = app.knowledgeIndexFind('誤嚥性肺炎');
  assert.ok(asp.length && asp.every(h => h.how === 'broader'));
  assert.ok(app.knowledgeIndexFind('ノルバスク').some(h => h.kind === '薬剤'));
  assert.strictEqual(app.knowledgeIndexFind('胃炎').length, 0);
});

test('知識リクエスト：索引のタイトルにない病名は「収録されていない」として依頼する', () => {
  const cp = { id: 'p', items: [{ id: 'c1', type: 'o', text: '診断名：乾癬', fieldLabel: '診断名', hendersonIds: [8] }], carePlans: {}, myAssessments: {} };
  const reqs = app.buildKnowledgeRequests(cp);
  assert.ok(reqs.some(r => r.kind === 'diagnosis-missing' && r.term === '乾癬'));
  const cp2 = { id: 'p', items: [{ id: 'c1', type: 'o', text: '診断名：心不全', fieldLabel: '診断名', hendersonIds: [1] }], carePlans: {}, myAssessments: {} };
  assert.ok(!app.buildKnowledgeRequests(cp2).some(r => r.kind === 'diagnosis-missing'));
});

test('保管している索引（docs/knowledge-index.md）は、今の知識と同じ（知識を足したら scripts/knowledge-index.js で作り直す）', () => {
  const file = path.join(__dirname, '..', 'docs', 'knowledge-index.md');
  assert.strictEqual(fs.readFileSync(file, 'utf8').trim(), app.knowledgeIndexText().trim());
});
