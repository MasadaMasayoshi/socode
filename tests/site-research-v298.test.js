const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers.js');
const app = loadApp();
const keys = t => app.CARE_PLAN_KNOWLEDGE.filter(r => r.re.test(t)).map(r => r.key);

test('v.298 rows carry scope, sources and review dates; each point matches its own check words', () => {
  assert.strictEqual(app.CPK_ROWS_298.length, 6);
  app.CPK_ROWS_298.forEach(r => {
    assert.ok(r.scope && r.source.length && r.checked && r.next, r.key);
    ['op', 'tp', 'ep'].forEach(s => r[s].forEach(([text, has]) => assert.ok(has.test(text), `${r.key}: ${text}`)));
    ['特になし', '問題なし'].forEach(t => assert.ok(!r.re.test(t)));
  });
});

test('v.298 triggers match the treatment and skip other forms, resistance and stopped therapy', () => {
  [['酸素投与2L/分', 'oxygen-therapy'], ['鼻カニューレで酸素吸入', 'oxygen-therapy'], ['NPPVを装着', 'nppv'], ['バンコマイシン点滴中', 'vancomycin-iv'],
    ['ゲンタマイシン点滴静注', 'gentamicin-injection'], ['レベチラセタム内服', 'levetiracetam'], ['ビソプロロール2.5mg内服', 'bisoprolol']]
    .forEach(([t, k]) => assert.ok(keys(t).includes(k), t));
  [['酸素投与終了', 'oxygen-therapy'], ['高圧酸素療法', 'oxygen-therapy'], ['在宅酸素療法を導入', 'oxygen-therapy'], ['CPAPを使用', 'nppv'],
    ['バンコマイシン耐性腸球菌', 'vancomycin-iv'], ['バンコマイシン散を内服', 'vancomycin-iv'], ['ゲンタシン軟膏を塗布', 'gentamicin-injection'],
    ['ゲンタマイシン耐性', 'gentamicin-injection'], ['ビソプロロール中止', 'bisoprolol']]
    .forEach(([t, k]) => assert.ok(!keys(t).includes(k), t));
});

test('v.298 bridges are conditional chains', () => {
  const hit = (a, b, ctx = '') => app.RM_BRIDGE_RULES.some(r => r.s.test(a) && r.t.test(b) && (!r.ctx || r.ctx.test(ctx)));
  assert.ok(hit('酸素投与', 'CO2の貯留', 'COPD'));
  assert.ok(!hit('酸素投与', 'CO2の貯留', '術後'));
  assert.ok(hit('NPPV装着', '腹部膨満'));
  assert.ok(hit('バンコマイシン点滴', '急性腎障害'));
  assert.ok(!hit('ゲンタシン軟膏', '難聴'));
  assert.ok(hit('ビソプロロール内服', '徐脈'));
  assert.ok(hit('徐脈', 'ふらつき'));
  assert.ok(hit('レベチラセタムの飲み忘れ', 'けいれん発作の再発'));
});
