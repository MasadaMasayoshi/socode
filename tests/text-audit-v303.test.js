'use strict';
// v.303 出力前の内容検証：できあがった文を患者の記録と突き合わせ、内容の誤りを数える／見つかった誤りの元を直す
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./app-helpers');
const app = loadApp();

const DIR = path.join(__dirname, 'golden', 'cases');
const hasCases = fs.existsSync(DIR);
test('全事例：内容の検証で誤りが出ない（引用・時期・判定との食い違い・他の患者層の知識）', { skip: !hasCases && '事例ファイルがない環境' }, () => {
  const found = [];
  fs.readdirSync(DIR).filter(f => f.endsWith('.txt')).forEach(f => {
    const text = fs.readFileSync(path.join(DIR, f), 'utf8').replace(/\r\n?/g, '\n');
    const cp = { id: 'p1', title: 'T', sourceText: text, items: Array.from(app.classifyTextByRules(text)).map((c, i) => ({ id: 'c' + i, text: c.text, type: c.type, timestamp: c.timestamp, hendersonIds: Array.from(c.hendersonIds), fieldLabel: c.fieldLabel })), myAssessments: {}, carePlans: {}, missingChecks: {}, selectedDiagnosisIds: [], diagnosisCandidates: [] };
    app.cpEnsureBuilt(cp);
    app.cvTextAudit(cp).forEach(x => found.push(`${f}：${x.check}（${x.text.slice(0, 40)}）`));
  });
  assert.deepEqual(found, []);
});

test('記録を引く一節が語の途中で切れたら区切りまで戻す／時期は、その時期の文の内容だけに付ける', () => {
  assert.equal(app.focusWholeClause('上腕に点状出血が散在している。中心静', '上腕に点状出血が散在している。中心静脈カテーテル(CVC)を挿入。'), '上腕に点状出血が散在している');
  assert.equal(app.focusWholeClause('発赤なし', '創部は発赤なし。'), '発赤なし');
  const item = { text: '自宅の廊下で転倒し、骨折と診断された。現在術後5日目である。', timestamp: '日時不明' };
  assert.equal(app.focusClauseInDaySentence('自宅の廊下で転倒した', item), false);
  assert.equal(app.focusClauseInDaySentence('現在術後5日目である', item), true);
  // v.304: 見出しが術後5日目でも、入院のきっかけの出来事（自宅で転倒）は術後5日目のことではない。見出しの日の所見には日付を付ける
  assert.equal(app.focusClauseInDaySentence('自宅の廊下で転倒した', { text: item.text, timestamp: '術後5日目' }), false);
  assert.equal(app.focusClauseInDaySentence('創部の発赤なし', { text: '創部の発赤なし。疼痛自制内。', timestamp: '術後5日目' }), true);
});

test('手術をしていない患者には、手術を前提にした理由・説明を使わない', () => {
  const surg = app.cpItemWhy('op', ['WBC・CRPなどの検査値を観察する'], [], null, true)[0];
  const non = app.cpItemWhy('op', ['WBC・CRPなどの検査値を観察する'], [], null, false)[0];
  assert.match(surg, /手術侵襲/);
  assert.doesNotMatch(non, /手術|術後/);
  assert.match(app.cpItemWhy('op', ['点滴・ドレーンを抜こうとする行動を観察する'], [], null, false)[0], /治療が中断/);
  assert.doesNotMatch(app.cpEducationLines('合併症が心配です', false)[0].line, /術後/);
});

test('疾患の観点は記録に合う呼び名で出し、当てはまらない観点（骨接合術の患者に人工骨頭の脱臼）は出さない', () => {
  const t = '大腿骨転子部骨折と診断され、観血的骨接合術(γネイル)を受けた。';
  const v = app.apMissingViews(t, 4).map(x => x.text).join('');
  assert.doesNotMatch(v, /人工骨頭|頸部/);
  assert.match(app.apMissingViews(t, 3).map(x => x.text).join(''), /^大腿骨転子部骨折では/);
  assert.match(app.apMissingViews('人工骨頭置換術を受けた', 4).map(x => x.text).join(''), /脱臼/);
});

test('検査の材料：患者の性別・産科・手術の有無を記録から読む', () => {
  const p = app.cvPatientProfile({ items: [{ text: '産褥1日目。男児を出産。' }] });
  assert.ok(p.female && !p.male && p.obstetric);
  assert.ok(app.cvPatientProfile({ items: [{ text: '左前腕に内シャント造設術施行。' }] }).surgical);
  assert.equal(app.cvCitedFragment('この患者では、手術による組織損傷（O-1）', 'この患者では、手術による組織損傷'.length), '手術による組織損傷');
});
