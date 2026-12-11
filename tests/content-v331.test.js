'use strict';
// v.331 Content of the assessment: one certainty per problem, no overreach from one event, the main causal path of pain
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./app-helpers');
const app = loadApp();
const load = name => {
  const f = fs.readdirSync(path.join(__dirname, 'golden/cases')).find(x => x.includes(name));
  const text = fs.readFileSync(path.join(__dirname, 'golden/cases', f), 'utf8').replace(/\r\n?/g, '\n');
  const cp = { id: 'p1', title: 'T', sourceText: text, items: Array.from(app.classifyTextByRules(text)).map((c, i) => ({ id: 'c' + i, text: c.text, type: c.type, timestamp: c.timestamp, hendersonIds: Array.from(c.hendersonIds) })) };
  app.cpEnsureBuilt(cp);
  return cp;
};

test('今ある問題として立てた問題を、推論の段落で「可能性…これだけでは言えない」と弱めない', () => {
  const d = app.buildFocusDraft(load('脳梗塞_架空'), 2);
  if (/嚥下障害が現在の問題/.test(d.focusProblem)) assert.doesNotMatch(d.focusAnalysis, /嚥下障害の可能性を考える。ただし、これだけで/);
});

test('一度の転倒だけから「ふらつきがあり、転倒しやすい」と決めつけない', () => {
  const t = app.buildFocusDraft(load('患者36'), 4).focusAnalysis;
  assert.doesNotMatch(t, /人混みの中で転倒し[^。]*から、ふらつきや動作の不安定さがある/);
});

test('術後・骨折の痛みは、安静を経由した連鎖にしない（安静は「あわせて」の要因）', () => {
  const t = app.buildFocusDraft(load('患者36'), 4).focusAnalysis;
  assert.doesNotMatch(t, /をきっかけに、安静による活動量の低下[^。]*が生じ、痛み/);
});

test('v.332 看護問題ごとに一つの筋で語る（痛みの文がまとまり、可動性の文の前に来る）・連鎖は回り道しない', () => {
  const t = app.buildFocusDraft(load('患者36'), 4).focusAnalysis.split('\n');
  const firstMob = t.findIndex(l => /移動・活動の制限があると考える/.test(l));
  const lastPain = t.map((l, i) => (/疼痛があると考える|痛みが動作によって強まって/.test(l) ? i : -1)).filter(i => i >= 0).pop();
  assert.ok(firstMob > lastPain, `${lastPain} < ${firstMob}`);
  assert.doesNotMatch(t.join('\n'), /排便の滞り[^。]*さらに栄養の不足[^。]*身体可動性障害/);
  assert.doesNotMatch(t.join('\n'), /不安として不安/);
});

test('v.334 所見の組み合わせ（右の脳の障害＋左側の食べ残し → 左半側空間無視の可能性）を読む', () => {
  const t = app.buildFocusDraft(load('脳梗塞_架空'), 2).focusAnalysis;
  assert.match(t, /左半側空間無視/);
});

test('v.334 看護師の日常の行動（訪室・測定・配膳）は経過として並べず、判定保留でも今ある問題があれば援助を始めると書く・ほかの欲求の経過は入れない', () => {
  const g = app.buildFocusDraft(load('胃がん_A氏'), 14).focusAnalysis;
  assert.doesNotMatch(g, /朝のあいさつで訪室|、配膳/);
  const h = app.buildFocusDraft(load('心不全_B氏'), 1).focusAnalysis;
  assert.doesNotMatch(h, /歩行距離は入院2日目/);
});

test('v.335 チャッピーの評価への対応：摂取量の低下に複数の原因を束ね、主食6割（O-3）・本人の言葉（S-1）・口角の残渣（O-5）を使い、食事の動作を分け、本人と家族の希望の違いを書く', () => {
  const cp = load('脳梗塞_架空');
  const t = app.buildFocusDraft(cp, 2).focusAnalysis;
  // v.342: 原因ごとに仕組みをつけた文に置き換えた
  assert.match(t, /食事の摂取量の低下（O-3）には、[^。]*飲み込みにくさ（O-4）によって[^。]*だるさ・疲れ[^。]*麻痺や見落とし（O-6）によって[^。]*が重なって関わっていると考える/);
  assert.match(t, /「前みたいに普通に食べたい/);
  assert.match(t, /口のまわりの食べ残しに気付くこと（O-5）/);
  assert.match(t, /本人と家族で異なっている/);
  assert.doesNotMatch(t, /副菜を残すことがあること（O-6）から、食事の摂取量が少なく/); // 嚥下だけで説明する文は残さない
  assert.doesNotMatch(t, /高齢/); // 69歳の本人に「高齢」を当てない（夫の72歳を本人の年齢にしない）
  assert.doesNotMatch(t, /食べられない原因/);
});

