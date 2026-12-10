    // ---- v.323 The background of the patient's words, and life before admission / now / after discharge ----
    // Quote background: a remark is read together with the patient's background in the record (living alone, independence
    // before admission, family, temperament, what they hope for). The meaning is a possibility (可能性), never stated as the
    // patient's feeling; the patient's own explanation is asked for.
    // Life comparison: the home environment and support before admission are compared with the body as it is now, and the
    // features of home that become new dangers are named. Improvement on the ward is not taken as proof that home is safe.

    (window.APP_FILE_VERSIONS = window.APP_FILE_VERSIONS || {})['30'] = 'v.335'; // Version stamp (scripts/stamp-version.js)

    function lfItems(cp) { return (cp && cp.items || []).filter(i => i && !i.deleted && !i.aiSuggested && i.type !== 'unnecessary' && i.text && (i.type === 's' || i.type === 'o')); }
    function lfSeg(t, re, n = 34) {
      const s = String(t || '').normalize('NFKC').replace(/「[^」]*」/g, '').replace(/[「」]/g, ''); const m = s.match(re); if (!m) return '';
      const st = Math.max(s.lastIndexOf('、', m.index), s.lastIndexOf('。', m.index)) + 1; let en = s.slice(m.index).search(/[、。]/); en = en < 0 ? s.length : m.index + en;
      let x = s.slice(st, en).replace(/^[^:：「」、。\d]{1,8}\s*[:：\t]\s*/, '').replace(/^【[^】]*】/, '').trim();
      const tok = x.split(/\s+/).find(w => re.test(w)); if (tok) x = tok; else if (/\s/.test(x)) { const f = x.split(/\s+/)[0]; if (f.length >= 2) x = f; }
      if (x.length > n) x = x.slice(0, n);
      const o = Math.max(x.lastIndexOf('('), x.lastIndexOf('（')), c = Math.max(x.lastIndexOf(')'), x.lastIndexOf('）')); if (o > c) x = x.slice(0, o);
      return x.replace(/[、\s]+$/, '');
    }
    // Verb or noun endings → a noun phrase (「…していたこと」「…を担当していること」)
    function lfNoun(x) { x = String(x || ''); if (/(?<!暮ら)し$/.test(x)) return `${x}ていること`; if (/て$/.test(x)) return `${x}いること`; if (/(?:た|る|い|ない)$/.test(x)) return `${x}こと`; return ''; }
    const lfQF = t => String(t || '').normalize('NFKC').replace(/「[^」]*」/g, '').replace(/[「」]/g, '');
    // Background facets read from the whole record
    const LF_BG = [
      { key: 'alone', re: /独居|一人暮らし|ひとり暮らし|日中[^。、]{0,8}(?:独居|一人)/, noun: x => lfNoun(x) || `${x}であること` },
      { key: 'independent', re: /(?:ADL|日常生活|活動|歩行|身の回り)[^。、]{0,8}自立|自立して(?:い|生活)/, pre: true, noun: x => `入院前は${lfNoun(x) || `${x}の状態であったこと`}` },
      { key: 'consider', re: /迷惑をかけ(?:たくない|る)|申し訳|遠慮|気を遣|頼(?:りたくない|るのが)/, noun: x => (/傾向|性格/.test(x) && lfNoun(x)) || `${x}という思い` },
      { key: 'patient', re: /我慢強|弱音を吐かない|気丈/, noun: x => `${x.replace(/く$/, 'い')}という性格` },
      { key: 'home', re: /家に帰りたい|自宅(?:へ|に)?(?:退院|帰)|早く帰りたい/, noun: x => `${x}という希望` },
      { key: 'role', re: /仕事をして|働いて|畑仕事|農業|孫の世話|ペットを飼|家事(?:全般)?を(?:担|して|行)|介護して|店を(?:営|経営)|町内会|自治会/, noun: x => lfNoun(x) || `${x}という役割` },
      { key: 'first', re: /初めて(?:の)?(?:入院|手術)|入院は初めて/, noun: x => lfNoun(x) || `${x}であること` },
      { key: 'fell', re: /転倒し|転んで/, noun: x => `${x.replace(/(?:し|て)$/, '')}${/転倒$/.test(x.replace(/(?:し|て)$/, '')) ? 'したこと' : 'だこと'}` }
    ];
    // Remark types and the background that can explain them
    const LF_QUOTE = [
      { re: /(?:自分で|一人で)[^」。]{0,10}(?:行け|でき|やれ|動け|歩け|やる)|人の世話|元のように/, bg: ['alone', 'independent', 'consider', 'patient'],
        mean: '入院前の自分の生活を取り戻したい、人の手を借りることを減らしたいという思いの表れである可能性がある。この意欲を大切にしながら、安全に行える方法を本人と一緒に決める必要がある' },
      { re: /迷惑|申し訳|すみません|ごめんなさい|頼(?:め|る)|呼(?:ぶ|べ)のが/, bg: ['alone', 'patient', 'consider', 'role'],
        mean: '周りへの気兼ねから、痛みや困りごとを伝えたり援助を求めたりすることを控えている可能性がある。遠慮せずに呼んでよいことを伝え、こちらから声をかけて困りごとを確かめる必要がある' },
      { re: /怖|こわ|不安|心配/, bg: ['first', 'fell', 'alone'],
        mean: 'これまでの経験や先の見通しのなさが不安の背景にある可能性がある。何が怖いのか、何が心配なのかを本人の言葉で確かめる必要がある' },
      { re: /帰りたい|帰れる|退院したい/, bg: ['role', 'alone', 'home'],
        mean: '家での生活や役割への思いが、早く帰りたいという気持ちにつながっている可能性がある。退院後の生活で大切にしたいことを確かめ、目標に生かす必要がある' },
      { re: /情けな|悔し|みじめ/, bg: ['independent', 'patient'],
        mean: '入院前にできていたこととの差を、つらく受け止めている可能性がある' }
    ];
    function lifeQuoteSentences(cp, needId, labels = {}) {
      const items = lfItems(cp);
      const L = i => (labels[i.id] ? `（${labels[i.id]}）` : '');
      // Only the patient's own words (S cards); not family or staff speech, not disoriented speech
      const quotes = items.filter(i => i.type === 's' && (i.hendersonIds || []).includes(needId) && /「[^」]{2,}」/.test(String(i.text)) && !/^(?:妻|夫|娘|息子|長女|長男|家族|医師|Dr)/.test(String(i.text)));
      const out = [];
      const used = new Set();
      quotes.forEach(q => {
        if (out.length >= 2) return;
        const text = String(q.text).normalize('NFKC');
        const quote = (text.match(/「[^」]{2,60}」/g) || [])[0];
        if (!quote || /ましょう|ください|ここはどこ|誰|今日は何日/.test(quote)) return;
        const kind = LF_QUOTE.find(k => k.re.test(quote));
        if (!kind || used.has(kind)) return;
        // Background facts from other records (not the remark itself)
        const seen = new Set();
        const bgs = kind.bg.map(key => { const f = LF_BG.find(b => b.key === key); const it = items.find(i => i.id !== q.id && !seen.has(i.id) && f.re.test(lfQF(i.text)) && lfSeg(i.text, f.re).length >= 2); if (it) seen.add(it.id); return it ? { f, it } : null; }).filter(Boolean).slice(0, 2);
        if (!bgs.length) return;
        used.add(kind);
        const bgText = bgs.map(({ f, it }) => `${f.noun(lfSeg(it.text, f.re).replace(/^入院前(?:は|に)?/, ''))}${L(it)}`).join('、');
        out.push(`${quote}${L(q)}という言葉は、${bgText}と合わせて考えると、${kind.mean}。`);
      });
      return out;
    }

    // Home features that become dangers with the body as it is now
    const LF_HOME = [
      { home: /階段|2階|二階/, body: /歩行器|杖|介助|免荷|荷重|ふらつ|息切れ|筋力[^。、]{0,4}低下/, danger: '階段の昇り降り' },
      { home: /布団|畳|和式/, body: /屈曲禁止|禁忌肢位|脱臼|起き上が[^。、]{0,6}(?:介助|困難)|膝[^。、]{0,4}痛/, danger: '布団からの起き上がりや和式の生活で股関節や膝を深く曲げる動作' },
      { home: /段差|敷居|玄関/, body: /歩行器|杖|すり足|すくみ|ふらつ|車椅子|車いす/, danger: '段差や玄関での転倒' },
      { home: /夜間[^。、]{0,8}(?:トイレ|排尿)|夜間頻尿/, body: /ふらつ|歩行器|杖|眠剤|睡眠薬|降圧|利尿/, danger: '夜間のトイレへの移動' },
      { home: /独居|一人暮らし|ひとり暮らし|日中[^。、]{0,8}(?:独居|一人)/, body: /見守り|介助|ふらつ|歩行器|車椅子|車いす/, danger: '一人で過ごす時間の転倒や体調の変化への対応' }
    ];
    function lifeCompare(cp, needId, labels = {}) {
      if (needId !== 9) return '';
      const items = lfItems(cp);
      const isPre = i => /^入院前/.test(String(i.timestamp || '')) || (Object.values(i.assessmentCols || {}).length && Object.values(i.assessmentCols).every(c => c === 'preadmission')) || /入院前|自宅|住居|家屋|家族構成/.test(String(i.text).slice(0, 12));
      const now = items.filter(i => !isPre(i));
      const L = i => (labels[i.id] ? `（${labels[i.id]}）` : '');
      const hits = LF_HOME.map(h => {
        const hi = items.find(i => h.home.test(String(i.text).normalize('NFKC')));
        const bi = now.slice().reverse().find(i => h.body.test(String(i.text).normalize('NFKC')) && !/予定|目標|指導/.test(lfSeg(i.text, h.body)));
        return hi && bi ? { h, hi, bi } : null;
      }).filter(Boolean);
      if (!hits.length) return '';
      const homeText = [...new Map(hits.map(x => [x.hi.id, `${lfSeg(x.hi.text, x.h.home)}${L(x.hi)}`])).values()].slice(0, 2).join('、');
      const bodyText = [...new Map(hits.map(x => [x.bi.id, `${lfSeg(x.bi.text, x.h.body)}${L(x.bi)}`])).values()].slice(0, 2).join('、');
      const dangers = [...new Set(hits.map(x => x.h.danger))];
      return `入院前の生活の場は${homeText}であり、現在は${bodyText}である。入院前の環境をそのまま当てはめると、今の体の状態では${dangers.join('、')}が新たな危険になる可能性がある。病棟での動作が改善しても、それだけで自宅で安全に暮らせるとは言えないため、住まいの調整（ベッド・手すり・洋式トイレ・福祉用具）と支援の体制（家族の支援・介護保険のサービス）を退院に向けて確かめる必要がある。`;
    }

    // v.335: what the patient wants after discharge and what the family wants can differ (to cook again / to be safe first).
    // Both are named, and the plan is to look for a safe way together, in the needs the wish belongs to.
    const LF_WISH_NEED = { 2: /料理|食事|作(?:る|り)|台所/, 12: /料理|家事|仕事|役割|作(?:る|り)|世話/, 9: /帰|家|一人で|自宅/ };
    function lifeWishGap(cp, needId, labels = {}) {
      const topic = LF_WISH_NEED[needId];
      if (!topic) return '';
      const items = lfItems(cp);
      const L = i => (labels[i.id] ? `（${labels[i.id]}）` : '');
      const fam = /(夫|妻|息子|娘|長女|長男|次女|次男|家族)[^「。]{0,10}「([^」]{4,60})」/;
      const wishQ = items.map(i => { const t = String(i.text).normalize('NFKC'); if (fam.test(t) && !/本人/.test(t.slice(0, t.indexOf('「')))) return null; const q = (t.match(/「[^」]*(?:したい|帰りたい|戻りたい|続けたい|作りたい)[^」]*」/) || [])[0]; return q && topic.test(q) ? { i, q } : null; }).find(Boolean);
      if (!wishQ) return '';
      const famQ = items.map(i => { const m = String(i.text).normalize('NFKC').match(fam); return m && /しなくていい|しなくてよい|まず安全|無理(?:しないで|をさせたくない|させたくない)|やめてほしい|させたくない|危ないから/.test(m[2]) ? { i, who: m[1], q: `「${m[2]}」` } : null; }).find(Boolean);
      if (!famQ) return '';
      return `本人は${wishQ.q}${L(wishQ.i)}と話している一方、${famQ.who}は${famQ.q}${L(famQ.i)}と話しており、退院後の生活で大切にしたいことが本人と家族で異なっている。本人の役割への思いを大切にしながら、安全にできる方法を本人・家族と一緒に考える必要がある。`;
    }

if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, { LF_QUOTE, LF_HOME, lifeQuoteSentences, lifeCompare, lifeWishGap });
