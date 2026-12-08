'use strict';
// v.293: reinforced dementia, pneumonia and device rows; tube-feeding and low-sodium chains.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./app-helpers');
const app = loadApp();
const row = k => Array.from(app.CARE_PLAN_KNOWLEDGE).find(r => r.key === k);
const text = (k, s) => Array.from(row(k)[s], p => p[0]).join('\n');

test('reinforced points are in the existing rows without adding duplicate keys', () => {
  assert.match(text('dementia', 'op'), /過鎮静/);
  assert.match(text('pneumonia', 'tp'), /口腔ケア/);
  assert.match(text('urinary-catheter', 'tp'), /排液口/);
  assert.match(text('central-line', 'tp'), /手指衛生/);
  assert.match(text('enteral-tube', 'op'), /下痢/);
  assert.match(text('enteral-tube', 'tp'), /上半身/);
  const keys = Array.from(app.CARE_PLAN_KNOWLEDGE, r => r.key);
  assert.equal(new Set(keys).size, keys.length);
});

test('tube feeding connects to aspiration and pneumonia in conditional steps', () => {
  const find = (s, t) => Array.from(app.RM_BRIDGE_RULES).some(r => r.s.test(s) && r.t.test(t));
  assert.ok(find('経管栄養', '栄養剤の逆流') && find('栄養剤の逆流', '誤嚥') && find('誤嚥', '肺炎'));
  assert.ok(find('利尿薬の内服', '低ナトリウム血症'));
});
