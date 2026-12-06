'use strict';
const test = require('node:test');
const assert = require('node:assert');
const app = require('./app-helpers').loadApp();

test('v.289 段落の一本化：入院前→現在→変化→原因→強み→予測→判断→援助の順に並べ、同じ内容と同じ概念の予測を重ねない', () => {
  const para = [
    '優先してSpO2を観察し、必要な部分に援助を行う。',
    '呼吸は満たされていないと判断する。',
    '今後は無気肺・肺炎を起こすおそれがある。予防と早期発見のため、観察を続ける。',
    '「痰が出せない」（S-1）より、痰の喀出が十分にできず、気道の分泌物がたまりやすいと考えられる。その背景には、疼痛（咳で痛い（S-2））があり、創の痛みのために深い呼吸や咳を控えていると判断できる。',
    'この状態が続くと、無気肺や肺炎を起こし、酸素化がさらに悪化するおそれがある。',
    '入院前は、喫煙歴なし（O-1）。',
    'SpO2は術後1日目の92%から術後3日目の97%へ変わり、酸素化は改善している（O-3）。',
    '入院前は、喫煙歴なし（O-1）。'
  ];
  const out = app.focusUnify(para);
  assert.strictEqual(out[0], '入院前は、喫煙歴なし（O-1）。');
  assert.strictEqual(out.filter(x => /喫煙歴なし/.test(x)).length, 1);
  assert.match(out[1], /^「痰が出せない」.*その背景には/);
  assert.match(out[2], /へ変わり/);
  assert.strictEqual(out.filter(x => /無気肺/.test(x)).length, 1);
  assert.match(out.find(x => /無気肺/.test(x)), /^今後は/);
  const iJ = out.findIndex(x => /判断する/.test(x)), iP = out.findIndex(x => /^今後は/.test(x)), iC = out.findIndex(x => /援助を行う/.test(x));
  assert.ok(iP < iJ && iJ < iC);
});

test('v.289 病気ごとの観点：病名があり、その欲求の観点の記録がないときだけ示す（観点：行で足せる）', () => {
  const v = app.apMissingViews('右大腿骨頸部骨折。右人工骨頭置換術を施行。荷重は全荷重可。', 4);
  assert.strictEqual(v.length, 1);
  assert.match(v[0].text, /脱臼を防ぐ肢位/);
  assert.ok(!/荷重の指示/.test(v[0].text));
  assert.strictEqual(app.apMissingViews('右大腿骨頸部骨折。外転枕を使用し脱臼肢位を理解している。荷重制限あり。', 4).length, 0);
  assert.strictEqual(app.apMissingViews('肺炎で入院', 4).length, 0);
  const { proposals, errors } = app.ctxParseProposals('観点：帯状疱疹｜8｜皮疹の範囲と水疱の状態｜皮疹、水疱｜皮疹の広がりで感染の時期と経過を判断する');
  assert.strictEqual(errors.length, 0);
  app.ctxApplyProposals(proposals);
  assert.match(app.apMissingViews('帯状疱疹で入院。疼痛あり', 8)[0].text, /皮疹の範囲と水疱の状態の記録がない/);
  app.ctxApplyProposals([]);
});

test('v.289 ○×：×を付けた言い方・観点は使わず、付けた印を外すと戻る', () => {
  const items = [{ id: 'a', type: 'o', timestamp: '術後1日目', text: '痰が絡むような咳があり、十分に喀出できていない' }];
  const out1 = app.apComposeNeed(items, 1, () => '');
  const m = out1.meta.find(x => x.keys.some(k => k.startsWith('p:interp:resp:')));
  assert.ok(m);
  app.ctxSetFeedback(m.keys, -1);
  const out2 = app.apComposeNeed(items, 1, () => '').join('');
  assert.ok(!out2.includes(m.text.replace(/より、/, '')));
  app.ctxSetFeedback(m.keys, 0);
  const vk = 'v:大腿骨頸部骨折・人工骨頭置換術:脱臼を防ぐ肢位の理解と実施';
  app.ctxSetFeedback([vk], -1);
  assert.ok(!/脱臼を防ぐ肢位/.test(JSON.stringify(app.apMissingViews('大腿骨頸部骨折', 4))));
  app.ctxSetFeedback([vk], 0);
});
