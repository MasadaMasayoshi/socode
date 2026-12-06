'use strict';
const test = require('node:test');
const assert = require('node:assert');
const app = require('./app-helpers').loadApp();

test('v.287 組み込みの知識：薬剤・疾患を概念として持ち、問題の要因に選ばれる', () => {
  const r = app.ctxFactorsFor('便秘', ['オキシコンチン 10mg 内服中', '排便なし3日間'], 4);
  assert.match(JSON.stringify(r), /オピオイド/);
  const f = app.ctxFactorsFor('転倒転落リスク状態', ['就寝前にマイスリー内服', 'アルツハイマー型認知症'], 4);
  assert.match(JSON.stringify(f), /睡眠薬/); assert.match(JSON.stringify(f), /認知症/);
  const { errors } = app.ctxParseProposals(app.CTX_BUILTIN_KNOWLEDGE);
  assert.strictEqual(errors.length, 0);
});

test('v.287 計画・方針の行（「3. 転倒予防への対応」）は患者の異常に数えない', () => {
  assert.strictEqual(app.ctxFact('3. 転倒予防、起立性低血圧への対応、褥瘡予防').abnormal.size, 0);
  assert.ok(app.ctxFact('起立性低血圧あり、ふらつきがある').abnormal.has('circulation'));
});

test('v.287 記録からの学習：2人以上の記録で同じ概念とくり返し出る辞書にない語と、「〜のため」で結ばれた因果を候補にする', () => {
  const mk = (id, texts) => ({ id, items: texts.map((t, i) => ({ id: id + i, type: 'o', text: t })) });
  const pts = [
    mk('a', ['夜間 頻回にコールあり、SpO2 92%でフガフガ呼吸', 'フガフガ呼吸あり、痰が多い', '牽引のため痛みが強い']),
    mk('b', ['フガフガ呼吸あり SpO2 90%', '牽引のため痛みが強くなる'])
  ];
  const c = app.ctxLearnCandidates(pts);
  assert.ok(c.words.some(w => w.word === 'フガフガ' && w.concept === 'resp'));
  assert.ok(c.causes.length === 0 || c.causes.every(x => x.from !== x.to));
  const text = app.ctxLearnText(c);
  assert.match(text, /【注意機構の修正提案】/);
  assert.strictEqual(app.ctxParseProposals(text).errors.length, 0);
});
