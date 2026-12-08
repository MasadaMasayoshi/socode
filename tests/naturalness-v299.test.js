'use strict';
// v.299 文章の自然さ：全事例のアセスメント・看護計画の文に、不自然な言い回しが出ないこと／言い換え・文体・接続語の規則
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./app-helpers');
const HAS_PRIVATE_CASES = require('fs').existsSync(require('path').join(__dirname, 'golden', 'cases')); // 非公開の事例ファイル（.gitignore）がある環境だけで動かす
const app = loadApp();

const DIR = path.join(__dirname, 'golden', 'cases');
const caseOf = f => {
  const text = fs.readFileSync(path.join(DIR, f), 'utf8').replace(/\r\n?/g, '\n');
  const cp = { id: 'p1', title: 'T', sourceText: text, items: Array.from(app.classifyTextByRules(text)).map((c, i) => ({ id: 'c' + i, text: c.text, type: c.type, timestamp: c.timestamp, hendersonIds: Array.from(c.hendersonIds), fieldLabel: c.fieldLabel })), myAssessments: {}, carePlans: {}, missingChecks: {}, selectedDiagnosisIds: [], diagnosisCandidates: [] };
  app.cpEnsureBuilt(cp);
  return cp;
};

test('全事例：アセスメント（14欲求）と看護計画の文に、不自然な言い回しが出ない', { skip: !HAS_PRIVATE_CASES && '非公開の事例ファイルがない環境' }, () => {
  const files = fs.readdirSync(DIR).filter(f => f.endsWith('.txt'));
  const found = [];
  files.forEach(f => {
    const cp = caseOf(f);
    let text = '';
    for (let n = 1; n <= 14; n++) { const d = app.buildFocusDraft(cp, n); text += `${d.focusAnalysis || ''}\n${[].concat(d.integration || []).join('')}\n`; }
    text += app.buildCarePlansText(cp);
    app.natCheck(text).forEach(r => found.push(`${f}：${r.name}（${r.sample.slice(0, 40)}）`));
  });
  assert.deepEqual(found, []);
});

test('略語・書き癖は文章にするときだけ言い換える（酸素の条件を前に、(+)/(-)、誤記）', () => {
  assert.equal(app.natAbbrev('SpO2 94%(酸素2L/分)'), '酸素2L/分投与下でSpO2 94%');
  assert.equal(app.natAbbrev('SpO2 89%(室内気)'), '室内気でSpO2 89%');
  assert.equal(app.natAbbrev('浮腫(+)、発赤(-)'), '浮腫あり、発赤なし');
  assert.equal(app.natAbbrev('幅吐なし、周2回'), '嘔吐なし、週2回');
});

test('語尾：同じ語尾を3回続けない／可能性の文は「判断できる」と言い切らない', () => {
  const out = app.natEndings(['Aがあると考える。', 'Bがあると考える。', 'Cがあると考える。']);
  assert.notEqual(out[1].slice(-6), out[0].slice(-6));
  assert.doesNotMatch(app.natEndings(['感染の可能性があると判断できる。'])[0], /判断できる/);
});

test('長すぎる文は「〜であり、」の所で分ける。括弧の中では分けない', () => {
  const s = '術後1日目の創部は発赤と腫脹があり、浸出液も少量みられており、本人は動くたびに痛みが強くなると話しているため、離床が進まない状態であり、このままでは合併症を起こすおそれがあると考えられる。';
  assert.match(app.natSplitLong(s), /状態である。このままでは/);
  assert.equal(app.natSplitLong('短い文であり、分けない。'), '短い文であり、分けない。');
});

test('接続語：「また、」が続くときは2つ目を言い換え、話題が変わる所の「また、」は外す', () => {
  const out = app.natPolish([{ text: '食事は2割であった。', kind: 'now' }, { text: 'また、むせがある。', kind: 'now' }, { text: 'また、体重が減っている。', kind: 'now' }, { text: 'また、今後は低栄養を起こすおそれがある。', kind: 'predict' }]);
  assert.match(out[2], /^(?:さらに|加えて)、/);
  assert.doesNotMatch(out[3], /^また、/);
});

test('同じ記録を二度引くときは番号で指す', () => {
  const out = app.natDedupeCitations(['背景に疼痛（疼痛のため食事は2割摂取（O-5））が関わっている。', '疼痛のため食事は2割摂取（O-5）より、食事量が少ないと考える。']);
  assert.match(out[1], /^この記録（O-5）から、/);
});

test('「不自然」ボタン：直した文から言い換えの規則を作り、修正提案として全患者の文に使う', () => {
  const r = app.natDiffRule('排泄は判定保留の段階にある。', '排泄は今の時点では判断を保留している。');
  assert.ok(r && r.kind === 'rewrite' && r.from && r.to);
  assert.equal(app.natDiffRule('O-5の値は12である。', 'O-5の値は13である。'), null);
  const { proposals } = app.ctxParseProposals('言い換え：判定保留の段階にある → 判断を保留している');
  assert.equal(proposals[0].kind, 'rewrite');
  app.ctxApplyProposals(proposals);
  assert.equal(app.natRewrite('排泄は判定保留の段階にある。'), '排泄は判断を保留している。');
  app.ctxApplyProposals([]);
});

test('お手本の文体：よく使われる語尾に合わせる', () => {
  app.natResetStyle();
  app.natLearnStyle('食事量が少ないと推察される。痛みがあると推察される。睡眠が足りないと推察される。', { save: false });
  assert.equal(app.natEndingOrder()[0], 'と推察される');
  assert.match(app.natEndings(['痛みがあると考える。'])[0], /と推察される。$/);
  app.natResetStyle();
});
