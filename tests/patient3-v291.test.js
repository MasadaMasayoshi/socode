'use strict';
const test = require('node:test');
const assert = require('node:assert');
const app = require('./app-helpers').loadApp();
const f = t => app.ctxFact(t);

test('v.291 否定の読み：並列（悪心・嘔吐なし）、【項目】なし、漢字の「一」のマイナス、抜去したもの', () => {
  assert.ok(!f('朝食全量摂取【悪心・嘔吐】なし').abnormal.has('nausea'));
  assert.ok(!f('悪心・嘔吐なし').abnormal.has('nausea'));
  assert.ok(!f('【感染症】HBV抗原（一）、HCV抗体（一）').abnormal.has('infection'));
  assert.ok(!f('胃管は退室時に抜去').abnormal.has('drain'));
  assert.ok(f('胃のむかつき感あり').abnormal.has('nausea'));
});

test('v.291 意味の取り違え：家族歴・予防処置・指示・絶食・出血量・手術の予定は、本人の異常に数えない', () => {
  assert.strictEqual(f('祖母を胃がん、父を前立腺がんで亡くしている').abnormal.size, 0);
  assert.ok(!f('入室時に弾性ストッキング着用').abnormal.has('vte'));
  assert.ok(!f('【疼痛時指示】PCA').abnormal.has('pain'));
  assert.ok(!f('【食事】絶飲食').abnormal.has('nutrition'));
  assert.ok(!f('出血量105g').abnormal.has('circulation'));
  assert.ok(!f('「手術の説明は明日だってね」').abnormal.has('surgery'));
  assert.ok(f('ホーマンズ徴候陽性、下肢の腫脹あり').abnormal.has('vte'));
});

test('v.291 時系列：術前の「入院N日目」と術後の値を逆に並べない', () => {
  const t = app.ctxTrends([{ id: 'a', type: 'o', timestamp: '入院1日目', text: 'Alb 4.1 g/dL' }, { id: 'b', type: 'o', timestamp: '手術当日', text: 'Alb 3.5 g/dL' }]);
  assert.match(t[0].sentence, /入院1日目の4\.1から手術当日の3\.5へ/);
  assert.match(t[0].sentence, /低下している/);
});

test('v.291 1回の値だけで「改善」と書かず、術前の言葉の原因に術後の痛みを置かない', () => {
  const it = (id, ts, type, text) => ({ id, timestamp: ts, type, text });
  const a = app.apComposeNeed([it('a', '手術当日', 'o', '疼痛はNRS 2')], 4, () => '').join('');
  assert.ok(!/改善/.test(a)); assert.match(a, /軽度にとどまっている/);
  const items = [it('b', '術前 14:00', 's', '麻酔科の受診から帰室。「手術っていろいろな合併症があるんだね。怖いね」'), it('c', '手術当日', 'o', '帰室時 疼痛はNRS 5')];
  const c = app.apComposeNeed([items[0]], 10, () => '', { allItems: items }).join('');
  assert.match(c, /不安/); assert.ok(!/疼痛（/.test(c));
});

test('v.291 関連図：年齢・性別は必ず図に入り、線は「背景」として書く', () => {
  const map = { nodes: [{ id: 'b', type: 'patient_fact', label: 'A氏 58歳男性' }, { id: 'd', type: 'disease', label: '胃がん' }, { id: 'p', type: 'nursing_problem', label: '不安' }], edges: [{ id: 'e1', source: 'b', target: 'd', relation: 'related_to' }, { id: 'e2', source: 'd', target: 'p', relation: 'causes' }] };
  const ch = app.rmCauseChains(map, 'p');
  assert.ok(ch.some(c => c.some(n => n.id === 'b')));
  assert.strictEqual(app.rmChainConnector(map, map.nodes[0], map.nodes[1]), ' ―背景→ ');
});
