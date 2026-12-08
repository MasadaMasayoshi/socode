'use strict';
// v.310 全事例の見直し：記録でない行（アセスメント・計画の見出し）を根拠にしない／述語の崩れ／医療者の関わりの混入／非手術の創の語
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./app-helpers');
const app = loadApp();

test('アセスメント・計画の行は記録として扱わない（事実を含む行は扱う）', () => {
  assert.ok(app.focusNotRecord({ text: 'アセスメント：動作緩慢・筋固縮により活動が制限されている' }));
  assert.ok(app.focusNotRecord({ text: '3. 転倒予防、起立性低血圧への対応、褥瘡予防' }));
  assert.equal(app.focusNotRecord({ text: '動作緩慢・筋固縮あり。起立時にふらつきあり' }), false);
});

test('述語：「〜ながら実施」に「を」を入れない、動作の名詞は「した」で言い切る', () => {
  assert.equal(app.focusPredicate('途中で休憩をとりながら実施', true, ''), '途中で休憩をとりながら実施している');
  assert.equal(app.focusPredicate('23時半に入眠', false, ''), '23時半に入眠した');
});

test('医療者の相談・調整は関わりとして見分ける', () => {
  assert.ok(app.afIsNurseAct('ケアマネジャーと訪問看護の導入を相談'));
});
