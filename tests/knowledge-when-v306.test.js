'use strict';
// v.306 段階4：知識の適用条件（当てはまる患者と、当てはまらないことを示す記録）
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers');
const app = loadApp();
const P = t => app.kwProfileFromText(t);

test('患者の読み取り：家族や出来事の年齢・出産歴・手術歴は、今の本人のこととして読まない', () => {
  const p = P('A氏、76歳、女性。出産歴2回、閉経50歳。妻は78歳。10年前に白内障の手術歴がある。');
  assert.equal(p.age, 76);
  assert.ok(p.female && !p.obstetric && !p.surgical);
  assert.equal(P('閉経50歳。出産時以外の入院歴なし。').age, null);
  assert.ok(P('29歳、初産婦。分娩後1日目').obstetric);
  assert.ok(P('左前腕に内シャント造設術施行').surgical);
});

test('知識の行：名前とキーから条件を読み、当てはまらない患者には使わない（年齢が分からないときは止めない）', () => {
  const elder = P('B氏、82歳、男性。心不全で入院。アスピリン内服中。');
  assert.equal(app.kwApplies({ key: 'kawasaki-med-safety', label: 'IVIG・アスピリン治療後の服薬安全と予防接種' }, elder), false);
  assert.equal(app.kwApplies({ label: '周術期の時期（出来事ごとの観察）' }, elder), false);
  assert.equal(app.kwApplies({ label: '産褥期の正常な経過と逸脱の観察' }, P('C氏、76歳、女性。出産歴2回。')), false);
  assert.equal(app.kwApplies({ label: '高齢者の薬剤・転倒・せん妄' }, P('D氏、40歳、男性')), false);
  assert.equal(app.kwApplies({ label: '高齢者の薬剤・転倒・せん妄' }, P('記録に年齢なし')), true);
  assert.equal(app.kwApplies({ label: '前立腺肥大症' }, P('E氏、70歳、女性')), false);
  assert.equal(app.kwApplies({ label: '大動脈瘤（破裂の早期発見と術後）' }, elder), true);
  assert.equal(app.kwApplies({ label: 'X', when: { not: /骨接合/ } }, P('骨接合術を受けた')), false);
});

test('疾患の観点：出産歴のある骨折の患者に産褥の観点を出さない／産褥の患者には出す', () => {
  assert.equal(app.apMissingViews('C氏、76歳、女性。出産歴2回。大腿骨頸部骨折。', 2).some(v => /産褥/.test(v.text)), false);
  assert.ok(app.apMissingViews('29歳、初産婦。産褥1日目。', 2).some(v => /産褥/.test(v.text)));
});