test('v.336 尿量の十分な記録で排泄を判断する／計画の問題と推論の確からしさをそろえる／咳のときの胸痛を食事量低下の原因にしない', () => {
  const t3 = app.buildFocusDraft(load('急性骨髄性白血病'), 3).focusAnalysis;
  assert.doesNotMatch(t3, /排泄は、入院前の記録がないうえ、入院後の充足を判断できる直接の記録/);
  const d = app.buildFocusDraft(load('事例1_肺炎'), 2);
  assert.doesNotMatch(d.focusAnalysis, /栄養摂取量の不足の可能性はあるが、判断できる情報が足りない/);
  assert.doesNotMatch(d.focusProblem + d.focusAnalysis, /痛みによる食事量の低下|痛みにより、食事が十分にとれず/);
});

test('v.336 記録のない欲求に問題を置かず、記録のある関連欲求で説明する／病気の原因（転倒・骨密度）を別の問題の関連因子に並べない', () => {
  const cp = load('小児喘息');
  assert.match(app.buildFocusDraft(cp, 1).focusProblem, /#1 活動耐性低下/);
  assert.doesNotMatch(app.buildFocusDraft(cp, 4).focusProblem, /#1 活動耐性低下/);
  const t = app.buildFocusDraft(load('認知症大腿骨骨折'), 2);
  assert.doesNotMatch(t.focusProblem + t.focusAnalysis, /栄養摂取量不足の関連因子として[^。]*転倒による外力/);
});

test('v.337 8つの問いの「できる・できない」と「なぜ」を欲求を問わず書く（働きの分解と、体力・意思力・知識の三つ）', () => {
  const t1 = app.buildFocusDraft(load('事例1_肺炎'), 1).focusAnalysis;
  assert.match(t1, /呼吸を働きに分けてみると、[^。]*横になって楽に呼吸すること（S-\d+）[^。]*に難しさがある/);
  assert.match(app.buildFocusDraft(load('事例1_肺炎'), 5).focusAnalysis, /睡眠を働きに分けてみると/);
  const t3 = app.buildFocusDraft(load('心不全_B氏'), 14).focusAnalysis;
  assert.match(t3, /体力・意思力・知識に分けると、体力の面では[^。]*知識の面では[^。]*。?[^。]*分かるように説明し練習の機会をつくることが必要である/);
  // 「息切れなし」のような否定の記録は難しさにしない
  assert.equal(app.rcFuncParts({ items: [{ id: 'a', type: 'o', text: '歩行時の息切れなし。室内気でSpO2 97%。', hendersonIds: [1], timestamp: '入院2日目' }] }, 1, {}), '');
});

test('v.338 教員の目の採点：記録を並べるだけより、解釈・原因・予測・援助を書いた文章を高く採点する／「不全麻痺」を全身麻酔と読まない', () => {
  const list = app.cvTeacherScore('入院1日目はSpO2 90%（O-1）。入院3日目はSpO2 94%（O-2）。呼吸は満たされていない。');
  const good = app.cvTeacherScore('SpO2は90%から94%へ上がった（O-1・O-2）が、「動くと苦しい」（S-1）と話しており、動いたときの息苦しさが残っていると考える。その背景には、肺炎による痰のたまりがあり、酸素の取り込みを妨げている。このままでは活動量が落ち、筋力の低下につながるおそれがある。以上から、呼吸は満たされていないと判断する。息苦しさに合わせて休息をはさみ、痰を出しやすくする援助が必要である。よって、肺炎により、息苦しさがある。');
  assert.ok(good.total > list.total + 30, `${good.total} vs ${list.total}`);
  assert.doesNotMatch(app.buildFocusDraft(load('脳梗塞_A氏75歳'), 1).focusAnalysis, /全身麻酔を受けており/);
});

test('v.339 記録の値・所見・経過・背景・本人の言葉に、基準値や定義に照らした意味を添える', () => {
  const r = s => app.inInterpretLines([s], { items: [{ id: 'a', type: 'o', text: '体温38.4℃', hendersonIds: [7] }] }, 1)[0];
  assert.match(r('入院8日目は脈拍110回であった（O-7）。'), /100回\/分以上の頻脈であり、発熱により/);
  assert.match(r('室内気でSpO2 88%（O-2）。'), /90%未満で、呼吸不全にあたる/);
  assert.doesNotMatch(r('術後2日目はSpO2 98%である（O-7）。'), /酸素を使っている/); // SpO2 の「O2」を酸素投与と読まない
  assert.match(r('経過をみると、食事の摂取量は入院3日目の8割から入院8日目の2割へ減った（O-4・O-5）。'), /食べられる量が減ってきており/);
  assert.match(app.inInterpretLines(['産褥1日目は「座るのが一番痛いです」（S-1）と話していた。'], { items: [] }, 4)[0], /「座るのが一番痛いです」という言葉は、体の苦痛を感じており/);
  assert.doesNotMatch(app.inInterpretLines(['入院前は、排便 1回/日 便秘なし（O-1）。'], { items: [] }, 3)[0], /もともと便秘/);
  assert.match(app.inInterpretLines(['入院前は、職業は元会社員で現在は年金生活（O-1）。'], { items: [] }, 12)[0], /仕事を退いており/);
});

test('v.340 解釈の精度：術直後の発熱、動いたときのSpO2、家族の言葉を本人の言葉と読まない、尺度（JCS・HDS-R・NYHA など）、高齢者のHbA1c', () => {
  const one = (s, cp = { items: [] }, n = 1) => app.inInterpretLines([s], cp, n)[0];
  const op = { items: [{ id: 'a', type: 'o', text: '人工骨頭置換術を施行', hendersonIds: [4] }] };
  assert.match(one('手術当日は体温37.6℃であった（O-1）。', op, 7), /手術の直後は手術による炎症反応/);
  assert.match(one('歩行器で病棟トイレまで歩行、SpO2 88%まで低下（O-2）。'), /動作のときの目安とされる88%/);
  assert.doesNotMatch(one('母は「こわいって言ってました」（S-1）。', { items: [] }, 10), /という言葉は/);
  assert.match(one('JCS I-3（O-1）。', { items: [] }, 10), /意識がはっきりしない状態/);
  assert.match(one('HDS-R 12点（O-1）。', { items: [] }, 10), /認知症が疑われる範囲/);
  assert.match(one('NYHA分類 III度（O-1）。', { items: [] }, 4), /普通より軽い動作/);
  assert.match(one('HbA1c 8.0%（O-1）。', { items: [{ id: 'b', type: 'o', text: '82歳', hendersonIds: [] }] }, 2), /高齢者では低血糖を避けるため/);
  assert.match(one('入院時は「今週は仕方ない。でも長く入院するのは困る」（S-1）と話していた。', { items: [] }, 12), /受け入れようとしている/);
});

test('v.341 解釈の知識の追加：産褥（子宮底・悪露）、小児の年齢別バイタル、嚥下の評価、起立性低血圧、ドレーン排液、創、痰、腸の音、BNP、ショックインデックス', () => {
  const one = (s, t, n = 1) => app.inInterpretLines([s], { items: [{ id: 'a', type: 'o', text: t, hendersonIds: [] }] }, n)[0];
  assert.match(one('産褥5日目は赤色悪露が持続（O-1）。', '褥婦 30歳'), /通常は3日ほどで褐色に変わる/);
  assert.doesNotMatch(one('脈拍150回/分、呼吸数50回/分（O-1）。', '生後3か月の男児'), /頻脈|頻呼吸/); // 乳児の目安の範囲
  assert.match(one('RSST 2回（O-1）。', '80歳'), /3回未満/);
  assert.match(one('臥位 132/70mmHg、立位 108/62mmHg（O-1）。', '80歳'), /起立性低血圧にあたり/);
  assert.match(one('ドレーン排液は混濁していた（O-1）。', '術後'), /縫合不全/);
  assert.match(one('術後2日目は創部に軽度腫脹と熱感（O-1）。', '術後'), /治る過程の炎症/);
  assert.match(one('桃色の泡沫状の痰（O-1）。', '80歳'), /肺水腫/);
  assert.match(one('腸蠕動音は減弱（O-1）。', '80歳'), /腸の動きが落ちている/);
  assert.match(one('BNP 85pg/mL（O-1）。', '80歳'), /35pg\/mL以上/);
  assert.match(one('脈拍120回/分、血圧96/50mmHg（O-1）。', '分娩 30歳'), /ショックインデックス/);
});

test('v.342 原因の知識：状態ごとに記録にある原因を、記録の番号と仕組みをつけて重ねて書く', () => {
  const t = app.buildFocusDraft(load('事例1_肺炎'), 2).focusAnalysis;
  assert.match(t, /食事の摂取量の低下（[SO]-\d+）には、[^。]*発熱[^。]*によって体力を消耗し、食欲が落ちること[^。]*が重なって関わっていると考える/);
  const cp = { items: [{ id: 'a', type: 'o', text: '術後3日目 排便なし。ベッド上安静。オキシコドン内服中。', hendersonIds: [3], timestamp: '術後3日目' }] };
  const s = app.ckCauseSentences(cp, 3, { a: 'O-1' })[0];
  assert.match(s, /排便の滞り（O-1）には、安静による活動量の低下（O-1）によって体を動かす量が減り/);
  assert.match(s, /医療用麻薬（「オキシコドン」O-1）によって腸の動きが抑えられること/);
  // 打ち消された記録（「むせなし」）は原因にしない
  assert.doesNotMatch(app.ckCauseSentences({ items: [{ id: 'b', type: 'o', text: '食事は3割摂取。むせなし。', hendersonIds: [2], timestamp: '入院2日目' }] }, 2, { b: 'O-1' }).join(''), /飲み込みにくさ/);
});

test('v.343 選択と解釈・原因の強化：解釈のない記録の文を減らし、薬の説明を一文にし、発熱・排尿・役割などの原因も書く', () => {
  const lines = app.inDropListing(['入院1日目はSpO2 91%であった（O-1）。', 'SpO2は91%（O-1）と低く、酸素の取り込みが十分でないと考える。']);
  assert.equal(lines.length, 1);
  assert.match(app.inDropListing(['今回は、肺炎と診断された（O-1）。', '肺炎（O-1）により酸素の取り込みが落ちていると考える。'])[0], /今回は/); // 背景の文は残す
  const cp = { items: [{ id: 'a', type: 'o', text: '術後1日目 体温38.0℃。膀胱留置カテーテル挿入中。', hendersonIds: [7], timestamp: '術後1日目' }] };
  const s = app.ckCauseSentences(cp, 7, { a: 'O-1' })[0];
  assert.match(s, /^発熱（O-1）には、/);
  assert.match(s, /手術による炎症反応/);
  assert.doesNotMatch(s, /尿路の感染（/); // 管があるだけで尿路感染とは書かない
});

test('v.344 関連づけ：問題の根拠の記録を二つ結んで今の状態を言い、満たされていない欲求では「一方で」保たれていることを援助に生かす', () => {
  const its = [{ id: 'a', type: 'o', text: '清拭時に息切れあり、途中で休憩をとりながら実施', hendersonIds: [4], timestamp: '入院3日目' }, { id: 'b', type: 's', text: '「こんなに足が弱っとるとは思わんかった」と話す', hendersonIds: [4], timestamp: '入院3日目' }, { id: 'c', type: 'o', text: '歩行は自立している', hendersonIds: [4], timestamp: '入院3日目' }];
  const out = app.ckLinkSentences({ items: its }, 4, { a: 'O-1', b: 'S-1', c: 'O-2' }, ['息切れがある（O-1）。'], [{ problem: '活動耐性低下', note: '動くと息切れ・疲れが強く、活動を続けられない', evidenceIds: ['a', 'b'] }], true);
  assert.match(out.join(''), /（O-1）と、「こんなに足が弱っとるとは思わんかった」という言葉（S-1）を合わせると、動くと息切れ・疲れが強く、活動を続けられない状態にあると考える/);
  assert.match(out.join(''), /一方で、歩行は自立している（O-2）ことから、自分で行える動作が残っていると考えられ/);
  // 家族の言葉や赤ちゃんの記録は本人の根拠にしない
  const fam = app.ckLinkSentences({ items: [{ id: 'd', type: 's', text: '妻「本人は眠れていない」', hendersonIds: [5] }, { id: 'e', type: 'o', text: '児の排便3回', hendersonIds: [5] }] }, 5, { d: 'S-1', e: 'O-1' }, [], [{ problem: '睡眠', note: '眠れていない', evidenceIds: ['d', 'e'] }], true);
  assert.equal(fam.length, 0);
});
