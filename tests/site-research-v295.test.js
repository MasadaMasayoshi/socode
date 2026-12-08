const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers.js');
const app = loadApp();
const keys = t => app.CARE_PLAN_KNOWLEDGE.filter(r => r.re.test(t)).map(r => r.key);

test('v.295 rows carry scope, sources and review dates; each point matches its own check words', () => {
  assert.strictEqual(app.CPK_ROWS_295.length, 4);
  app.CPK_ROWS_295.forEach(r => {
    assert.ok(r.scope && r.source.length && r.checked && r.next, r.key);
    ['op', 'tp', 'ep'].forEach(s => r[s].forEach(([text, has]) => assert.ok(has.test(text), `${r.key}: ${text}`)));
    ['特になし', '問題なし'].forEach(t => assert.ok(!r.re.test(t)));
  });
  assert.ok(keys('胸腔ドレーン挿入中').includes('chest-drain'));
  assert.ok(!keys('胸腔ドレーン抜去後2日').includes('chest-drain'));
  assert.ok(keys('気管切開後でカニューレ管理').includes('tracheostomy'));
  assert.ok(!keys('気管切開は希望しない').includes('tracheostomy'));
  assert.ok(keys('リフィーディング症候群のリスク').includes('refeeding-risk'));
  assert.ok(keys('グリメピリド内服中').includes('sulfonylurea'));
});

test('v.295 bridge rules', () => {
  const find = (s, t) => app.RM_BRIDGE_RULES.some(r => r.s.test(s) && r.t.test(t));
  assert.ok(find('胸腔ドレーンの屈曲', '皮下気腫'));
  assert.ok(find('気管カニューレの逸脱', '窒息'));
  assert.ok(find('長期の絶食', '低リン血症'));
  assert.ok(find('低リン血症', '不整脈'));
  assert.ok(find('グリメピリド内服', '低血糖'));
});
