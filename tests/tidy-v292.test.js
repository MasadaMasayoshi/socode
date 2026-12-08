'use strict';
const test = require('node:test');
const assert = require('node:assert');
const app = require('./app-helpers').loadApp();
const HAS_PRIVATE_CASES = require('fs').existsSync(require('path').join(__dirname, 'golden', 'cases')); // 非公開の事例ファイル（.gitignore）がある環境だけで動かす

test('v.292 文章の表記を整える（記録そのものは変えない）', () => {
  const t = app.focusTidy('体温36、5°C、アルコールは周 1 回で、500 mlの缶ビールを 2~3 本。Plt 28.7 万μ/L。●酸素(5L/分で投与。');
  assert.match(t, /36\.5°C/); assert.match(t, /週1回/); assert.match(t, /28\.7万\/μL/);
  assert.ok(!/●/.test(t)); assert.match(t, /\(5L\/分で投与）。$/);
});

test('v.292 主語のない短い断片は前の文に続け、「これは強みである」は強みとしてまとめる', () => {
  const out = app.focusUnify(['挿入部異常なし。抜去、閉塞なし（S-1）。', '睡眠は6時間（O-2）より、睡眠のリズムが保たれている。これは強みである。', '以上から、睡眠は概ね満たされていると判断する。']);
  assert.ok(out.some(x => /挿入部異常なし。抜去、閉塞なし（S-1）。/.test(x)));
  assert.ok(out.some(x => /保たれている。これは強みである。/.test(x)));
});

test('v.292 否定の読み・強みの読み・並列の否定', () => {
  assert.ok(!app.ctxFact('ふらつきなし').abnormal.has('fall'));
  assert.ok(!app.ctxFact('呼吸困難感訴えなし、自力排痰可能').abnormal.has('resp'));
  assert.ok(!app.ctxFact('【疼痛時指示】PCA').abnormal.has('u:オピオイド'));
  const s = app.apComposeNeed([{ id: 'a', type: 'o', timestamp: '入院2日目', text: '宗教: 特別な宗教の信仰はなし' }], 11, () => '').join('');
  assert.ok(!/心の支え/.test(s));
});

test('v.292 関連図の書き出し：出発点だけが違う流れは一つにまとめる（同じ経路を繰り返さない）', { skip: !HAS_PRIVATE_CASES && '非公開の事例ファイルがない環境' }, () => {
  const fs = require('fs'), path = require('path');
  ['事例7_糖尿病足病変_架空.txt', '胃がん_A氏58歳.txt'].forEach(f => {
    const text = fs.readFileSync(path.join(__dirname, 'golden', 'cases', f), 'utf8');
    const cp = { id: 'p', title: 'T', sourceText: text, items: Array.from(app.classifyTextByRules(text)).map((c, i) => ({ id: 'c' + i, text: c.text, type: c.type, timestamp: c.timestamp, hendersonIds: Array.from(c.hendersonIds) })), myAssessments: {}, carePlans: {}, missingChecks: {}, selectedDiagnosisIds: [], diagnosisCandidates: [] };
    app.cpEnsureBuilt(cp);
    const t = app.relationMapExportText(cp);
    t.split(/\n(?=看護問題)/).forEach(block => {
      const tails = (block.match(/流れ\d+：[^\n]*/g) || []).map(l => l.replace(/^流れ\d+：/, '').replace(/^（[^）]*）|^[^→―]*/, ''));
      assert.strictEqual(new Set(tails).size, tails.length, `${f}：同じ経路の流れが重複しない`);
    });
  });
});
