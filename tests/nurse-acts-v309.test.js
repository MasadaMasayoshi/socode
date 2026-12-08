'use strict';
// v.309 医療者の関わり（説明・指導など）は、患者の状態の記録と分けて扱う
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers');
const app = loadApp();

test('説明・指導の記録を見分ける（本人の反応を述べた記録・計画の行は含めない）', () => {
  assert.ok(app.afIsNurseAct('訪問看護の利用について説明'));
  assert.ok(app.afIsNurseAct('妻が面会時に漬物を持ってきたため、看護師より塩分制限について説明した'));
  assert.ok(app.afIsNurseAct('退院指導: 看護師より、毎朝の体重測定、塩分制限'));
  assert.equal(app.afIsNurseAct('看護師が着替えを勧めると、「着替えるだけでも息が切れる」と言った'), false);
  assert.equal(app.afIsNurseAct('計画: 1. 体重の観察、2. 感染予防の指導'), false);
});

test('指導の記録の一節（「塩分制限」）を、患者の状態として扱わない', () => {
  const item = { id: 'a', type: 'o', text: '退院指導: 看護師より、毎朝の体重測定、2日で2kg以上の体重増加があれば受診すること、塩分制限、内服の継続について説明。' };
  assert.ok(app.afFromNurseAct(item, '塩分制限'));
  assert.equal(app.afFromNurseAct({ id: 'b', type: 'o', text: '塩分制限(6g/日)を指導されていたが守れていない。' }, '塩分制限'), false);
});
