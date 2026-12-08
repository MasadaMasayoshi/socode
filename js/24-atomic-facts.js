    // ---- v.304 段階2：1枚のカードを、内部で一つひとつの事実に分ける（表示カードは分けない） ----
    // 事実ごとに、元のカード・時期（とその読み方）・条件（安静時・動作時など）・状態（実施・予定・中止・終了・許可）・
    // 否定と異常（注意機構の ctxFact）・確実性（事実・可能性・予防）・話し手（本人・家族）・数値の変化を持つ。
    // 判定・文章・検証はこの事実を共通に参照する。カードの分け方・S/O の規則は変えない。

    (window.APP_FILE_VERSIONS = window.APP_FILE_VERSIONS || {})['24'] = 'v.310'; // Version stamp (scripts/stamp-version.js)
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
      [/昨日|前日/, () => ({ rel: -1 })],
      [/本日|今日|今朝/, () => ({ rel: 0 })],
      [/入院前|受傷前|発症前|普段は|普段から|もともと|元々|以前は|以前から|若い頃|退職前|自宅では|家では|自宅で[^。]{0,15}(?:ていた|していた)|\d{1,2}\s*歳(?:から|の時|頃|ごろ)|[0-9]+年前/, () => ({ phase: 'before' })]
    ];
    // 入院のきっかけの出来事（自宅で転倒し…と診断された）は、時期の語がなくても入院前のこと
    const AF_ONSET = /(?:自宅|外出先|職場|路上)[^。]{0,20}(?:転倒|倒れ|受傷|発症|搬送|発見)|救急(?:車|搬送)|搬送され|と診断され|受傷し|発症し|紹介され/;
    const AF_COND = /room\s*air|(?:食事|入浴|排泄|歩行|リハビリ|透析)中|安静時|動作時|体動時|歩行時|移乗時|移動時|離床時|体位変換時|労作時|排泄時|排便時|食事時|食後|空腹時|夜間|入浴時|リハビリ(?:時|中)|荷重時|咳嗽時|咳嗽・?体動時|深呼吸時|起き上がり時|立ち上がり時|座位時|端座位時|臥床時|酸素\s*\d+(?:\.\d+)?\s*L(?:\/分)?(?:投与)?下?|室内気|RA(?![A-Za-z])/g;
    const AF_STATE = [
      // 目標（「退院目標：杖歩行で自宅退院」）は、いまの状態でも予定でもない
      ['goal', /目標|目指|(?:で|して)(?:自宅)?退院(?:する)?$/],
      // 訓練の名前の並び（「起立訓練、杖歩行訓練、階段昇降」）は、これから行う予定の一覧であって、できたことの記録ではない
      ['planned', x => (x.match(/訓練/g) || []).length >= 2 && !/した|している|行った|実施|でき/.test(x)],
      // 過去の動詞がある一節（「指示通り鎮痛剤を投与し」「予定手術時間内で手術を終了」）は予定ではない
      ['planned', x => /予定|予約|明日|翌日から|翌週|方針|検討|指示(?:あり|が出)/.test(x) && !/(?:投与|実施|施行|開始|終了)(?:し|され)|行った|受けた|を終了|ていた|であった|予定(?:通り|どおり)|(?:実施|施行)$/.test(x)],
      ['stopped', /中止|見合わせ|延期|中断|不可となっ/],
      ['ended', /終了|抜去|離脱|完了|退院した/],
      ['allowed', /許可|可となっ|開始可|(?:移動|移乗|歩行|離床|荷重|入浴|シャワー|飲水|食事)(?:は|も)?可(?!能)/],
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
        if ('「『（('.includes(ch)) depth++;
        else if ('」』）)'.includes(ch)) depth = Math.max(0, depth - 1);
        if (ch === '【' || ch === '】') continue; // 見出しの括弧は区切りの妨げにしない
        if (depth === 0 && (ch === '。' || ch === '\n')) { push(false); continue; }
        if (depth === 0 && ch === '、') {
          const head = buf.trim();
          const cm = head.match(/^(.*?)(?:だが|ですが|けれど|けど|ものの|が)$/);
          if (cm && cm[1].length >= 3 && AF_PRED.test(cm[1])) { buf = cm[1]; push(true); continue; }
          const rest = t.slice(k + 1).split(/[。\n]/)[0];
          if (head.length >= 4 && rest.trim().length >= 4 && AF_PRED.test(head)) { push(false); continue; }
          // 次の一節が別の時（「昨日…拒否し、本日より…可」）を言うときは分ける
          if (head.length >= 4 && /^\s*(?:本日|今日|昨日|前日|翌日|現在|その後|今朝|夜間)/.test(rest)) { push(false); continue; }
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
        // 「昨日」「本日」は、カードの日から数える
        if (time && time.rel !== undefined) { time = cardTime && (cardTime.day !== undefined || cardTime.hospDay !== undefined) ? { ...cardTime, ...(cardTime.day !== undefined ? { day: cardTime.day + time.rel } : { hospDay: cardTime.hospDay + time.rel }) } : null; source = time ? 'own' : ''; }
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
    // v.309 看護師（医療者）の関わりの記録：説明・指導・声かけなど。患者の状態の記録とは分けて扱う
    // 文の主な述語が医療者の行為（説明した・指導した・促した）か、指導の見出しで始まる記録。「〜を説明すると、本人は…」のように本人の反応を述べた記録は含めない
    const AF_NURSE_ACT = /(?:説明|指導|教育)(?:した|を行った|を実施した|を実施|を行う)?$|(?:相談|調整|依頼|手配)(?:した)?$|(?:を|に)(?:促した|伝えた|勧めた|声をかけた)$|^\s*【?(?:退院指導|服薬指導|栄養指導|生活指導|指導内容|説明内容)】?\s*[:：]/;
    const AF_NURSE_CONTEXT = /すると|されると|した際|された際|したところ|されたところ|した後|された後|と話す|と言う|と話した|と言った|と訴え/;
    function afIsNurseAct(text) { const t = String(text || '').normalize('NFKC').trim(); const plain = t.replace(/「[^」]*」/g, '').replace(/[。\s]+$/, ''); return !!plain && AF_NURSE_ACT.test(plain) && !AF_NURSE_CONTEXT.test(t) && !/「/.test(t) && !/^\s*(?:(?:看護)?計画|目標|方針|OP|TP|EP|CP)?\s*[:：]?\s*(?:#?\d+[.．)）]|[・●○◎])/.test(t) && !/^\s*(?:(?:看護)?計画|目標|方針)\s*[:：]/.test(t); }
    // カードの中で看護師の関わりを述べた事実（本人の言葉の事実は含めない）
    function afNurseFacts(item) { return afFactsOfItem(item).filter(f => afIsNurseAct(f.text)); }
    // 文の一節が、看護師の関わりの事実から取ったものか（「塩分制限」が退院指導の一節なら true）
    function afFromNurseAct(item, fragment) {
      if (!item) return false;
      const t = String(item.text || '').normalize('NFKC');
      if (/^\s*【?(?:退院指導|服薬指導|栄養指導|生活指導|指導内容|説明内容)】?\s*[:：]/.test(t)) return true;
      const f = afFactFor(item, fragment);
      return !!f && afIsNurseAct(f.text);
    }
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

    // ---- v.305 段階3：経過（改善・悪化・維持）を、充足判定とは別に事実の変化から判定する ----
    // 同じ側面（自立度・動ける範囲・制限・痛み〔同じ条件どうし〕・SpO2・酸素量・体温・摂取量・症状の有無）を、最初の日と最後の日で比べる。
    // 比べられる記録が2つ以上の日にあるときだけ変化と言う。判定の言い回しは変えない。
    const AF_ASSIST = [[/全介助/, 0], [/一部介助|軽介助|要介助|介助(?:で|にて|が必要|を要|下)/, 1], [/見守り|付き添い|近位監視|監視下/, 2], [/自立|自力で|一人で|ひとりで|自分で/, 3]];
    const AF_MOBILITY = [[/床上安静|ベッド上安静|ベッド上で[^。]{0,24}(?:訓練|リハビリ)|臥床(?:中|のまま)/, 0], [/端座位|座位/, 1], [/車椅子|車いす|立位|移乗/, 2], [/歩行器|杖|平行棒|手すり|伝い歩き/, 3], [/独歩|歩行自立|自立歩行|階段/, 4]];
    const AF_NEG_ACT = /できず|できない|不可|禁止|中止|見合わせ|困難|拒否/;
    const AF_DIMS = [
      { key: 'assist', name: '動作の自立度', needs: [2, 3, 4, 6, 8], better: 1, delta: 1, names: ['全介助', '一部介助', '見守り', '自立'],
        get: f => { const t = afPlain(f.text); if (f.state === 'allowed' || f.state === 'planned' || AF_NEG_ACT.test(t) && !/自立/.test(t)) return null; const hit = AF_ASSIST.filter(([re]) => re.test(t)); return hit.length ? Math.min(...hit.map(h => h[1])) : null; } },
      { key: 'mobility', name: '動ける範囲', needs: [4], better: 1, delta: 1, names: ['床上', '座位', '車椅子・立位', '補助具での歩行', '独歩'],
        get: f => { const t = afPlain(f.text); if (AF_NEG_ACT.test(t) || f.state === 'planned' || f.state === 'allowed') return null; const hit = AF_MOBILITY.filter(([re]) => re.test(t)); return hit.length ? Math.max(...hit.map(h => h[1])) : null; } },
      { key: 'restriction', name: '動作の制限', needs: [4], better: 1, delta: 1, names: ['制限・中止', '許可'],
        get: f => { const t = afPlain(f.text); return f.state === 'stopped' || /(?:床上|ベッド上)安静|安静度|禁止|見合わせ/.test(t) && !/許可|解除/.test(t) ? 0 : f.state === 'allowed' || /解除/.test(t) ? 1 : null; } },
      { key: 'NRS', name: '痛み（NRS）', needs: [4, 5], better: -1, delta: 2, unit: '', measure: 'NRS', cond: true },
      { key: 'SpO2', name: 'SpO2', needs: [1], better: 1, delta: 2, unit: '%', measure: 'SpO2', cond: true },
      { key: 'O2', name: '酸素の量', needs: [1], better: -1, delta: 1, unit: 'L/分',
        get: f => { const m = f.text.match(/酸素\s*(\d+(?:\.\d+)?)\s*L/); return m ? Number(m[1]) : /室内気|RA(?![A-Za-z])|酸素(?:投与)?(?:終了|中止|オフ|off)/.test(f.text) ? 0 : null; } },
      { key: '体温', name: '体温', needs: [7], better: -1, delta: 0.5, unit: '度', measure: '体温', from: 37.5 },
      { key: '摂取', name: '食事の摂取量', needs: [2], better: 1, delta: 2, unit: '割', measure: '摂取' }
    ];
    // 本人・家族の言葉（「」の中）は、自立度や動ける範囲の記録として読まない
    function afPlain(t) { return String(t || '').replace(/「[^」]*」/g, ''); }
    // 条件の書かれていない測定値も、同じ一節に動作の語があれば動作時の値として扱う（「歩行器でトイレまで歩行、SpO2 88%まで低下」）
    function afCondOf(f) { if (f.conds.length) return f.conds.join('・'); return /歩行|移乗|リハビリ|入浴|清拭|シャワー|トイレまで|労作|体動|離床/.test(afPlain(f.text)) ? '動作時' : ''; }
    function afDayOf(f, item) {
      const t = f.time || {};
      if (t.phase === 'before' || t.phase === 'preop' || t.phase === 'admission' && t.source === 'own') return null;
      if (t.source === 'own' && (t.day !== undefined || t.hospDay !== undefined)) return { kind: t.phase === 'postpartum' ? '産褥' : t.day !== undefined ? '術後' : '入院', day: t.day !== undefined ? t.day : t.hospDay };
      const ts = String(item && item.timestamp || '').normalize('NFKC');
      const d = typeof suffDayOf === 'function' ? suffDayOf(item) : null;
      if (d === null || d === undefined) return null;
      return { kind: /産褥|分娩後/.test(ts) ? '産褥' : /術後|POD|手術後/.test(ts) ? '術後' : /入院|病日/.test(ts) ? '入院' : (t.phase === 'postop' ? '術後' : t.phase === 'postpartum' ? '産褥' : '入院'), day: d };
    }
    function afProgress(cp, needId) {
      const items = (cp && cp.items || []).filter(i => i && !i.deleted && !i.aiSuggested && i.type !== 'unnecessary' && !i.diseaseGeneral && (i.hendersonIds || []).includes(needId) && (i.assessmentCols?.[needId] || '') !== 'preadmission');
      const byId = new Map(items.map(i => [i.id, i]));
      const facts = items.flatMap(afFactsOfItem).filter(f => f.speaker !== 'family' && f.certainty === 'fact' && f.state !== 'planned' && f.state !== 'goal');
      const pts = [];
      AF_DIMS.filter(d => d.needs.includes(needId)).forEach(d => facts.forEach(f => {
        const when = afDayOf(f, byId.get(f.itemId));
        if (!when) return;
        let val = null;
        if (d.measure) { const ms = f.measures.find(m => m.name === d.measure); if (ms) val = ms.to !== null ? ms.to : ms.value; } else val = d.get(f);
        if (val === null || val === undefined || Number.isNaN(val)) return;
        const cond = d.cond ? afCondOf(f) : '';
        pts.push({ dim: d, series: d.cond ? `${d.key}|${cond}` : d.key, cond, val, when, factId: f.id, itemId: f.itemId, text: f.text });
      }));
      // 時期の数え方（術後・産褥・入院）が混ざると日数を比べられないので、いちばん多い数え方だけを使う
      const kinds = pts.reduce((o, p) => { o[p.when.kind] = (o[p.when.kind] || 0) + 1; return o; }, {});
      const kind = Object.keys(kinds).sort((a, b) => kinds[b] - kinds[a] || (a === '術後' ? -1 : 1))[0];
      const use = pts.filter(p => p.when.kind === kind);
      const dims = [];
      [...new Set(use.map(p => p.series))].forEach(sk => {
        const ps = use.filter(p => p.series === sk);
        const days = [...new Set(ps.map(p => p.when.day))].sort((a, b) => a - b);
        if (days.length < 2) return;
        const at = day => ps.filter(p => p.when.day === day).pop();
        const a = at(days[0]), b = at(days[days.length - 1]);
        const d = a.dim, diff = (b.val - a.val) * d.better;
        const dir = Math.abs(b.val - a.val) < d.delta ? 'same' : diff > 0 ? 'better' : 'worse';
        dims.push({ key: d.key, name: d.cond && a.cond ? `${a.cond}の${d.name}` : d.name, dir, from: { day: days[0], val: a.val, show: afShow(d, a.val), itemId: a.itemId }, to: { day: days[days.length - 1], val: b.val, show: afShow(d, b.val), itemId: b.itemId }, kind });
      });
      if (!dims.length) return { value: 'unknown', label: '経過不明', dims: [], source: 'facts' };
      const imp = dims.filter(x => x.dir === 'better').length, wor = dims.filter(x => x.dir === 'worse').length;
      const value = imp && wor ? 'mixed' : imp ? 'improving' : wor ? 'worsening' : 'unchanged';
      return { value, label: AF_PROGRESS_LABEL[value], dims, source: 'facts', evidence: [...new Set(dims.flatMap(x => [x.from.itemId, x.to.itemId]))] };
    }
    const AF_PROGRESS_LABEL = { improving: '改善傾向', worsening: '悪化傾向', unchanged: '変化なし', mixed: '改善と悪化が混在', unknown: '経過不明' };
    function afShow(d, v) { return d.names ? d.names[v] : `${d.key === 'NRS' ? 'NRS ' : ''}${v}${d.unit || ''}`; }
    // 判定の経過（カードの充足の変化）と、事実の経過を合わせる。食い違うときは「混在」とし、どちらの根拠も残す
    function afMergeProgress(byVerdict, byFacts) {
      const v = byVerdict || { value: 'unknown' }, f = byFacts || { value: 'unknown', dims: [] };
      if (f.value === 'unknown') return { ...v, dims: [] };
      if (v.value === 'unknown' || v.value === 'unchanged') return f;
      const opp = (v.value === 'improving' && f.value === 'worsening') || (v.value === 'worsening' && f.value === 'improving');
      if (opp) return { ...v, value: 'mixed', label: AF_PROGRESS_LABEL.mixed, dims: f.dims, source: 'both' };
      return { ...v, dims: f.dims, source: 'both' };
    }

    // ---- v.306 段階4：知識の適用条件 ----
    // 知識の行（CARE_PLAN_KNOWLEDGE）と関連図の橋渡し（RM_BRIDGE_RULES）に、当てはまる患者（年齢・性別・産科・小児・手術）と、
    // 当てはまらないことを示す記録の言葉（not）を持たせる。明示の when がなければ、知識の名前（label）から読む。年齢が分からないときは止めない。
    // 家族の年齢（「妻78歳」）や出来事の年齢（「閉経50歳」「60歳で退職」）は本人の今の年齢ではない
    const KW_FAMILY_AGE = /(?:妻|夫|母|父|娘|息子|長男|長女|次男|次女|孫|兄|姉|弟|妹|祖母|祖父|嫁|婿|夫婦|閉経|初潮|初経|発症|診断|手術|受傷|結婚|退職|定年)\s*[（(]?\s*$/;
    // 既往の出来事（「75歳 白内障手術」「既往歴：胃がん手術」）を除いた本文。手術を受けた患者かどうかは、今回の入院の記録で決める
    function kwStripHistory(text) {
      return String(text || '').normalize('NFKC').split(/\n/).filter(l => !/^\s*(?:【?既往(?:歴)?】?|既往歴)\s*[:：]?/.test(l)).join('\n')
        .replace(/\d{1,3}\s*歳\s*[^\s、。\n]{0,14}(?:手術|術)[^、。\n]{0,20}/g, '').replace(/[^、。\n]{0,20}(?:手術歴|の既往)[^、。\n]{0,10}/g, '');
    }
    // ドレーン類が記録にあるか（「SBチューブ」「J-VAC」「排液」もドレーンとして数える）
    function kwHasDrain(text) { return /ドレーン|SBチューブ|SB\s*バック|J-?VAC|排液/.test(String(text || '').normalize('NFKC')); }
    function kwProfileFromText(text) {
      const src = String(text || '').normalize('NFKC');
      const now = kwStripHistory(src);
      let age = null;
      const near = src.match(/(\d{1,3})\s*歳\s*[、,・\s]?\s*(?:男性|女性|男児|女児)|(?:男性|女性|男児|女児)\s*[、,・\s]?\s*(\d{1,3})\s*歳|(?:氏|さん|様|ちゃん|くん)\s*[、,・\s（(]*(\d{1,3})\s*歳/);
      if (near) age = Number(near[1] || near[2] || near[3]);
      else { const re = /(\d{1,3})\s*歳/g; let m; while ((m = re.exec(src))) { if (!KW_FAMILY_AGE.test(src.slice(Math.max(0, m.index - 6), m.index)) && !/^\s*(?:時|の時|のとき|頃|ごろ|から|まで)/.test(src.slice(m.index + m[0].length))) { age = Number(m[1]); break; } } }
      // 出産歴（「出産歴2回」「出産時以外入院歴なし」）は今の産科の状態ではない
      const obstetric = /産褥|分娩(?!歴)|妊娠\s*\d+\s*週|妊娠中|妊婦|褥婦|初産婦|経産婦|帝王切開(?!歴|の既往)/.test(src);
      return {
        src, age,
        // 産科の患者は女性（記録の「男児」「夫」は本人ではない）
        female: /女性|女児|褥婦|妊婦|産褥|分娩|出産歴|経産|閉経|月経/.test(src), male: /男性|男児/.test(src) && !/産褥|分娩|褥婦|妊婦/.test(src),
        obstetric,
        child: (age !== null && age < 15) || /患児|小児|乳児|幼児|児童|新生児/.test(src),
        // 術後の時期の記録がなくても、手術を受けた記録（「内シャント造設術施行」「胆嚢摘出術後2日目」）があれば手術をした患者
        surgical: /術後|手術(?!歴)|術式|[^\s、。]{1,12}術(?:を)?(?:施行|実施|後|を受け)/.test(now)
      };
    }
    const kwCache = new WeakMap();
    function kwProfile(cp) {
      if (!cp) return null;
      if (typeof cvPatientProfile === 'function') {
        const sig = (cp.items || []).length + ':' + String(cp.sourceText || '').length;
        const hit = kwCache.get(cp);
        if (hit && hit.sig === sig) return hit.prof;
        const prof = cvPatientProfile(cp);
        kwCache.set(cp, { sig, prof });
        return prof;
      }
      return kwProfileFromText((cp.items || []).map(i => i && i.text).join('\n'));
    }
    // 名前だけでは分からない行の条件（キーで指定）。{} は「名前から読まない」
    const KW_WHEN_BY_KEY = {
      'kawasaki-med-safety': { child: true },
      'young-carer': {},
      'elder-abuse-concern': { minAge: 65 },
      'geriatric-drug': { minAge: 65 }
    };
    function kwWhenOf(e) {
      if (!e) return {};
      if (e.when) return e.when;
      if (e.key && KW_WHEN_BY_KEY[e.key]) return KW_WHEN_BY_KEY[e.key];
      const l = String(e.label || '').normalize('NFKC');
      if (!l) return {};
      const w = {};
      if (/小児|患児|乳児|幼児|乳幼児|新生児|子ども|学童/.test(l)) w.child = true;
      if (/産褥|妊娠|分娩|産婦|褥婦/.test(l)) w.obstetric = true;
      if (/高齢者/.test(l)) w.minAge = 65;
      if (/前立腺|精巣/.test(l)) w.sex = 'male';
      if (/子宮|卵巣/.test(l)) w.sex = 'female';
      // 「〜（術後）」「周術期」は手術を受けた患者。「破裂の早期発見と術後」のように術前も含む行は止めない
      if (/周術期|手術後|（術後|術後）|^術後/.test(l) && !/と術後|・術後/.test(l)) w.surgical = true;
      return w;
    }
    function kwApplies(e, prof) {
      if (!prof) return true;
      const w = kwWhenOf(e);
      if (w.child && !prof.child) return false;
      if (w.obstetric && !prof.obstetric) return false;
      if (w.minAge && prof.age !== null && prof.age < w.minAge) return false;
      if (w.maxAge && prof.age !== null && prof.age > w.maxAge) return false;
      if (w.sex === 'male' && prof.female && !prof.male) return false;
      if (w.sex === 'female' && prof.male && !prof.female) return false;
      if (w.surgical && !prof.surgical) return false;
      if (w.not && w.not.test(prof.src)) return false;
      return true;
    }

if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, { afIsNurseAct, afNurseFacts, afFromNurseAct, NEED_VIEWPOINTS, NEED_VIEWPOINT_SOURCE, needViewpointTags, needViewpointsMissing, kwHasDrain, kwStripHistory, afClauses, afFactsOfItem, afFacts, afFactFor, afDatable, afSummary, afProgress, afMergeProgress, kwProfileFromText, kwProfile, kwWhenOf, kwApplies });
