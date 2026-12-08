'use strict';
// v.301 知識リクエスト（2026-12-04・12-05）の残りへの回答：行36件と関連図のつながり23件
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers.js');
const app = loadApp();
const keys = t => app.CARE_PLAN_KNOWLEDGE.filter(r => r.re.test(t)).map(r => r.key);

test('v.301 rows carry scope, sources and review dates; each point matches its own check words; keys stay unique', () => {
  assert.strictEqual(app.CPK_ROWS_311.length, 36);
  app.CPK_ROWS_311.forEach(r => {
    assert.ok(r.scope && r.source.length && r.checked && r.next, r.key);
    ['op', 'tp', 'ep'].forEach(s => r[s].forEach(([text, has]) => assert.ok(has.test(text), `${r.key}: ${text}`)));
    ['特になし', '問題なし'].forEach(t => assert.ok(!r.re.test(t), `${r.key}: ${t}`));
    // 依頼する言い方（〜してもらう）を使わない
    ['op', 'tp', 'ep'].forEach(s => r[s].forEach(([text]) => assert.doesNotMatch(text, /もらう|もらい|もらっ/, r.key)));
  });
  assert.strictEqual(new Set(app.CARE_PLAN_KNOWLEDGE.map(r => r.key)).size, app.CARE_PLAN_KNOWLEDGE.length);
});

test('v.301 triggers fire on records and skip negations', () => {
  [['胸痛あり', 'chest-pain'], ['腹痛の訴え', 'abdominal-pain'], ['めまい出現', 'dizziness'], ['腸瘻から注入', 'jejunostomy'], ['ヘパリン持続投与', 'heparin'], ['補聴器使用', 'hearing-impairment'], ['食道切除術後', 'esophageal-cancer'], ['低位前方切除術後', 'rectal-cancer'], ['早産児（在胎32週）', 'preterm-infant'], ['突発性難聴', 'sudden-hearing-loss'], ['人生会議を行った', 'advance-care-planning'], ['血小板減少あり', 'thrombocytopenia'], ['低Ca血症', 'hypocalcemia']]
    .forEach(([t, k]) => assert.ok(keys(t).includes(k), t));
  [['胸痛なし', 'chest-pain'], ['腹痛(-)', 'abdominal-pain'], ['黄疸なし', 'jaundice'], ['血尿なし', 'hematuria'], ['ヘパリンロック', 'heparin'], ['突発性難聴', 'hearing-impairment']]
    .forEach(([t, k]) => assert.ok(!keys(t).includes(k), t));
});

test('v.301 bridges connect', () => {
  const hit = (a, b) => app.RM_BRIDGE_RULES.some(r => r.s.test(a) && r.t.test(b));
  [['ヘパリン', '血小板減少'], ['大動脈瘤', '破裂'], ['食道切除', '反回神経麻痺'], ['低位前方切除', '排便障害'], ['早産児', '低体温'], ['憩室炎', '穿孔'], ['ARDS', '低酸素血症'], ['メニエール', '転倒'], ['喀血', '窒息'], ['食物アレルギー', 'アナフィラキシー'], ['低マグネシウム血症', '低カリウム血症']]
    .forEach(([a, b]) => assert.ok(hit(a, b), `${a}>${b}`));
});
