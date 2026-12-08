'use strict';
// v.304 段階2：1枚のカードを内部で一つひとつの事実に分ける（表示カードは分けない）
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers');
const app = loadApp();
const facts = (text, extra = {}) => app.afFactsOfItem({ id: 'c1', type: 'o', text, ...extra });

test('移乗の記録を、許可・能力・苦痛・疼痛の変化・自立度・安定性の事実に分け、条件を引き継ぐ', () => {
  const f = facts('車椅子移乗およびトイレ移動許可あり。上半身を支えることができる。移乗時に苦痛表情あり。ペインスケール3から6へ増強。トイレでゆっくり自力で移乗可能だが、やや不安定。', { timestamp: '術後2日目' });
  assert.equal(f.length, 6);
  assert.equal(f[0].state, 'allowed');
  assert.deepEqual(f[3].conds, ['移乗時']);
  assert.deepEqual(f[3].measures[0], { name: 'NRS', value: 3, to: 6 });
  assert.ok(f[5].contrast && /不安定/.test(f[5].text));
  assert.ok(f.every(x => x.time.phase === 'postop' && x.time.day === 2 && x.itemId === 'c1'));
});

test('条件ごとの値の並びは条件ごとに分け、項目名と尺度を引き継ぐ', () => {
  const f = facts('疼痛: 安静時ペインスケール「2-3」、体位変換時「5-6」');
  assert.deepEqual(f.map(x => x.conds[0]), ['安静時', '体位変換時']);
  assert.deepEqual(f.map(x => x.measures[0] && x.measures[0].value), [2, 5]);
  assert.ok(f.every(x => x.field === '疼痛'));
});

test('時期：入院のきっかけの出来事は入院前、本文の日付はその文の事実だけ／経過の語りに日付を付けてよいか', () => {
  const item = { id: 'c2', type: 'o', timestamp: '日時不明', text: 'Jさん、86歳、女性。自宅の廊下で転倒し、右大腿骨転子部骨折と診断された。現在術後5日目である。' };
  const f = app.afFactsOfItem(item);
  assert.equal(f.find(x => /転倒/.test(x.text)).time.phase, 'before');
  assert.equal(f.find(x => /現在/.test(x.text)).time.day, 5);
  assert.equal(app.afDatable(item, '自宅の廊下で転倒した'), false);
  assert.equal(app.afDatable(item, '現在術後5日目である'), true);
  assert.notEqual(facts('長男の妻は「介護は大変だけれど、できるだけ自宅でみたい」と言う')[0].time.phase, 'before');
});

test('状態：予定・実施・許可を区別し、話し手（家族）を分ける', () => {
  assert.equal(facts('明日膀胱留置カテーテル抜去予定となる')[0].state, 'planned');
  assert.equal(facts('医師の指示通り鎮痛剤の点滴を投与した')[0].state, 'done');
  assert.equal(facts('予定通り腹腔鏡下胃全摘術を実施')[0].state, 'done');
  assert.equal(facts('長男の妻は「できるだけ自宅でみたい」と言う')[0].speaker, 'family');
  assert.equal(facts('転倒のリスクがある')[0].certainty, 'possible');
});
