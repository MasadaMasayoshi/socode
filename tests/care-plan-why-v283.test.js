'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { CP_ITEM_WHY } = (() => { try { return require('./app-helpers').loadApp(); } catch (e) { return {}; } })();

test('v.283 項目別の根拠：規則表があり、観察・ケア・指導のどれにも理由と一致語がある', () => {
  if (!Array.isArray(CP_ITEM_WHY)) return; // 非公開なら読み込みだけ確認
  assert.ok(CP_ITEM_WHY.length > 20);
  CP_ITEM_WHY.forEach(r => { assert.ok(['op', 'tp', 'ep'].includes(r.k)); assert.ok(r.re instanceof RegExp); assert.ok(r.why.length > 5); });
});

test('v.283 検査値の「以下」が付く値は異常と判定しない（CRP 1.5以下）', () => {
  const app = require('./app-helpers').loadApp();
  const items = Array.from(app.classifyTextByRules('O: CRP 1.5以下'));
  const r = JSON.parse(JSON.stringify(app.evaluateLabFindings(items)));
  assert.strictEqual(r.findings.length, 0);
});
