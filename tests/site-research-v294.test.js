const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers.js');
const app = loadApp();
const rows = t => app.CARE_PLAN_KNOWLEDGE.filter(r => r.re.test(t));
const keys = t => rows(t).map(r => r.key);

test('v.294 rows carry scope, sources and review dates; each point matches its own check words', () => {
  ['在宅酸素療法を導入予定', '人工肛門造設後', '中心静脈カテーテル挿入中'].forEach(t => rows(t).filter(r => ['home-oxygen-fire', 'intestinal-stoma', 'central-line'].includes(r.key)).forEach(r => {
    assert.ok(r.scope && r.source.length && r.checked && r.next, r.key);
    ['op', 'tp', 'ep'].forEach(s => r[s].forEach(([text, has]) => assert.ok(has.test(text), `${r.key}: ${text}`)));
  }));
  assert.ok(keys('在宅酸素療法を導入予定').includes('home-oxygen-fire'));
  assert.ok(keys('人工肛門造設後').includes('intestinal-stoma'));
  assert.ok(!keys('尿路ストーマを管理').includes('intestinal-stoma'));
  assert.ok(!keys('酸素マスクで2L投与中').includes('home-oxygen-fire'));
});

test('bridge rules for oxygen with fire and for stoma complications', () => {
  const find = (s, t) => app.RM_BRIDGE_RULES.some(r => r.s.test(s) && r.t.test(t));
  assert.ok(find('在宅酸素中の喫煙', '熱傷'));
  assert.ok(find('装具からの漏れ', 'ストーマ周囲の発赤'));
  assert.ok(find('回腸ストーマ', '脱水'));
  assert.ok(!find('酸素吸入中', '熱傷'));
});
