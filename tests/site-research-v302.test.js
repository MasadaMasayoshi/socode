const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers.js');
const app = loadApp();
const keys = t => app.CARE_PLAN_KNOWLEDGE.filter(r => r.re.test(t)).map(r => r.key);

test('v.302 rows carry scope, sources and review dates; each point matches its own check words', () => {
  assert.strictEqual(app.CPK_ROWS_302.length, 3);
  app.CPK_ROWS_302.forEach(r => {
    assert.ok(r.scope && r.source.length && r.checked && r.next, r.key);
    ['op', 'tp', 'ep'].forEach(s => r[s].forEach(([text, has]) => assert.ok(has.test(text), `${r.key}: ${text}`)));
    ['特になし', '問題なし'].forEach(t => assert.ok(!r.re.test(t)));
  });
});

test('v.302 triggers skip negated and unrelated records', () => {
  [['ブロチゾラムを眠前に内服', 'benzodiazepine-receptor-agonist'], ['ゾルピデムを中止した', 'benzodiazepine-receptor-agonist'], ['転倒して頭部打撲', 'head-injury-acute'],
    ['自宅で頭を打った', 'head-injury-acute'], ['急性硬膜下血腫で入院', 'head-injury-acute'], ['造影CTを予定', 'iodinated-contrast'], ['冠動脈造影を実施', 'iodinated-contrast']]
    .forEach(([t, k]) => assert.ok(keys(t).includes(k), t));
  [['ゾルピデムにアレルギー', 'benzodiazepine-receptor-agonist'], ['睡眠は良好', 'benzodiazepine-receptor-agonist'], ['頭部打撲はなし', 'head-injury-acute'],
    ['慢性硬膜下血腫の手術後', 'head-injury-acute'], ['頭部外傷の既往', 'head-injury-acute'], ['造影MRIを予定', 'iodinated-contrast'], ['造影CTは中止となった', 'iodinated-contrast'], ['嚥下造影検査を実施', 'iodinated-contrast']]
    .forEach(([t, k]) => assert.ok(!keys(t).includes(k), t));
});

test('v.302 bridges are conditional chains', () => {
  const hit = (a, b, ctx = '') => app.RM_BRIDGE_RULES.some(r => r.s.test(a) && r.t.test(b) && (!r.ctx || r.ctx.test(ctx)));
  [['睡眠薬の急な中止', '離脱症状'], ['頭部打撲', '頭蓋内出血']].forEach(([a, b]) => assert.ok(hit(a, b), `${a}>${b}`));
  assert.ok(hit('抗凝固薬の内服', '頭蓋内出血の拡大', '頭部外傷'));
  assert.ok(hit('硬膜下血腫', '意識レベルの低下', '頭部打撲'));
  assert.ok(hit('造影CT', '乳酸アシドーシス', 'メトホルミン内服'));
  assert.ok(!hit('造影CT', '乳酸アシドーシス', '内服薬なし'));
});
