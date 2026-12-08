    // ---- v.304 段階2：1枚のカードを、内部で一つひとつの事実に分ける（表示カードは分けない） ----
    // 事実ごとに、元のカード・時期（とその読み方）・条件（安静時・動作時など）・状態（実施・予定・中止・終了・許可）・
    // 否定と異常（注意機構の ctxFact）・確実性（事実・可能性・予防）・話し手（本人・家族）・数値の変化を持つ。
    // 判定・文章・検証はこの事実を共通に参照する。カードの分け方・S/O の規則は変えない。

    (window.APP_FILE_VERSIONS = window.APP_FILE_VERSIONS || {})['24'] = 'v.304'; // Version stamp (scripts/stamp-version.js)
    // 述語で終わる一節（ここで区切ってよい）
    const AF_PRED = /(?:あり|なし|無し|有り|可能|不可|困難|実施|施行|中止|終了|開始|増強|軽減|改善|悪化|消失|出現|ある|ない|なかった|あった|した|している|された|いる|れた|けた|った|だ|である|です|ます|不安定|安定|良好|自立|介助|見守り|拒否|使用|許可|装着|[0-9](?:割|%|回|点|mmHg|℃|度|ml|mL|g|kg))$/;
    // 時期の語：一節の中にあればその時期（own）
    const AF_TIME = [
      [/(?:術後|手術後)\s*(\d{1,3})\s*日目?|POD\s*(\d{1,3})/, m => ({ phase: 'postop', day: Number(m[1] || m[2]) })],
      [/手術当日|術直後|帰室/, () => ({ phase: 'postop', day: 0 })],
      [/術前|手術前/, () => ({ phase: 'preop' })],
      [/産褥\s*(\d{1,2})\s*日目?|分娩後\s*(\d{1,2})\s*日目?/, m => ({ phase: 'postpartum', day: Number(m[1] || m[2]) })],
      [/入院\s*(\d{1,3})\s*日目/, m => ({ phase: 'inpatient', hospDay: Number(m[1]) })],
      [/入院翌日/, () => ({ phase: 'inpatient', hospDay: 2 })],
      [/入院時|入院当日|入院日/, () => ({ phase: 'admission', hospDay: 1 })],
      [/入院前|受傷前|発症前|普段は|普段から|もともと|元々|以前は|以前から|若い頃|退職前|自宅では|家では|自宅で[^。]{0,15}(?:ていた|していた)|\d{1,2}\s*歳(?:から|の時|頃|ごろ)|[0-9]+年前/, () => ({ phase: 'before' })]
    ];
    // 入院のきっかけの出来事（自宅で転倒し…と診断された）は、時期の語がなくても入院前のこと
    const AF_ONSET = /(?:自宅|外出先|職場|路上)[^。]{0,20}(?:転倒|倒れ|受傷|発症|搬送|発見)|救急(?:車|搬送)|搬送され|と診断され|受傷し|発症し|紹介され/;
    const AF_COND = /安静時|動作時|体動時|歩行時|移乗時|移動時|離床時|体位変換時|労作時|排泄時|排便時|食事時|食後|空腹時|夜間|入浴時|リハビリ(?:時|中)|荷重時|咳嗽時|咳嗽・?体動時|深呼吸時|起き上がり時|立ち上がり時|座位時|端座位時|臥床時|酸素\s*\d+(?:\.\d+)?\s*L(?:\/分)?(?:投与)?下?|室内気|RA(?![A-Za-z])/g;
    const AF_STATE = [
      // 過去の動詞がある一節（「指示通り鎮痛剤を投与し」「予定手術時間内で手術を終了」）は予定ではない
      ['planned', x => /予定|予約|明日|翌日から|翌週|方針|検討|指示(?:あり|が出)/.test(x) && !/(?:投与|実施|施行|開始|終了)(?:し|され)|行った|受けた|を終了|ていた|であった|予定(?:通り|どおり)|(?:実施|施行)$/.test(x)],
      ['stopped', /中止|見合わせ|延期|中断|不可となっ/],
      ['ended', /終了|抜去|離脱|完了|退院した/],
      ['allowed', /許可|可となっ|開始可/],
      ['done', /実施|施行|開始した|開始され|開始となっ|行った|受けた|投与し|装着|挿入|留置/]
    ];
    const AF_POSSIBLE = /疑い|可能性|おそれ|恐れ|リスク|懸念|かもしれ/;
    const AF_PREVENT = /予防|防止|対策/;
    const AF_FAMILY = /^(?:妻|夫|母|父|娘|息子|家族|長男|長女|次男|次女|嫁|兄|姉|弟|妹|祖母|祖父|孫)(?:は|が|の|より|から)?[:：]?\s*「?/;
    const AF_MEASURE = [
      ['NRS', /(?:NRS|ペインスケール|VAS|疼痛スケール)[^\d、。]{0,8}?(\d{1,2})(?:\/10)?(?:\s*[-〜~]\s*\d{1,2})?[」\s]*(?:(?:から|→|⇒)\s*「?(\d{1,2}))?/],
      ['SpO2', /SpO2\s*[:：]?\s*(\d{2,3})\s*%?(?:\s*(?:から|→|⇒)\s*(\d{2,3}))?/],
      ['体温', /(?:BT|体温|KT)\s*[:：]?\s*(3\d(?:\.\d)?)(?:\s*(?:℃|度))?(?:\s*(?:から|→|⇒)\s*(3\d(?:\.\d)?))?/],
      ['摂取', /(?:食事|摂取|主食)[^。、]{0,6}?(\d{1,2})\s*割(?:\s*(?:から|→|⇒)\s*(\d{1,2})\s*割)?/]
    ];

    // 括弧と鉤括弧の中では区切らない。句点・改行で文に分け、文の中は述語で終わる読点、または逆接（〜だが、〜が、）で分ける
    function afClauses(text) {
      const t = String(text || '').normalize('NFKC').replace(/\r/g, '');
      const out = [];
      let depth = 0, buf = '', contrast = false;
      const push = (next) => { const x = buf.trim(); if (x) out.push({ text: x, contrast }); buf = ''; contrast = !!next; };
      for (let k = 0; k < t.length; k++) {
        const ch = t[k];
        if ('「『（(【['.includes(ch)) depth++;
        else if ('」』）)】]'.includes(ch)) depth = Math.max(0, depth - 1);
        if (depth === 0 && (ch === '。' || ch === '\n')) { push(false); continue; }
        if (depth === 0 && ch === '、') {
          const head = buf.trim();
          const cm = head.match(/^(.*?)(?:だが|ですが|けれど|けど|ものの|が)$/);
          if (cm && cm[1].length >= 3 && AF_PRED.test(cm[1])) { buf = cm[1]; push(true); continue; }
          const rest = t.slice(k + 1).split(/[。\n]/)[0];
          if (head.length >= 4 && rest.trim().length >= 4 && AF_PRED.test(head)) { push(false); continue; }
          // 条件ごとの値の並び（「安静時2、座位時5」「NRS 4/10(体位変換時)、NRS 1/10(安静時)」）は、条件ごとに分ける
          const next = rest.split('、')[0];
          const hc = (head.match(AF_COND) || []).pop(), nc = (next.match(AF_COND) || [])[0];
          if (hc && nc && hc !== nc && /\d/.test(head) && /\d/.test(next)) { push(false); continue; }
        }
        buf += ch;
      }
      push(false);
      return out;
    }
    function afTimeOwn(text) {
      for (const [re, mk] of AF_TIME) { const m = text.match(re); if (m) return mk(m); }
      return null;
    }
    function afCardTime(item) {
      const ts = String(item && item.timestamp || '').normalize('NFKC');
      const own = ts && ts !== '日時不明' ? afTimeOwn(ts) : null;
      if (own) return own;
      const fl = afTimeOwn(String(item && item.fieldLabel || ''));
      if (fl) return fl;
      const col = Object.values((item && item.assessmentCols) || {});
      if (col.includes('preadmission')) return { phase: 'before' };
      return null;
    }
    function afFactsOfItem(item) {
      if (!item || !item.text) return [];
      const cardTime = afCardTime(item);
      const clauses = afClauses(item.text);
      // 本文に時期の語がある文があるか（カードの時期が本文から読まれるとき、その語のない文は「その日のこと」とは言えない）
      const owns = clauses.map(c => afTimeOwn(c.text));
      let lastCond = [], lastMeasure = '', field = '';
      return clauses.map((c, k) => {
        const x = c.text;
        // 文の頭の項目名（「疼痛：安静時…、体位変換時…」）は、その文から分けた事実すべての項目名にする
        const fm = x.match(/^([^:：「」、。\d]{1,8})\s*[:：]/);
        if (fm) field = fm[1].trim(); else if (k && !clauses[k - 1].text.includes('、') && !c.contrast && owns[k]) field = '';
        let time = owns[k], source = time ? 'own' : '';
        if (!time && AF_ONSET.test(x) && !/現在|本日|今日/.test(x)) { time = { phase: 'before' }; source = 'inferred'; }
        if (!time && cardTime) { time = cardTime; source = 'card'; }
        if (!time) { time = { phase: null }; source = 'none'; }
        let conds = [...new Set((x.match(AF_COND) || []).map(s => s.replace(/\s+/g, '')))];
        const measures = [];
        AF_MEASURE.forEach(([name, re]) => { const m = x.match(re); if (m) measures.push({ name, value: Number(m[1]), to: m[2] !== undefined ? Number(m[2]) : null }); });
        // 同じ並びの続き（「体位変換時「5-6」」）は、前の一節の尺度の値として読む
        if (!measures.length && lastMeasure && conds.length) { const m = x.match(/[「(（]?\s*(\d{1,2})(?:\s*[-〜~]\s*\d{1,2})?\s*[」)）]?/); if (m) measures.push({ name: lastMeasure, value: Number(m[1]), to: null }); }
        if (measures.length) lastMeasure = measures[0].name;
        // 前の一節の条件を、条件の語のない数値の変化に引き継ぐ（「移乗時に苦痛表情あり。ペインスケール3から6へ増強」）
        if (!conds.length && measures.some(ms => ms.to !== null) && lastCond.length) conds = lastCond.slice();
        if (conds.length) lastCond = conds;
        const state = (AF_STATE.find(([, re]) => (typeof re === 'function' ? re(x) : re.test(x))) || ['finding'])[0];
        const certainty = AF_POSSIBLE.test(x) ? 'possible' : AF_PREVENT.test(x) ? 'prevent' : 'fact';
        const speaker = AF_FAMILY.test(x) ? 'family' : (item.type === 's' || /「[^」]{2,}」/.test(x)) ? 'patient' : 'record';
        const cf = typeof ctxFact === 'function' ? ctxFact({ id: item.id, text: x, type: item.type, timestamp: item.timestamp, fieldLabel: item.fieldLabel }) : null;
        return {
          id: `${item.id}#${k + 1}`, itemId: item.id, index: k, text: x, field, contrast: c.contrast,
          time: { ...time, source }, conds, state, certainty, speaker, measures,
          concepts: cf ? cf.concepts : new Set(), negated: cf ? cf.negated : new Set(), abnormal: cf ? cf.abnormal : new Set()
        };
      });
    }
    const afCache = new WeakMap();
    function afFacts(cp) {
      const items = (cp && cp.items || []).filter(i => i && !i.deleted && i.type !== 'unnecessary' && i.text);
      const sig = items.map(i => `${i.id}:${i.text.length}:${i.timestamp || ''}`).join('|');
      const hit = cp && afCache.get(cp);
      if (hit && hit.sig === sig) return hit.facts;
      const facts = items.flatMap(afFactsOfItem);
      if (cp) afCache.set(cp, { sig, facts });
      return facts;
    }
    function afGrams(t) { const s = String(t || '').normalize('NFKC').replace(/[^\p{L}\p{N}]/gu, ''); const g = new Set(); for (let k = 0; k < s.length - 1; k++) g.add(s.slice(k, k + 2)); return g; }
    // 文の中の一節が、カードのどの事実のことかを、字の並びの重なりで選ぶ
    function afFactFor(item, fragment) {
      const facts = afFactsOfItem(item);
      if (facts.length <= 1) return facts[0] || null;
      const g = afGrams(fragment);
      if (!g.size) return null;
      let best = null, bs = 0;
      facts.forEach(f => { const fg = afGrams(f.text); const s = [...g].filter(x => fg.has(x)).length / g.size; if (s > bs) { bs = s; best = f; } });
      return bs >= 0.4 ? best : null;
    }
    // 経過の語りで、その一節にカードの日付を付けてよいか：時期が入院前の事実、または本文の別の文から日付を借りる事実は付けない
    function afDatable(item, fragment) {
      const f = afFactFor(item, fragment);
      if (!f) return true;
      if (f.time.phase === 'before') return false;
      const facts = afFactsOfItem(item);
      if (f.time.source === 'none' && facts.some(x => x.time.source === 'own' && (x.time.day !== undefined || x.time.hospDay !== undefined))) return false;
      return true;
    }
    // 集計：カード数・事実数・分けたカード・時期／条件／状態の内訳（段階2の測定用）
    function afSummary(cp) {
      const facts = afFacts(cp);
      const cards = new Set(facts.map(f => f.itemId));
      const by = key => facts.reduce((o, f) => { const k = typeof key === 'function' ? key(f) : f[key]; o[k] = (o[k] || 0) + 1; return o; }, {});
      return { cards: cards.size, facts: facts.length, splitCards: [...cards].filter(id => facts.filter(f => f.itemId === id).length > 1).length, time: by(f => f.time.source), state: by('state'), withCond: facts.filter(f => f.conds.length).length };
    }

if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, { afClauses, afFactsOfItem, afFacts, afFactFor, afDatable, afSummary });
