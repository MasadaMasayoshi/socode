// 文章の自然さ（v.299）。アセスメント・看護計画の文を、記録の事実をもとに読みやすく整える。
// ・記録の言い回し（略語・書き癖・測定値の書き方）を、文章にするときだけ言い換える（記録そのものは変えない）
// ・注意機構（js/21）の概念・因果・異常の判定で、前の文との関係を読み、接続語（そのため／一方／しかし）を選ぶ
// ・語尾の強さを根拠に合わせ、同じ語尾を続けない。お手本の文章から学んだ文体（語尾・接続語の好み）に合わせる
// ・同じ記録を二度引くときは番号で指す。長すぎる文は分ける
// ・修正提案の「言い換え：」と、画面の「不自然」ボタンで足した規則を、全患者の文に使う
// 出力は毎回同じ（確率的な生成をしない）。記録にない事実は作らない。
    (window.APP_FILE_VERSIONS = window.APP_FILE_VERSIONS || {})['23'] = 'v.312'; // Version stamp (scripts/stamp-version.js)

    // 6. 略語・書き癖の言い換え（文章にするときだけ）
    const NAT_ABBREV = [
      [/幅吐/g, '嘔吐'],
      [/周\s*(\d+)\s*回/g, '週$1回'],
      [/(?<![A-Za-z])BP(?=\s*[:：]?\s*\d)/g, '血圧'],
      [/(?<![A-Za-z])(?:HR|PR)(?=\s*[:：]?\s*\d)/g, '脈拍'],
      [/(?<![A-Za-z])(?:KT|BT)(?=\s*[:：]?\s*\d)/g, '体温'],
      [/(?<![A-Za-z])RR(?=\s*[:：]?\s*\d)/g, '呼吸数'],
      [/(?<![A-Za-z])ope(?![A-Za-z])/gi, '手術'],
      [/(?<![A-Za-z])DIV(?![A-Za-z])/g, '点滴'],
      [/(?<![A-Za-z])Pt(?![A-Za-z])/g, '患者'],
      [/肺\s*Air\s*入り\s*良好/g, '肺の空気の入りは良好'],
      [/肺\s*Air\s*入り/g, '肺の空気の入り'],
      [/Air\s*入り/g, '空気の入り'],
      [/([^\s（(、。]{1,10})\s*[（(]\s*[-－ー]\s*[）)]/g, '$1なし'],
      [/([^\s（(、。]{1,10})\s*[（(]\s*[+＋]{1,3}\s*[）)]/g, '$1あり'],
      // 酸素の条件を前に出す：「SpO2 94%(酸素2L/分)」→「酸素2L/分投与下でSpO2 94%」
      [/(SpO2|Spo2|SPO2)\s*(\d{2,3})\s*%\s*[（(]\s*(?:酸素|O2)\s*([\d.]+\s*L(?:\s*\/\s*分|\/min)?)[^）)]*[）)]/g, '酸素$3投与下で$1 $2%'],
      [/(SpO2|Spo2|SPO2)\s*(\d{2,3})\s*%\s*[（(]\s*(?:室内気|室内空気|RA|ルームエアー?)\s*[）)]/g, '室内気で$1 $2%'],
      [/[●◎◆■□]\s*/g, ''],
      [/(あり|なし)\1/g, '$1']
    ];
    function natAbbrev(t) {
      let x = String(t || '');
      NAT_ABBREV.forEach(([re, to]) => { x = x.replace(re, to); });
      return x;
    }
    // 修正提案の「言い換え：」と「不自然」ボタンで足した規則（全患者に使う）
    function natRewrite(t) {
      let x = String(t || '');
      const list = typeof ctxRewrites === 'function' ? ctxRewrites() : [];
      list.forEach(r => { if (r.from) x = x.split(r.from).join(r.to); });
      return x;
    }
    // 1. 記録の一節を、文章に入れる形に整える（欄の記号・SOAPの見出し・略語）
    function natFact(t) {
      return natRewrite(natAbbrev(String(t || '').replace(/^\s*[SOAP]\s*[)）:：]\s*/, '')));
    }

    // 9. 文体（お手本の文章から学ぶ語尾・接続語の好み）
    const NAT_STYLE_KEY = 'nursing_nat_style';
    const NAT_ENDINGS = ['と考える', 'と考えられる', 'と推察される', 'とアセスメントできる', 'と判断できる'];
    const NAT_CONNECTORS = ['また、', 'さらに、', '一方、', 'しかし、', 'そのため、', 'このことから、', 'よって、', '加えて、'];
    let NAT_STYLE = null;
    function natStyle() {
      if (NAT_STYLE) return NAT_STYLE;
      try { NAT_STYLE = JSON.parse((typeof localStorage !== 'undefined' && localStorage.getItem(NAT_STYLE_KEY)) || 'null') || null; } catch (e) { NAT_STYLE = null; }
      if (!NAT_STYLE || typeof NAT_STYLE !== 'object') NAT_STYLE = { endings: {}, connectors: {}, samples: 0 };
      return NAT_STYLE;
    }
    // お手本の文章から、語尾と接続語の使い方を数える（文の中身は保存しない）
    function natLearnStyle(text, { save = true } = {}) {
      const st = natStyle();
      const sents = String(text || '').normalize('NFKC').split(/(?<=[。！？])/).map(x => x.trim()).filter(x => x.length > 4);
      let n = 0;
      sents.forEach(s => {
        const e = NAT_ENDINGS.find(k => new RegExp(`${k}。?$`).test(s));
        if (e) { st.endings[e] = (st.endings[e] || 0) + 1; n++; }
        const c = NAT_CONNECTORS.find(k => s.startsWith(k));
        if (c) st.connectors[c] = (st.connectors[c] || 0) + 1;
      });
      st.samples = (st.samples || 0) + (n ? 1 : 0);
      if (save) { try { if (typeof localStorage !== 'undefined') localStorage.setItem(NAT_STYLE_KEY, JSON.stringify(st)); } catch (e) { /* 保存できなくても、この画面では反映する */ } }
      return { sentences: sents.length, endings: n, style: st };
    }
    function natResetStyle() { NAT_STYLE = { endings: {}, connectors: {}, samples: 0 }; try { if (typeof localStorage !== 'undefined') localStorage.removeItem(NAT_STYLE_KEY); } catch (e) { /* なし */ } }
    // 語尾の候補を、学んだ文体で好まれる順に並べる（学んでいなければ既定の順）
    function natEndingOrder() {
      const st = natStyle(), total = Object.values(st.endings || {}).reduce((a, b) => a + b, 0);
      if (total < 3) return NAT_ENDINGS.slice();
      return NAT_ENDINGS.slice().sort((a, b) => (st.endings[b] || 0) - (st.endings[a] || 0));
    }

    // 2. 接続語。注意機構で、前の文と今の文の関係（原因→結果・良い所と悪い所の対比）を読む
    const NAT_POSITIVE = /保たれ|改善|できている|できた|良好|問題な|自立して|安定して|軽くなって|軽度と|軽減|みられない|認めない/;
    function natFactOf(t) { try { return typeof ctxFact === 'function' ? ctxFact(String(t)) : null; } catch (e) { return null; } }
    function natRelation(prev, cur) {
      const a = natFactOf(prev), b = natFactOf(cur);
      if (!a || !b) return '';
      const aBad = a.abnormal && a.abnormal.size, bBad = b.abnormal && b.abnormal.size;
      const shared = [...(a.concepts || [])].some(k => b.concepts && b.concepts.has(k) && k !== 'surgery' && k !== 'age');
      // v.312: 対比の接続語は、前の文の問題と今の文が同じ事柄（概念）を述べているときだけ（話題の違う文を「一方、」「しかし、」でつながない）
      const badShared = (x, y) => [...(x.abnormal || [])].some(k => y.concepts && y.concepts.has(k) && k !== 'surgery' && k !== 'age');
      if (aBad && !bBad && NAT_POSITIVE.test(cur) && !NAT_POSITIVE.test(prev) && badShared(a, b)) return '一方、';
      if (!aBad && NAT_POSITIVE.test(prev) && bBad && shared && badShared(b, a) && !NAT_POSITIVE.test(cur)) return 'しかし、';
      const causes = typeof CTX_CAUSES !== 'undefined' ? CTX_CAUSES : [];
      // 原因→結果は、今の文が記録を引かずに、この先の心配（〜おそれがある）を述べるときだけ
      if (aBad && bBad && !/（[SO]-\d/.test(cur) && /おそれがある。$/.test(cur) && causes.some(([x, y]) => a.abnormal.has(x) && b.abnormal.has(y) && x !== y)) return 'そのため、';
      return '';
    }
    const NAT_LEAD = /^(?:ただし、|また、|さらに、|一方、|しかし、|そのため、|このことから、|よって、|加えて、|以上から、|その背景には|この要因として|これは|それは|今後は|この状態が続くと|入院前は|今回は|入院後は|術前は|術後|手術当日|入院時|入院\d|生活の背景として|「|優先して|一般に|この患者では|以上から|よって|経過とともに)/;

    // 4. 同じ記録を二度引くときは、番号で指す
    function natDedupeCitations(lines) {
      // 先に、引いた記録（「言葉」や記録の一節＋番号）を出てくる順に集める
      const seen = [];
      lines.forEach((line, li) => { const re = /([^、。「」（）]{6,60}|「[^」]{6,80}」)（([SO]-\d+(?:・[SO]-\d+)*)）/g; let m; while ((m = re.exec(line)) !== null) seen.push({ li, at: m.index, lab: m[2], key: m[1].replace(/[「」\s]/g, '').slice(-12) }); });
      // 文の頭で根拠として引く記録（「〜（O-5）より、」「〜（S-1）という言葉」）が、前に引いた記録と同じなら番号で指す
      return lines.map((line, li) => line.replace(/(^|。)([^。「」（）]{10,80}|「[^」]{6,80}」)（([SO]-\d+(?:・[SO]-\d+)*)）(より、|という言葉)/g, (m, head, body, lab, tail, off) => {
        const key = body.replace(/[「」\s]/g, '').slice(-12);
        const at = off + head.length;
        const hit = seen.some(x => x.lab === lab && x.key === key && (x.li < li || (x.li === li && x.at < at)));
        if (!hit) return m;
        // v.310: 二度目の言葉は「この言葉（S-2）から」と指す（「（S-2）の言葉から」と指す語のない形にしない）
        return tail === 'より、' ? `${head}${/^「/.test(body) ? 'この言葉' : 'この記録'}（${lab}）から、` : `${head}この言葉（${lab}）`;
      }));
    }

    // 5. 長すぎる文を分ける（「〜であり、」「〜ており、」「〜があり、」の所で、前後が十分に長いとき）
    function natSplitLong(s, max = 90) {
      if (s.length <= max) return s;
      const cands = [];
      const re = /(であり|ており|があり)、/g;
      let m;
      while ((m = re.exec(s)) !== null) {
        const before = s.slice(0, m.index);
        const open = (before.match(/[「（(]/g) || []).length - (before.match(/[」）)]/g) || []).length;
        if (open > 0) continue;
        const left = m.index + m[0].length, right = s.length - left;
        if (m.index >= 25 && right >= 25) cands.push({ i: m.index, len: m[0].length, w: m[1], d: Math.abs(m.index - s.length / 2) });
      }
      if (!cands.length) return s;
      const c = cands.sort((x, y) => x.d - y.d)[0];
      const end = { であり: 'である。', ており: 'ている。', があり: 'がある。' }[c.w];
      return s.slice(0, c.i) + end + s.slice(c.i + c.len);
    }

    // 3. 語尾：根拠の強さに合わせ、同じ語尾を3回続けない。学んだ文体の語尾を使う
    function natEndingOf(s) { return NAT_ENDINGS.find(k => new RegExp(`${k}。$`).test(s)) || ''; }
    function natSetEnding(s, e) { const cur = natEndingOf(s); return cur ? s.replace(new RegExp(`${cur}。$`), `${e}。`) : s; }
    function natEndings(lines) {
      const order = natEndingOrder();
      const st = natStyle(), learned = Object.values(st.endings || {}).reduce((a, b) => a + b, 0) >= 3;
      const out = lines.map(s => {
        let e = natEndingOf(s);
        if (!e) return s;
        // 可能性を述べる文は「判断できる」と言い切らない
        if (/可能性|かもしれ|おそれ/.test(s) && e === 'と判断できる') return natSetEnding(s, order.find(k => k !== 'と判断できる'));
        // 学んだ文体で使われない語尾は、好まれる語尾に置き換える
        if (learned && !(st.endings[e] > 0)) return natSetEnding(s, order[0]);
        return s;
      });
      // 同じ語尾が3文続くとき、真ん中を次の候補に替える
      for (let i = 2; i < out.length; i++) {
        const e = natEndingOf(out[i]);
        if (e && e === natEndingOf(out[i - 1]) && e === natEndingOf(out[i - 2])) {
          const alt = order.find(k => k !== e && !(k === 'と判断できる' && /可能性|おそれ/.test(out[i - 1]))) || e;
          out[i - 1] = natSetEnding(out[i - 1], alt);
        }
      }
      return out;
    }

    // 文章全体を整える。units は [{ text, kind }]（kind はアセスメントの文の種類。なくてもよい）
    function natPolish(units) {
      const list = (units || []).map(u => (typeof u === 'string' ? { text: u, kind: '' } : { text: u.text, kind: u.kind || '' }));
      // 言い換え・略語
      list.forEach(u => { u.text = natRewrite(natAbbrev(u.text)); });
      // 接続語
      const pref = natStyle().connectors || {};
      for (let i = 0; i < list.length; i++) {
        const u = list[i], p = list[i - 1];
        if (!p) { u.text = u.text.replace(/^(?:また|さらに|加えて)、/, ''); continue; }
        // 話題（文の種類）が変わる所の「また、」は外す
        if (/^また、/.test(u.text) && p.kind && u.kind && p.kind !== u.kind) { u.text = u.text.replace(/^また、/, ''); continue; }
        // 「また、」が続くときは、2つ目を「さらに、」（学んだ文体で「加えて、」が多ければそれ）にする
        if (/^また、/.test(u.text) && /^また、/.test(p.text)) { u.text = u.text.replace(/^また、/, (pref['加えて、'] || 0) > (pref['さらに、'] || 0) ? '加えて、' : 'さらに、'); continue; }
        // 対比・原因の接続語は、同じ種類の文が続くとき（現状・変化・原因・強みの中）だけに付ける
        if (NAT_LEAD.test(u.text) || !(p.kind && u.kind && p.kind === u.kind && ['now', 'cause', 'change', 'strength', 'predict'].includes(u.kind)) && !(!p.kind && !u.kind)) continue;
        const rel = natRelation(p.text, u.text);
        if (rel && !p.text.startsWith(rel)) u.text = rel + u.text;
      }
      let lines = list.map(u => natSplitLong(u.text));
      lines = natDedupeCitations(lines);
      lines = natEndings(lines);
      return lines;
    }

    // 7. 自然さのチェック（全事例のテストと、画面の表示で使う）。見つかった言い回しの種類と件数を返す
    const NAT_CHECKS = [
      ['推察の重ね書き', /必要があると(?:推察され|考えられ|判断でき|アセスメントでき|考え)る/g],
      ['主語の二重', /は「[^」]+」の項で述べた状態が/g],
      ['名詞止め', /一般に、[^。]*状態。/g],
      ['看護問題名に「起こす」', /リスク状態[^、。]*を起こすおそれ/g],
      ['「〜か」に続く述語', /か(?:は|が)保たれ/g],
      ['観察項目の語尾の崩れ', /まずを|てを観察/g],
      ['活用の崩れ', /(?:し|され)であった/g],
      ['助詞の重複', /(?<![ぁ-ん])(の|を|が|に)\1(?![ぁ-ん])/g],
      ['句読点の重複', /[、。]{2,}|、。|。、/g],
      ['空の括弧', /（\s*）|「\s*」/g],
      ['記号の混入', /[●◎◆■□]/g],
      ['「また、」の連続', /また、[^。]*。\n?また、[^。]*。\n?また、/g],
      // v.303: 経過の記録（「入院前 独歩 → 術後5日目 車椅子」）の片側だけを引いた矢印の残り
      ['矢印の残り', /(?:は|、|。|^)\s*→/gm]
    ];
    function natCheck(text) {
      const t = String(text || '');
      const out = [];
      NAT_CHECKS.forEach(([name, re]) => { const m = t.match(re); if (m) out.push({ name, count: m.length, sample: m[0] }); });
      return out;
    }

    // 8. 「不自然」ボタン：直した文から、変わった所だけを言い換えの規則にする（どの患者にも当てはまる短い言い方だけ）
    const NAT_FLAGS_KEY = 'nursing_nat_flags';
    function natDiffRule(before, after) {
      const a = String(before || ''), b = String(after || '');
      if (!a || !b || a === b) return null;
      let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
      let j = 0; while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
      // 前後に1〜2字の文脈を足して、言い換えが別の所に当たりにくくする
      const s = Math.max(0, i - 2), ea = a.length - j, eb = b.length - j;
      const from = a.slice(s, Math.min(a.length, ea + 1)), to = b.slice(s, Math.min(b.length, eb + 1));
      if (!from || from.length > 30 || /\d|[SO]-|「|」/.test(from)) return null;
      return { kind: 'rewrite', from, to };
    }
    function natFlags() { try { const v = JSON.parse((typeof localStorage !== 'undefined' && localStorage.getItem(NAT_FLAGS_KEY)) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
    function natAddFlag(sentence, fixed) {
      const list = natFlags().filter(f => f.sentence !== sentence);
      list.push({ sentence: String(sentence).slice(0, 200), fixed: String(fixed || '').slice(0, 200), at: new Date().toISOString() });
      try { if (typeof localStorage !== 'undefined') localStorage.setItem(NAT_FLAGS_KEY, JSON.stringify(list.slice(-100))); } catch (e) { /* なし */ }
      return list;
    }
    // 修正依頼に添える：不自然と指摘された文（言い換えの規則にできなかったもの）
    function natFlagsText() {
      const list = natFlags().filter(f => !f.rule);
      if (!list.length) return '';
      return ['', '【不自然と指摘された文（言い換えの提案をください）】', ...list.slice(-20).map(f => `・${f.sentence}${f.fixed ? `\n　→ 直した文：${f.fixed}` : ''}`), '「言い換え：<不自然な言い方> → <自然な言い方>」の行で返してください（どの患者にも当てはまる言い方だけ）。', ''].join('\n');
    }

    function natInitUi() {
      if (typeof document === 'undefined') return;
      document.getElementById('btn-learn-style')?.addEventListener('click', async () => {
        let text = '';
        try { if (navigator.clipboard && navigator.clipboard.readText) text = await navigator.clipboard.readText(); } catch (e) { text = ''; }
        if (!text || text.length < 20) {
          if (typeof openDialog !== 'function') return;
          const v = await openDialog({ title: 'お手本の文章から文体を学ぶ', message: '手本にしたいアセスメントの文章を貼り付けてください（先にコピーしておくと、ボタンを押すだけで読み込みます）。語尾と接続語の使い方だけを学び、文の中身は保存しません。', inputValue: '', placeholder: 'お手本の文章', confirmLabel: '学ぶ' });
          if (!v || v === true) return;
          text = String(v);
        }
        const r = natLearnStyle(text);
        const top = natEndingOrder()[0];
        if (typeof showToast === 'function') showToast(r.endings ? `お手本の${r.sentences}文から文体を学びました（よく使う語尾：「${top}」）` : 'お手本から語尾（「〜と考える」など）が見つかりませんでした', r.endings ? 'success' : 'info');
      });
      document.getElementById('btn-reset-style')?.addEventListener('click', () => { natResetStyle(); if (typeof showToast === 'function') showToast('学んだ文体を消しました', 'success'); });
    }
    if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', natInitUi); else natInitUi(); }
if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, { natAbbrev, natRewrite, natFact, natLearnStyle, natResetStyle, natStyle, natEndingOrder, natRelation, natDedupeCitations, natSplitLong, natEndings, natPolish, natCheck, natDiffRule, natFlags, natAddFlag, natFlagsText });
