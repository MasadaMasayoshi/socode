'use strict';
// v.332: calcium channel blockers, acetaminophen, gabapentinoids, fluoroquinolones, SSRIs, valproate.
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers.js');
const app = loadApp();
const keys = t => app.CARE_PLAN_KNOWLEDGE.filter(r => r.re.test(t)).map(r => r.key);

test('v.332 rows carry scope, sources and review dates; each point matches its own check words; keys stay unique', () => {
  assert.strictEqual(app.CPK_ROWS_332.length, 6);
  app.CPK_ROWS_332.forEach(r => {
    assert.ok(r.scope && r.source.length && r.checked && r.next, r.key);
    ['op', 'tp', 'ep'].forEach(s => r[s].forEach(([text, has]) => {
      assert.ok(has.test(text), `${r.key}: ${text}`);
      assert.doesNotMatch(text, /もらう|もらい|もらっ/, r.key);
    }));
    ['特になし', '問題なし'].forEach(t => assert.ok(!r.re.test(t), `${r.key}: ${t}`));
  });
  assert.strictEqual(new Set(app.CARE_PLAN_KNOWLEDGE.map(r => r.key)).size, app.CARE_PLAN_KNOWLEDGE.length);
});

test('v.332 triggers fire on records and skip negations, allergies and eye drops', () => {
  [['アムロジピン内服中', 'calcium-channel-blocker'], ['Ca拮抗薬を服用', 'calcium-channel-blocker'], ['カロナール錠を頓用', 'acetaminophen'], ['プレガバリン開始', 'gabapentinoid'], ['タリージェ内服', 'gabapentinoid'], ['レボフロキサシン点滴', 'fluoroquinolone'], ['セルトラリンを服用', 'ssri'], ['SSRI内服', 'ssri'], ['デパケンR内服', 'valproate']]
    .forEach(([t, k]) => assert.ok(keys(t).includes(k), t));
  [['レボフロキサシン点眼液', 'fluoroquinolone'], ['クラビットでアレルギー', 'fluoroquinolone'], ['アセトアミノフェンアレルギー', 'acetaminophen'], ['SSRIの内服なし', 'ssri'], ['プレガバリン中止', 'gabapentinoid'], ['ジルチアゼム内服', 'calcium-channel-blocker']]
    .forEach(([t, k]) => assert.ok(!keys(t).includes(k), t));
});

test('v.332 bridges connect', () => {
  const hit = (a, b, ctx = '') => app.RM_BRIDGE_RULES.some(r => r.s.test(a) && r.t.test(b) && (!r.ctx || r.ctx.test(ctx)));
  [['アムロジピン', '血圧低下'], ['カロナール', '肝機能障害'], ['プレガバリン', '傾眠'], ['傾眠', '転倒'], ['レボフロキサシン', 'アキレス腱の痛み'], ['セルトラリン', '低ナトリウム血症'], ['低ナトリウム血症', '意識障害'], ['バルプロ酸', '高アンモニア血症'], ['高アンモニア血症', '意識障害']]
    .forEach(([a, b]) => assert.ok(hit(a, b), `${a}>${b}`));
  assert.ok(hit('メロペネム', 'てんかん発作', 'バルプロ酸内服'));
  assert.ok(!hit('メロペネム', 'てんかん発作', ''));
});
