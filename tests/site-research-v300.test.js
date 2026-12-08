const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers.js');
const app = loadApp();
const keys = t => app.CARE_PLAN_KNOWLEDGE.filter(r => r.re.test(t)).map(r => r.key);

test('v.300 rows carry scope, sources and review dates; each point matches its own check words', () => {
  assert.strictEqual(app.CPK_ROWS_300.length, 6);
  app.CPK_ROWS_300.forEach(r => {
    assert.ok(r.scope && r.source.length && r.checked && r.next, r.key);
    ['op', 'tp', 'ep'].forEach(s => r[s].forEach(([text, has]) => assert.ok(has.test(text), `${r.key}: ${text}`)));
    ['特になし', '問題なし'].forEach(t => assert.ok(!r.re.test(t)));
  });
});

test('v.300 triggers skip negated, past and unrelated records', () => {
  [['間質性肺炎で入院', 'interstitial-pneumonia'], ['胃潰瘍と診断', 'peptic-ulcer'], ['食道静脈瘤あり', 'esophageal-varices'],
    ['腰椎穿刺を実施', 'lumbar-puncture'], ['高ナトリウム血症', 'hypernatremia'], ['ペースメーカー植込み術を施行', 'pacemaker-implant'], ['ペースメーカー植え込み後', 'pacemaker-implant']]
    .forEach(([t, k]) => assert.ok(keys(t).includes(k), t));
  [['間質性肺炎なし', 'interstitial-pneumonia'], ['胃潰瘍の既往', 'peptic-ulcer'], ['潰瘍性大腸炎', 'peptic-ulcer'], ['下肢静脈瘤', 'esophageal-varices'],
    ['腰椎穿刺は中止', 'lumbar-puncture'], ['高ナトリウム血症なし', 'hypernatremia'], ['一時的ペースメーカー挿入', 'pacemaker-implant'], ['一時的体外式ペースメーカー挿入', 'pacemaker-implant']]
    .forEach(([t, k]) => assert.ok(!keys(t).includes(k), t));
});

test('v.300 bridges are conditional chains', () => {
  const hit = (a, b, ctx = '') => app.RM_BRIDGE_RULES.some(r => r.s.test(a) && r.t.test(b) && (!r.ctx || r.ctx.test(ctx)));
  [['アミオダロン内服', '間質性肺炎'], ['間質性肺炎', '労作時の息切れ'], ['NSAIDs内服', '胃潰瘍'], ['十二指腸潰瘍', '穿孔'],
    ['肝硬変', '食道静脈瘤'], ['食道静脈瘤', '吐血'], ['腰椎穿刺を実施', '頭痛'], ['脱水', '高ナトリウム血症'], ['高ナトリウム血症', '意識障害'],
    ['ペースメーカー植込み', '植込み部の発赤']].forEach(([a, b]) => assert.ok(hit(a, b), `${a}>${b}`));
  assert.ok(!hit('NSAIDs中止', '胃潰瘍'));
});
