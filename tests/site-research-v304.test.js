'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers.js');
const app = loadApp();
const keys = t => app.CARE_PLAN_KNOWLEDGE.filter(r => r.re.test(t)).map(r => r.key);

test('v.304 rows carry scope, sources and review dates; each point matches its own check words', () => {
  assert.strictEqual(app.CPK_ROWS_304.length, 5);
  app.CPK_ROWS_304.forEach(r => {
    assert.ok(r.scope && r.source.length && r.checked && r.next, r.key);
    ['op', 'tp', 'ep'].forEach(s => r[s].forEach(([text, has]) => assert.ok(has.test(text), `${r.key}: ${text}`)));
    ['特になし', '問題なし'].forEach(t => assert.ok(!r.re.test(t)));
  });
});

test('v.304 triggers skip negated and unrelated records', () => {
  [['腫瘍崩壊症候群の予防中', 'tumor-lysis'], ['SSRIを増量した', 'serotonin-syndrome'], ['ノロウイルス陽性', 'norovirus'], ['角化型疥癬と診断', 'scabies'], ['子ども虐待の疑い', 'child-abuse-concern']]
    .forEach(([t, k]) => assert.ok(keys(t).includes(k), t));
  [['腫瘍崩壊症候群は認めず', 'tumor-lysis'], ['SSRIを内服', 'serotonin-syndrome'], ['ノロウイルス陰性', 'norovirus'], ['疥癬は否定', 'scabies'], ['左半側空間ネグレクトあり', 'child-abuse-concern'], ['虐待防止研修に参加', 'child-abuse-concern']]
    .forEach(([t, k]) => assert.ok(!keys(t).includes(k), t));
});

test('v.304 bridges are conditional chains', () => {
  const hit = (a, b, ctx = '') => app.RM_BRIDGE_RULES.some(r => r.s.test(a) && r.t.test(b) && (!r.ctx || r.ctx.test(ctx)));
  [['腫瘍崩壊症候群', '高カリウム血症'], ['SSRIの増量', 'セロトニン症候群'], ['セロトニン症候群', '横紋筋融解'], ['ノロウイルス感染', '下痢'], ['疥癬', 'かゆみ']]
    .forEach(([a, b]) => assert.ok(hit(a, b), `${a}>${b}`));
  assert.ok(hit('育児放棄', '体重増加不良', '乳児'));
  assert.ok(!app.RM_BRIDGE_RULES.some(r => r.s.test('半側空間ネグレクト') && r.t.test('体重減少') && /虐待/.test(String(r.ctx))));
});
