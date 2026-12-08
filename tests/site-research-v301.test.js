const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers.js');
const app = loadApp();
const keys = t => app.CARE_PLAN_KNOWLEDGE.filter(r => r.re.test(t)).map(r => r.key);

test('v.301 rows carry scope, sources and review dates; each point matches its own check words', () => {
  assert.strictEqual(app.CPK_ROWS_301.length, 5);
  app.CPK_ROWS_301.forEach(r => {
    assert.ok(r.scope && r.source.length && r.checked && r.next, r.key);
    ['op', 'tp', 'ep'].forEach(s => r[s].forEach(([text, has]) => assert.ok(has.test(text), `${r.key}: ${text}`)));
    ['特になし', '問題なし'].forEach(t => assert.ok(!r.re.test(t)));
  });
});

test('v.301 triggers skip negated and unrelated records', () => {
  [['新型コロナウイルス感染症と診断', 'covid19'], ['COVID-19陽性で入院', 'covid19'], ['緑内障の点眼を継続', 'glaucoma'], ['フレイルと指摘された', 'frailty-sarcopenia'],
    ['サルコペニアあり', 'frailty-sarcopenia'], ['復職が不安と話す', 'work-treatment-balance'], ['治療と仕事の両立を相談したい', 'work-treatment-balance'],
    ['日本語が話せない', 'language-support'], ['医療通訳が必要', 'language-support']]
    .forEach(([t, k]) => assert.ok(keys(t).includes(k), t));
  [['新型コロナワクチン接種済み', 'covid19'], ['COVID-19陰性', 'covid19'], ['新型コロナウイルス感染症の既往', 'covid19'], ['緑内障なし', 'glaucoma'],
    ['緑内障の家族歴', 'glaucoma'], ['オーラルフレイルを指摘', 'frailty-sarcopenia'], ['サルコペニアではない', 'frailty-sarcopenia'],
    ['仕事は事務職', 'work-treatment-balance'], ['日本語で会話できる', 'language-support'], ['通訳は必要なし', 'language-support']]
    .forEach(([t, k]) => assert.ok(!keys(t).includes(k), t));
});

test('v.301 bridges are conditional chains', () => {
  const hit = (a, b, ctx = '') => app.RM_BRIDGE_RULES.some(r => r.s.test(a) && r.t.test(b) && (!r.ctx || r.ctx.test(ctx)));
  [['新型コロナウイルス感染症', 'SpO2の低下'], ['緑内障', '転倒'], ['低栄養', 'サルコペニア'], ['サルコペニア', '転倒'], ['日本語が話せない', '説明の理解不足']]
    .forEach(([a, b]) => assert.ok(hit(a, b), `${a}>${b}`));
  assert.ok(hit('抗コリン薬の使用', '眼圧の上昇', '閉塞隅角緑内障'));
  assert.ok(!hit('抗コリン薬の使用', '眼圧の上昇', '術後'));
});
