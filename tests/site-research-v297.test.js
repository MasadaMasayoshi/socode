const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers.js');
const app = loadApp();
const keys = t => app.CARE_PLAN_KNOWLEDGE.filter(r => r.re.test(t)).map(r => r.key);

test('v.297 rows carry scope, sources and review dates; each point matches its own check words', () => {
  assert.strictEqual(app.CPK_ROWS_297.length, 4);
  app.CPK_ROWS_297.forEach(r => {
    assert.ok(r.scope && r.source.length && r.checked && r.next, r.key);
    ['op', 'tp', 'ep'].forEach(s => r[s].forEach(([text, has]) => assert.ok(has.test(text), `${r.key}: ${text}`)));
    ['特になし', '問題なし'].forEach(t => assert.ok(!r.re.test(t)));
  });
});

test('v.297 triggers skip vaccines, other organisms, negation and stopped drugs', () => {
  assert.ok(keys('インフルエンザA型で入院').includes('influenza'));
  ['インフルエンザワクチン接種済み', 'インフルエンザ菌を検出', 'インフルエンザ予防接種', 'インフルエンザ抗原検査陰性'].forEach(t => assert.ok(!keys(t).includes('influenza'), t));
  assert.ok(keys('喀痰からMRSAを検出').includes('resistant-bacteria'));
  assert.ok(keys('慢性硬膜下血腫の術後').includes('chronic-subdural-hematoma'));
  assert.ok(!keys('慢性硬膜下血腫なし').includes('chronic-subdural-hematoma'));
  assert.ok(keys('クロピドグレル内服中').includes('clopidogrel'));
  assert.ok(!keys('クロピドグレル休薬中').includes('clopidogrel'));
});

test('subdural or subcutaneous haematoma is not read as melena', () => {
  ['慢性硬膜下血腫', '皮下血腫あり'].forEach(t => assert.ok(!keys(t).includes('gi-bleeding'), t));
  assert.ok(keys('下血あり').includes('gi-bleeding'));
});

test('v.297 bridges are conditional chains', () => {
  const has = (a, b) => app.RM_BRIDGE_RULES.some(r => r.s.test(a) && r.t.test(b));
  assert.ok(has('インフルエンザ', '肺炎'));
  assert.ok(has('クロピドグレル内服', '硬膜下血腫'));
  assert.ok(has('慢性硬膜下血腫', '歩行障害'));
  assert.ok(!has('皮下血腫', 'Hbの低下と貧血'));
});
