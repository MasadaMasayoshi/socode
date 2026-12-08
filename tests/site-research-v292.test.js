'use strict';
// v.292: SGLT2 inhibitors, metformin, heat illness, cardiac catheterization.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./app-helpers');
const app = loadApp();
const KEYS = ['sglt2-inhibitor', 'metformin', 'heat-illness', 'cardiac-catheterization'];
const hit = t => Array.from(app.CARE_PLAN_KNOWLEDGE).filter(r => KEYS.includes(r.key) && r.re.test(t.normalize('NFKC'))).map(r => r.key);

test('each row is unique with source, scope, review dates and OP/TP/EP', () => {
  KEYS.forEach(k => {
    const r = Array.from(app.CARE_PLAN_KNOWLEDGE).filter(x => x.key === k);
    assert.equal(r.length, 1, k);
    assert.ok(r[0].source.length && r[0].scope && r[0].checked && r[0].next && r[0].op.length && r[0].tp.length && r[0].ep.length, k);
  });
});

test('triggers follow the general condition and skip look-alikes', () => {
  [['フォシーガ内服中', 'sglt2-inhibitor'], ['SGLT2阻害薬を開始', 'sglt2-inhibitor'], ['メトホルミン内服', 'metformin'], ['熱中症の疑いで入院', 'heat-illness'], ['心臓カテーテル検査を実施', 'cardiac-catheterization'], ['PCI施行後', 'cardiac-catheterization']]
    .forEach(([t, k]) => assert.ok(hit(t).includes(k), t));
  ['熱性けいれん', 'DPP-4阻害薬を内服', '尿道カテーテル留置中', 'PCIT', '特になし'].forEach(t => assert.equal(hit(t).length, 0, t));
});

test('chains connect cause, change and consequence', () => {
  const find = (s, t) => Array.from(app.RM_BRIDGE_RULES).some(r => r.s.test(s) && r.t.test(t));
  assert.ok(find('SGLT2阻害薬内服', '脱水') && find('SGLT2阻害薬内服', '尿路感染'));
  assert.ok(find('メトホルミン内服', '乳酸アシドーシス') && !find('メトホルミン中止中', '乳酸アシドーシス'));
  assert.ok(find('炎天下の作業', '熱中症') && find('熱中症', '意識障害') && !find('熱中症予防の指導', '脱水'));
  assert.ok(find('心臓カテーテル検査', '穿刺部の血腫'));
});
