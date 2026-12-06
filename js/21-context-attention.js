// 文脈の注意機構（トランスフォーマーの考え方を、学習済みモデルを使わずに規則で実装する）
// ・記録の一文一文を「事実」とし、概念（痛み・睡眠・せん妄…）と時期（入院前・術後N日）と否定の有無で表す（埋め込み＋位置符号化）。
// ・問い（観察項目・看護問題・欲求）に対して、意味・言葉・因果・時期の4つの見方（マルチヘッド）で関連の強さを測り、
//   softmax で重みに直して、根拠に使う事実を選ぶ（注意）。否定された事実は「ある」の根拠にしない（極性の門）。
// ・事実どうしの注意（自己注意）で、同じことの重複をまとめ、同じ概念の時間による変化（悪化・改善）を見つける。
// 出力は毎回同じ（確率的な生成をしない）。記録にない事実は作らない。
    (window.APP_FILE_VERSIONS = window.APP_FILE_VERSIONS || {})['21'] = 'v.284'; // Version stamp (scripts/stamp-version.js)

    // 概念の辞書（埋め込みの次元）。看護計画・関連図・充足判定で共通に使う。
    const CTX_CONCEPTS = [
      { key: 'pain', label: '疼痛', re: /疼痛|痛み|痛い|痛く|痛む|創痛|NRS|VAS|鎮痛|ロキソ|カロナール|アセリオ|PCA|レペタン|ボルタレン/, bad: /痛|NRS\s*[:：]?\s*[1-9]|VAS\s*[:：]?\s*[1-9]|鎮痛/ },
      { key: 'sleep', label: '睡眠', re: /睡眠|眠れ|眠い|入眠|中途覚醒|熟睡|不眠|眠剤|睡眠薬|マイスリー|レンドルミン|ベルソムラ|デエビゴ|寝つ/, bad: /眠れ(?:な|ず)|不眠|中途覚醒|入眠困難|寝つけ|寝付け|浅眠|眠剤|睡眠薬|マイスリー|レンドルミン|ベルソムラ|デエビゴ/ },
      { key: 'delirium', label: 'せん妄', re: /せん妄|見当識|不穏|つじつま|辻褄|幻視|興奮|ここはどこ|自己抜去|抜こうと/ },
      { key: 'age', label: '高齢', re: /高齢|(?:7[5-9]|[89]\d|1[01]\d)\s*歳/ },
      { key: 'surgery', label: '手術', re: /手術|術後|術式|全身麻酔|腰椎麻酔|硬膜外|人工骨頭|人工関節|置換術|切除術|吻合|OPE|ope/ },
      { key: 'immobility', label: '安静・不動', re: /安静|臥床|牽引|免荷|ベッド上|床上|体動困難|動けな|寝たきり/ },
      { key: 'mobility', label: '活動・移動', re: /歩行|離床|立位|座位|端坐位|移乗|車椅子|歩行器|杖|リハビリ|PT|MMT|筋力|ADL|起き上が/, bad: /介助|できな|困難|低下|MMT\s*[:：]?\s*[0-3]|車椅子|歩行器|ふらつ/ },
      { key: 'fall', label: '転倒', re: /転倒|転落|ふらつ|つまず|よろけ/ },
      { key: 'vte', label: '静脈血栓', re: /血栓|DVT|塞栓|ダイマー|ホーマンズ|弾性ストッキング|フットポンプ|下肢の?腫脹|ふくらはぎ/ },
      { key: 'resp', label: '呼吸', re: /SpO2|呼吸|痰|肺|酸素|咳|喘鳴|息切れ|息苦し|無気肺/, bad: /SpO2\s*[:：]?\s*(?:[0-8]\d|9[0-3])\s*%|痰|咳|喘鳴|息切れ|息苦し|無気肺|酸素(?:投与|吸入|\s*\d)/ },
      { key: 'infection', label: '感染・炎症', re: /発熱|体温|BT|℃|CRP|WBC|白血球|発赤|熱感|感染|排膿|滲出/, bad: /発熱|(?:BT|体温|KT)\s*[:：]?\s*3[89]\.\d|CRP\s*[:：]?\s*(?:[3-9]|\d{2})(?:\.\d)?(?!\s*(?:以下|未満))|発赤|熱感|排膿|感染/ },
      { key: 'nutrition', label: '栄養', re: /食事|摂取|[0-9]割|Alb|アルブミン|TP|体重|BMI|食欲|経口|絶食|栄養/, bad: /(?:食事|摂取)[^。]{0,10}?[0-5]\s*割|摂取量?(?:の)?低下|食欲(?:不振|低下|がない|なし)|絶食|体重(?:の)?減少|Alb\s*[:：]?\s*(?:[0-2]\.\d|3\.[0-4])/ },
      { key: 'bowel', label: '排便', re: /排便|便秘|腸蠕動|腸音|腹部膨満|下剤|緩下|ガス|排ガス|マグミット|酸化マグネシウム/, bad: /便秘|排便(?:なし|がない|が?\s*\d\s*日(?:間)?(?:ない|なし))|腹部膨満|下剤|緩下剤|マグミット|酸化マグネシウム/ },
      { key: 'urine', label: '排尿', re: /排尿|尿量|尿意|失禁|バルーン|尿道カテーテル|導尿|頻尿|残尿/, bad: /バルーン|尿道カテーテル|失禁|頻尿|残尿|尿閉|導尿/ },
      { key: 'skin', label: '皮膚', re: /褥瘡|皮膚|仙骨|踵|圧迫|表皮剥離|ずれ|浮腫/, bad: /褥瘡|発赤|表皮剥離|浮腫|圧迫/ },
      { key: 'anxiety', label: '不安', re: /不安|心配|怖|こわ|恐|落ち込|緊張|気がかり/ },
      { key: 'knowledge', label: '理解・学習', re: /理解|説明|知りたい|教えて|わから|分から|パンフレット|指導|覚え/, bad: /わから|分から|知りたい|教えて|理解(?:不足|が乏し|できな|していな)/ },
      { key: 'family', label: '家族・社会', re: /家族|妻|夫|息子|娘|面会|キーパーソン|同居|独居|介護保険|サービス/, bad: /独居|介護|面会(?:なし|がない)/ },
      { key: 'selfcare', label: 'セルフケア', re: /更衣|清拭|入浴|シャワー|洗髪|整容|歯磨き|口腔|トイレ|介助|自立|見守り/, bad: /介助|できな|困難/ },
      { key: 'circulation', label: '循環', re: /血圧|脈拍|心拍|HR|Hb|ヘモグロビン|出血|貧血|頻脈/, bad: /貧血|出血|Hb\s*[:：]?\s*(?:[0-9]|1[01])\.\d|頻脈|血圧(?:の)?低下|起立性/ },
      { key: 'drain', label: 'ドレーン・ライン', re: /ドレーン|排液|点滴|ルート|ライン|カテーテル|チューブ/ },
      { key: 'med', label: '薬剤', re: /内服|投与|服用|処方|[0-9]\s*mg|錠/ }
    ];
    // 因果の辺（AがBを起こす・強める）。関連図・看護問題の要因の推定に使う一般的な知識。
    const CTX_CAUSES = [
      ['surgery', 'pain'], ['surgery', 'infection'], ['surgery', 'vte'], ['surgery', 'delirium'], ['surgery', 'resp'], ['surgery', 'bowel'], ['surgery', 'immobility'],
      ['age', 'delirium'], ['age', 'fall'], ['age', 'skin'],
      ['pain', 'sleep'], ['pain', 'mobility'], ['pain', 'anxiety'], ['pain', 'delirium'],
      ['sleep', 'delirium'], ['anxiety', 'sleep'], ['anxiety', 'mobility'], ['knowledge', 'anxiety'],
      ['immobility', 'vte'], ['immobility', 'bowel'], ['immobility', 'skin'], ['immobility', 'mobility'], ['immobility', 'resp'],
      ['surgery', 'nutrition'], ['age', 'nutrition'], ['bowel', 'nutrition'], ['pain', 'nutrition'],
      ['nutrition', 'skin'], ['nutrition', 'infection'], ['nutrition', 'mobility'],
      ['med', 'fall'], ['med', 'bowel'], ['delirium', 'fall'], ['mobility', 'fall'], ['mobility', 'selfcare'],
      ['drain', 'infection'], ['urine', 'infection'], ['circulation', 'fall'], ['drain', 'delirium']
    ];
    // 値が大きいほど良いか（+1）、小さいほど良いか（-1）。変化の向き（改善・悪化）を言うために使う。
    // delta：これより小さい差は「変化」と言わない。cond：同じ条件（安静時・動作時など）の値どうしだけを比べる。
    const CTX_MEASURES = [
      { key: 'pain', name: 'NRS', re: /NRS\s*[:：]?\s*(\d{1,2})(?:\s*[〜~\-]\s*\d{1,2})?(?:\s*\/\s*10)?/g, better: -1, delta: 2, cond: true },
      { key: 'resp', name: 'SpO2', re: /SpO2\s*[:：]?\s*(\d{2,3})\s*%/g, better: 1, delta: 2, cond: true },
      { key: 'infection', name: '体温', re: /(?:BT|体温|KT)\s*[:：]?\s*(3\d\.\d)/g, better: -1, from: 37.5, delta: 0.5 },
      { key: 'infection', name: 'CRP', re: /CRP\s*[:：]?\s*(\d+(?:\.\d+)?)(?!\s*(?:以下|未満|\d))/g, better: -1, ratio: 0.3 },
      { key: 'nutrition', name: '食事摂取量', re: /(?:食事|摂取)[^。]{0,12}?(\d{1,2})\s*割/g, better: 1, delta: 2 },
      { key: 'mobility', name: '歩行距離', re: /歩行[^。]{0,12}?(\d{1,4})\s*m(?![a-zA-Z])/g, better: 1, ratio: 0.3 }
    ];
    const CTX_COND = /^[^。、]{0,4}?[（(]?\s*(安静|体動|動作|歩行|体位変換|夜間|離床|リハビリ|酸素|室内気|RA)/;
    // 否定は語のすぐ後ろだけを見る（「痛くて夜は眠れなかった」の「なかった」は痛みの否定ではない）
    const CTX_NEG = /^\s*(?:[はもがの]\s*)?(?:(?:使用|訴え|内服|自覚|出現|増強|症状)(?:は|も)?\s*)?(?:特に|全く|まったく)?\s*(?:なし|無し|ない|なく|なかった|認めず|認めない|見られず|みられず|陰性|\(-\)|（-）|消失)/;

    function ctxNorm(t) { return String(t == null ? '' : t).normalize('NFKC'); }
    function ctxBigrams(t) {
      const s = ctxNorm(t).replace(/[\s、。・（）()「」:：/／]/g, '');
      const out = new Set();
      for (let i = 0; i < s.length - 1; i++) out.add(s.slice(i, i + 2));
      return out;
    }
    // 時期（位置符号化）：入院前 -100、入院時 -50、手術当日 0、術後N日 N。分からなければ null。
    function ctxDayOf(text, item) {
      if (item && typeof suffDayOf === 'function') { try { const d = suffDayOf(item); if (d !== null && d !== undefined) return d; } catch (e) { /* 時期は補助 */ } }
      const t = ctxNorm([item && item.timestamp, text].filter(Boolean).join(' '));
      let m = t.match(/術後\s*(\d{1,3})\s*日|POD\s*(\d{1,3})/);
      if (m) return Number(m[1] || m[2]);
      if (/手術当日|術当日|術直後|帰室/.test(t)) return 0;
      if (item && item.assessmentCols && Object.values(item.assessmentCols).includes('preadmission')) return -100;
      if (/入院前|自宅で|普段|以前から|もともと|元々/.test(t)) return -100;
      if (/入院時|入院当日|入院日/.test(t)) return -50;
      m = t.match(/入院\s*(\d{1,3})\s*日目/);
      if (m) return Number(m[1]);
      return null;
    }
    // 事実の表現（埋め込み）を作る。
    function ctxFact(src) {
      const item = src && typeof src === 'object' ? src : null;
      const text = ctxNorm(item ? item.text : src);
      const concepts = new Set(), negated = new Set(), abnormal = new Set();
      // 否定されていない一致があるか（「痛みなし」「眠剤の使用なく」は一致しても「ある」とは数えない）
      const live = (src, t) => { const re = new RegExp(src.source, 'g'); let m; while ((m = re.exec(t))) { if (!CTX_NEG.test(t.slice(m.index + m[0].length))) return true; if (!m[0].length) re.lastIndex++; } return false; };
      CTX_CONCEPTS.forEach(c => {
        if (!c.re.test(text)) return;
        concepts.add(c.key);
        // 異常（問題の側）を示す表現：「眠れなかった」は睡眠の否定ではなく、睡眠の問題がある記録
        if (live(c.bad || c.re, text)) abnormal.add(c.key);
        else if (!live(c.re, text) && c.key !== 'age' && c.key !== 'surgery') negated.add(c.key);
      });
      return { id: item ? item.id : null, item, text, type: item ? item.type : null, day: ctxDayOf(text, item), concepts, negated, abnormal, grams: ctxBigrams(text) };
    }
    function ctxConceptsOf(text) { return ctxFact(text).concepts; }
    function ctxLabel(key) { return (CTX_CONCEPTS.find(c => c.key === key) || {}).label || key; }

    // 4つの見方（ヘッド）
    function ctxHeadSemantic(q, f) {
      if (!q.concepts.size || !f.concepts.size) return 0;
      let n = 0; q.concepts.forEach(k => { if (f.concepts.has(k)) n++; });
      return n / Math.sqrt(q.concepts.size * f.concepts.size);
    }
    function ctxHeadLexical(q, f) {
      if (!q.grams.size || !f.grams.size) return 0;
      let n = 0; q.grams.forEach(g => { if (f.grams.has(g)) n++; });
      return (2 * n) / (q.grams.size + f.grams.size);
    }
    function ctxHeadCausal(q, f) {
      let s = 0;
      CTX_CAUSES.forEach(([a, b]) => {
        if (f.abnormal.has(a) && q.concepts.has(b)) s = Math.max(s, 1);
        else if (q.concepts.has(a) && f.abnormal.has(b)) s = Math.max(s, 0.5);
      });
      return s;
    }
    function ctxHeadTemporal(q, f) {
      if (q.day === null || q.day === undefined || f.day === null) return 0.5;
      return Math.exp(-Math.abs(q.day - f.day) / 3);
    }
    const CTX_MODES = {
      evidence: { sem: 1.0, lex: 0.6, causal: 0.35, time: 0.3 },
      cause: { sem: 0.25, lex: 0.1, causal: 1.2, time: 0.2 },
      trend: { sem: 1.0, lex: 0.2, causal: 0, time: 0.6 }
    };
    // 注意：問いに対して事実ごとの重み（合計1）を返す。positive=true のとき、問いの概念が否定されている事実は重みを落とす。
    function ctxAttend(query, sources, opts = {}) {
      const q = typeof query === 'string' ? ctxFact(query) : query;
      if (opts.concepts) opts.concepts.forEach(k => q.concepts.add(k));
      if (opts.day !== undefined) q.day = opts.day;
      const w = CTX_MODES[opts.mode || 'evidence'];
      const facts = (sources || []).map(s => (s && s.grams ? s : ctxFact(s))).filter(f => f.text.length > 1);
      const scored = facts.map(f => {
        const heads = { sem: ctxHeadSemantic(q, f), lex: ctxHeadLexical(q, f), causal: ctxHeadCausal(q, f), time: ctxHeadTemporal(q, f) };
        let raw = w.sem * heads.sem + w.lex * heads.lex + w.causal * heads.causal + w.time * heads.time * (heads.sem + heads.causal > 0 ? 1 : 0);
        const shared = [...q.concepts].filter(k => f.concepts.has(k));
        if (opts.positive !== false && shared.length && shared.every(k => f.negated.has(k))) raw *= 0.15;
        const top = Object.entries(heads).sort((a, b) => b[1] * (w[b[0]] || 0) - a[1] * (w[a[0]] || 0))[0][0];
        return { fact: f, raw, heads, why: top };
      }).filter(x => x.raw >= (opts.min !== undefined ? opts.min : 0.3));
      const tau = opts.tau || 0.25;
      const mx = scored.reduce((m, x) => Math.max(m, x.raw), 0);
      const z = scored.reduce((s, x) => s + Math.exp((x.raw - mx) / tau), 0) || 1;
      scored.forEach(x => { x.weight = Math.exp((x.raw - mx) / tau) / z; });
      return scored.sort((a, b) => b.raw - a.raw || (b.fact.day || 0) - (a.fact.day || 0));
    }
    // 根拠に使う一文を一つ選ぶ（なければ null）。filter で候補を絞れる。
    function ctxPickFact(query, pool, opts = {}) {
      const ranked = ctxAttend(query, pool, opts).filter(x => !opts.filter || opts.filter(x.fact.text));
      return ranked.length ? ranked[0].fact.text : null;
    }
    // 自己注意：ほぼ同じ内容の事実をまとめ（重複を除く）、残した事実の順序を保つ。
    function ctxDedupe(sources, threshold = 0.72) {
      const facts = (sources || []).map(s => (s && s.grams ? s : ctxFact(s)));
      const kept = [];
      facts.forEach(f => {
        const dup = kept.find(k => ctxHeadLexical(k, f) >= threshold && (k.day === f.day || k.day === null || f.day === null));
        if (dup) { if (f.text.length > dup.text.length && f.text.includes(dup.text.slice(0, 6))) Object.assign(dup, f); return; }
        kept.push(f);
      });
      return kept;
    }
    // 看護問題の、この患者に固有の要因：問題の概念を「起こす側」の概念ごとに、記録で一番関連の強い事実を一つ選ぶ。
    function ctxFactorsFor(problem, sources, limit = 4) {
      const q = ctxFact(problem);
      if (!q.concepts.size) return [];
      const facts = (sources || []).map(s => (s && s.grams ? s : ctxFact(s)));
      const causesOf = new Set(CTX_CAUSES.filter(([, b]) => q.concepts.has(b)).map(([a]) => a));
      const out = [];
      causesOf.forEach(k => {
        if (q.concepts.has(k)) return;
        const cand = ctxAttend(ctxFact(problem), facts.filter(f => f.abnormal.has(k)), { mode: 'cause', min: 0 });
        if (!cand.length) return;
        // 同じ概念の中では、その概念を主に述べている記録（概念の数が少ない）→ 現在に近い記録 の順に選ぶ
        const focus = f => 1 / f.concepts.size;
        const dayKey = f => (f.day === null ? -999 : f.day);
        const best = cand.slice().sort((a, b) => focus(b.fact) - focus(a.fact) || dayKey(b.fact) - dayKey(a.fact))[0];
        out.push({ key: k, label: ctxLabel(k), fact: best.fact.text.replace(/^[（(]([^）)]*)[）)]$/, '$1'), id: best.fact.id, weight: best.raw });
      });
      // 因果の強さの順（記録が一つの事実で複数の要因を兼ねるときは一度だけ）
      const byFact = new Map();
      out.sort((a, b) => b.weight - a.weight).forEach(x => { const d = byFact.get(x.fact); if (d) d.label += '・' + x.label; else byFact.set(x.fact, Object.assign({}, x)); });
      return [...byFact.values()].slice(0, limit);
    }
    function ctxDayWord(d) { return d === null || d === undefined ? '' : d <= -100 ? '入院前' : d <= -50 ? '入院時' : d === 0 ? '手術当日' : `術後${d}日目`; }
    // 変化（自己注意を時間方向に使う）：同じ測定の最初と最後を比べ、改善・悪化を文にする。
    function ctxTrends(sources) {
      const facts = (sources || []).map(s => (s && s.grams ? s : ctxFact(s))).filter(f => f.day !== null);
      const out = [];
      CTX_MEASURES.forEach(ms => {
        const pts = [];
        facts.forEach(f => {
          const re = new RegExp(ms.re.source, 'g'); let m;
          while ((m = re.exec(f.text))) {
            const c = ms.cond ? (f.text.slice(m.index + m[0].length).match(CTX_COND) || [])[1] || '' : '';
            pts.push({ day: f.day, v: Number(m[1]), id: f.id, cond: c === 'RA' ? '室内気' : c === '体動' || c === '体位変換' || c === '離床' || c === 'リハビリ' ? '動作' : c });
          }
        });
        // 同じ条件の値が一番多くそろう組を使う（条件の違う値どうしは比べない）
        const groups = {}; pts.forEach(p => { (groups[p.cond] = groups[p.cond] || []).push(p); });
        const grp = Object.values(groups).filter(g => new Set(g.map(p => p.day)).size >= 2).sort((x, y) => y.length - x.length)[0];
        if (!grp) return;
        grp.sort((x, y) => x.day - y.day);
        const a = grp[0], b = grp[grp.length - 1];
        if (a.day === b.day) return;
        const diff = Math.abs(b.v - a.v);
        if (ms.delta !== undefined && diff < ms.delta) return;
        if (ms.ratio !== undefined && diff < Math.max(a.v, b.v) * ms.ratio) return;
        if (ms.from !== undefined && a.v <= ms.from && b.v <= ms.from) return; // 体温：平熱の範囲内の上下は変化として扱わない
        const condW = a.cond ? `${a.cond}時の` : '';
        const good = (b.v - a.v) * ms.better > 0;
        const unit = ms.name === 'SpO2' ? '%' : ms.name === '体温' ? '℃' : ms.name === '食事摂取量' ? '割' : ms.name === '歩行距離' ? 'm' : '';
        const WORDS = { NRS: ['痛みは軽くなっている', '痛みは強くなっている'], 体温: ['熱は下がってきている', '熱が上がってきている'], SpO2: ['酸素化は改善している', '酸素化が低下している'],
          CRP: ['炎症は落ち着いてきている', '炎症が強まっている'], 食事摂取量: ['食べられる量が増えている', '食べられる量が減っている'], 歩行距離: ['歩ける距離が延びている', '歩ける距離が短くなっている'] };
        const word = (WORDS[ms.name] || ['良い方向に変化している', '悪い方向に変化している'])[good ? 0 : 1];
        out.push({ key: ms.key, name: ms.name, good, ids: [a.id, b.id].filter(x => x !== null && x !== undefined),
          sentence: `${condW}${ms.name}は${ctxDayWord(a.day)}の${a.v}${unit}から${ctxDayWord(b.day)}の${b.v}${unit}へ変わり、${word}` });
      });
      return out;
    }
if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, { CTX_CONCEPTS, CTX_CAUSES, ctxFact, ctxConceptsOf, ctxAttend, ctxPickFact, ctxDedupe, ctxFactorsFor, ctxTrends, ctxDayOf });
