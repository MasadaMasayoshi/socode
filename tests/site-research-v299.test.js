const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers.js');
const app = loadApp();
const keys = t => app.CARE_PLAN_KNOWLEDGE.filter(r => r.re.test(t)).map(r => r.key);

test('v.299 rows carry scope, sources and review dates; each point matches its own check words', () => {
  assert.strictEqual(app.CPK_ROWS_299.length, 3);
  app.CPK_ROWS_299.forEach(r => {
    assert.ok(r.scope && r.source.length && r.checked && r.next, r.key);
    ['op', 'tp', 'ep'].forEach(s => r[s].forEach(([text, has]) => assert.ok(has.test(text), `${r.key}: ${text}`)));
    ['特になし', '問題なし'].forEach(t => assert.ok(!r.re.test(t)));
  });
});

test('v.299 triggers skip negated, lifted and unrelated records', () => {
  [['毎日多量の飲酒', 'alcohol-withdrawal'], ['アルコール依存症で入院', 'alcohol-withdrawal'], ['体幹抑制を実施', 'physical-restraint'],
    ['ミトンを装着', 'physical-restraint'], ['身寄りがない', 'no-relatives-decision'], ['身元保証人がいない', 'no-relatives-decision']]
    .forEach(([t, k]) => assert.ok(keys(t).includes(k), t));
  [['飲酒なし', 'alcohol-withdrawal'], ['アルコール消毒を実施', 'alcohol-withdrawal'], ['アルコール離脱なし', 'alcohol-withdrawal'],
    ['身体拘束はしていない', 'physical-restraint'], ['身体拘束を解除', 'physical-restraint'], ['咳嗽の抑制', 'physical-restraint'],
    ['キーパーソンは長女', 'no-relatives-decision']]
    .forEach(([t, k]) => assert.ok(!keys(t).includes(k), t));
});

test('v.299 bridges are conditional chains', () => {
  const hit = (a, b, ctx = '') => app.RM_BRIDGE_RULES.some(r => r.s.test(a) && r.t.test(b) && (!r.ctx || r.ctx.test(ctx)));
  assert.ok(hit('多量の飲酒', '離脱症状', '入院で飲酒中断'));
  assert.ok(!hit('多量の飲酒', '離脱症状', '外来'));
  assert.ok(hit('アルコール離脱', '転倒'));
  assert.ok(hit('体幹抑制', '筋力低下'));
  assert.ok(!hit('身体拘束の解除', '筋力低下'));
});
