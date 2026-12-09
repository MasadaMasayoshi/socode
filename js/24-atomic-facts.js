    // ---- v.304 段階2：1枚のカードを、内部で一つひとつの事実に分ける（表示カードは分けない） ----
    // 事実ごとに、元のカード・時期（とその読み方）・条件（安静時・動作時など）・状態（実施・予定・中止・終了・許可）・
    // 否定と異常（注意機構の ctxFact）・確実性（事実・可能性・予防）・話し手（本人・家族）・数値の変化を持つ。
    // 判定・文章・検証はこの事実を共通に参照する。カードの分け方・S/O の規則は変えない。

    (window.APP_FILE_VERSIONS = window.APP_FILE_VERSIONS || {})['24'] = 'v.312'; // Version stamp (scripts/stamp-version.js)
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
    // ---- v.312 記録どうしの関係（関連づけ）----
    // 記録を1つずつ解釈するのではなく、同じ欲求の事実どうしの関係を型で探し、2つ以上の記録から1つの意味を言う。
    // 型：①同じ向きの裏づけ ②条件の違い（安静時と動作時） ③本人の言葉と観察の一致 ④一致しない ⑤入院前と今 ⑥治療とその効果。あわせて性格・生活からの予測。
    // 根拠の強さは型で決める（①③⑤⑥＝2つの記録がそろうので「考える」、②④・予測＝「可能性がある」）。
    const REL_MEANING = {
      pain: { agree: '痛みが日常の動作を直接妨げている', agreeBy: { 2: '痛みが食事の摂取を妨げている', 5: '痛みが睡眠を妨げている' }, worse: '痛みが動作によって強まっている', dir: '動く前に鎮痛を図り、痛みの少ない時間に動作の練習を進めること' },
      resp: { agree: '息苦しさの訴えが客観的な所見でも裏づけられ、酸素化が低下している', worse: '動いたときの呼吸の負荷にまだ十分に対応できていない', dir: '活動範囲を広げるときに、動いたときのSpO2と休んだ後の回復を観察すること' },
      sleep: { agree: '十分な睡眠がとれていない' },
      nutrition: { agree: '食事が十分に摂れていない' },
      bowel: { agree: '排便のコントロールがうまくいっていない' },
      nausea: { agree: '吐き気が食事を妨げている' },
      anxiety: { agree: '不安が強く、気持ちの負担になっている' },
      mobility: { agree: '動作に困難がある' },
      urine: { agree: '排尿に困難がある' },
      skin: { agree: '皮膚の状態に問題がある' },
      swallow: { agree: '飲み込みに困難がある' }
    };
    const REL_TREAT = [
      { dim: 'NRS', re: /鎮痛|ロキソ|カロナール|アセトアミノフェン|NSAIDs|オピオイド|フェンタニル|硬膜外|PCA|ブロック/ },
      { dim: 'SpO2', re: /酸素|利尿|フロセミド|ラシックス|NPPV|吸入|抗菌|抗生/ },
      { dim: 'O2', re: /利尿|フロセミド|ラシックス|NPPV|抗菌|抗生|吸入/ },
      { dim: '体温', re: /抗菌|抗生|解熱|クーリング/ },
      { dim: '摂取', re: /制吐|食形態|食事形態|ゼリー|とろみ|栄養補助/ },
      { dim: 'assist', re: /リハビリ|離床|PT|歩行訓練/ },
      { dim: 'mobility', re: /リハビリ|離床|PT|歩行訓練/ }
    ];
    const REL_TREAT_ACT = /開始|投与|内服|使用|導入|施行|増量|変更|始め|行[いっう]/;
    // 性格・生活の特徴と、それが今の問題にどう影響しうるか（記録に特徴の言葉があるときだけ）
    const REL_TRAITS = [
      { re: /我慢強|我慢する|弱音を吐かない|人に頼(?:る|ら)(?:のが|ことが)?(?:苦手|申し訳|嫌)|迷惑をかけたくない|遠慮(?:がち|深い|する)/, needs: [4, 5, 10, 3], pred: '痛みや困りごとを訴えずに我慢し、援助を求めないまま動くことを控える可能性がある' },
      { re: /心配性|神経質|不安が強い性格|気にする性格/, needs: [10, 14], pred: '見通しが示されないと不安が強まりやすく、説明の仕方や時機に配慮が要る' },
      { re: /几帳面|まじめ|真面目|責任感が強/, needs: [14, 2], pred: '決めたことを確実に続けられる力があり、自己管理を進める強みになる' },
      { re: /頑固|自分のやり方|こだわりが強|人の意見を聞かない/, needs: [14, 2], pred: '生活の変更を受け入れにくい可能性があり、本人の考えを聞いたうえで一緒に方法を決める必要がある' },
      { re: /独居|一人暮らし|ひとり暮らし/, needs: [9, 4, 14, 2], pred: '退院後は手助けを得にくく、安全な動作や自己管理を一人で行う必要がある' }
    ];
    function relClip(t, n = 34) {
      let x = String(t || '').normalize('NFKC').replace(/\s+/g, ' ').replace(/[。．\s]+$/, '').replace(/^[^:：「」、。]{1,8}[:：]\s*/, '');
      if (x.length <= n) return x;
      const cut = x.slice(0, n); const k = Math.max(cut.lastIndexOf('、'), cut.lastIndexOf(' '));
      return k > 8 ? cut.slice(0, k) : cut;
    }
    // 文のうち、型の語に当たる節（「、」「。」で区切った一続き）だけを取り出す
    function relSeg(t, re, n = 30) { const segs = String(t || '').normalize('NFKC').split(/[、。\n]/).map(x => x.trim()).filter(Boolean); const k = segs.findIndex(x => re.test(x)); return relClip(k >= 0 ? segs[k] : t, n); }
    // 名詞で終わる語句に「ことから」をつなぐときは「であることから」にする
    function relFrom(t) { return /(?:る|た|だ|い|ず|す|う|く|ぬ|む|ぶ|ぐ|つ)$/.test(t) ? `${t}ことから` : `${t}であることから`; }
    // 観察の記録が、その概念の異常をはっきり示しているか（数値は目安の値で、言葉は所見の語で）
    function relObsAbn(o, k) {
      const ms = n => (o.measures || []).find(m => m.name === n); const v = m => (m.to !== null ? m.to : m.value);
      if (k === 'pain') return (ms('NRS') && v(ms('NRS')) >= 4) || /表情|苦痛|顔をしかめ|さすって|かば[うっ]|疼痛のため|痛みのため/.test(o.text);
      if (k === 'resp') return (ms('SpO2') && v(ms('SpO2')) < 94) || /呼吸数\s*(?:2[2-9]|[3-9]\d)|息切れ|呼吸困難|努力呼吸|起座|肩呼吸/.test(o.text);
      if (k === 'nutrition') return /[0-5]割|半分|半量|少な|残し|摂取不良/.test(o.text);
      // そのほかの概念は、その概念の所見の語がある観察だけ（許可・予定の記録や別の所見とはそろえない）
      const OBS = { sleep: /眠れ|中途覚醒|覚醒|入眠困難|不眠|睡眠時間/, bowel: /排便(?:なし|がない)|腹部膨満|腸蠕動[^。]{0,4}(?:低下|微弱|減弱)|硬便/, nausea: /嘔吐|嘔気|悪心|吐/, anxiety: /表情|落ち着か|眠れ|涙|震え|不安(?:げ|そう|の訴え)|ため息|口数/, swallow: /むせ|嚥下|飲み込|誤嚥/, urine: /尿閉|残尿|失禁|頻尿|排尿困難/, skin: /発赤|びらん|潰瘍|褥瘡|掻痒|湿疹/, mobility: /介助|困難|できない|ふらつ|制限/ };
      return OBS[k] ? OBS[k].test(o.text) : false;
    }
    function relQuote(t) { const m = String(t || '').match(/「([^」]{2,40})」/); return m ? `「${m[1]}」` : ''; }
    function afRelations(cp, needId, labels = {}) {
      const items = (cp && cp.items || []).filter(i => i && !i.deleted && !i.aiSuggested && i.type !== 'unnecessary' && !i.diseaseGeneral && (i.type === 's' || i.type === 'o') && (i.hendersonIds || []).includes(needId));
      const byId = new Map(items.map(i => [i.id, i]));
      const L = ids => { const o = [...new Set(ids.map(id => labels[id]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ja', { numeric: true })); return o.length ? `（${o.join('・')}）` : ''; };
      const isPre = (f, i) => (i.assessmentCols && i.assessmentCols[needId] === 'preadmission') || (f.time && (f.time.phase === 'before')) || /^入院前/.test(String(i.timestamp || '')) || /入院前/.test(f.text);
      const facts = items.flatMap(i => afFactsOfItem(i).map(f => ({ ...f, item: i }))).filter(f => f.speaker !== 'family' && f.certainty === 'fact' && f.state !== 'planned' && f.state !== 'goal' && !(typeof afIsNurseAct === 'function' && afIsNurseAct(f.text)));
      const out = [];
      const add = (type, ids, text, extra = {}) => { if (!out.some(r => r.text === text)) out.push({ type, ids: [...new Set(ids)], text, ...extra }); };
      const prog = typeof afProgress === 'function' ? afProgress(cp, needId) : { dims: [] };
      const dims = prog.dims || [];
      // ① 同じ向きの裏づけ：2つ以上の側面が同じ向きに変わっている
      const better = dims.filter(d => d.dir === 'better'), worse = dims.filter(d => d.dir === 'worse');
      const sameDir = (list0, word) => {
        // 同じ測定（安静時と動作時のSpO2など）は1つと数え、別の側面が2つ以上そろうときだけ
        const list = list0.filter((d, k) => list0.findIndex(x => x.key === d.key) === k);
        if (list.length < 2) return;
        const parts = list.slice(0, 2).map(d => `${d.name}は${d.kind}${d.from.day}日目の${d.from.show}から${d.kind}${d.to.day}日目の${d.to.show}へ変わり`);
        add('support', list.slice(0, 2).flatMap(d => [d.from.itemId, d.to.itemId]), `${parts.join('、')}${L(list.slice(0, 2).flatMap(d => [d.from.itemId, d.to.itemId]))}、いずれも${word}を示していることから、全体として${word}にあると考える。`, { dir: word });
      };
      sameDir(better, '改善傾向'); sameDir(worse, '悪化傾向');
      // ② 条件の違い：同じ測定の、安静時（条件なし）と動作時の値（同じ日、なければいちばん近い日）
      const meas = facts.map(f => ({ f, when: afDayOf(f, f.item) })).filter(x => x.when);
      [['SpO2', 'resp', (r, a) => a <= r - 3 && a < 94, '%'], ['NRS', 'pain', (r, a) => a >= r + 2, '']].forEach(([name, k, gap, unit]) => {
        const pts = meas.flatMap(({ f, when }) => f.measures.filter(m => m.name === name).map(m => ({ f, when, v: m.to !== null ? m.to : m.value, act: /動作|体動|歩行|移乗|労作|離床|体位変換|荷重|リハビリ|清拭|トイレ/.test(afCondOf(f) + f.conds.join('')) })));
        const rest = pts.filter(p => !p.act), act = pts.filter(p => p.act);
        if (!rest.length || !act.length) return;
        const lastDay = Math.max(...act.map(p => p.when.day));
        const a = act.filter(p => p.when.day === lastDay).sort((x, y) => (name === 'SpO2' ? x.v - y.v : y.v - x.v))[0];
        const r = rest.slice().sort((x, y) => Math.abs(x.when.day - lastDay) - Math.abs(y.when.day - lastDay) || y.when.day - x.when.day)[0];
        if (!gap(r.v, a.v)) return;
        const show = v => `${v}${unit}`;
        const m = REL_MEANING[k];
        add('condition', [r.f.itemId, a.f.itemId], `安静時の${name}は${show(r.v)}だが、動いたときは${show(a.v)}${name === 'SpO2' ? 'まで下がる' : 'に強まる'}${L([r.f.itemId, a.f.itemId])}ことから、${m.worse}可能性がある。`, { key: k, dimKey: name });
      });
      // ③④ 本人の言葉と観察：同じ概念について、「」の言葉と記録の所見がそろうか、食い違うか（近い日どうし）
      const dayOf = f => { const w = afDayOf(f, f.item); return w ? w.day : null; };
      const quotes = facts.filter(f => f.speaker === 'patient' && /「/.test(f.text));
      const obs = facts.filter(f => f.speaker === 'record' && !/「/.test(f.text));
      const seenK = new Set();
      quotes.forEach(q => {
        const qf = typeof ctxFact === 'function' ? ctxFact(relQuote(q.text) || q.text) : null;
        if (!qf) return;
        Object.keys(REL_MEANING).forEach(k => {
          if (seenK.has(k) || !qf.concepts.has(k)) return;
          const near = o => { const a = dayOf(q), b = dayOf(o); return a === null || b === null || Math.abs(a - b) <= 1; };
          // 家族の様子（「母親は涙ぐんでいた」）は、本人の観察としてそろえない
          const o = obs.find(x => x.itemId !== q.itemId && (x.abnormal.has(k) || x.concepts.has(k)) && near(x) && relObsAbn(x, k) && !/母親|父親|妻|夫|娘|息子|家族|両親|長男|長女/.test(x.text));
          // 同じ言葉と同じ観察の組は、1つの意味だけを述べる
          if (!o || out.some(r => (r.type === 'agree' || r.type === 'disagree') && r.ids.includes(q.itemId) && r.ids.includes(o.itemId))) return;
          const qq = relQuote(q.text); if (!qq) return;
          let mean = (REL_MEANING[k].agreeBy && REL_MEANING[k].agreeBy[needId]) || REL_MEANING[k].agree;
          // 呼吸は、SpO2の低下がある観察とそろうときだけ「酸素化の低下」と言う
          if (k === 'resp' && !(o.measures || []).some(m => m.name === 'SpO2' && (m.to !== null ? m.to : m.value) < 94)) mean = '息苦しさや咳の訴えが客観的な所見でも裏づけられ、呼吸器の症状が実際に強まっている';
          const SEG = { pain: /痛|NRS|ペインスケール|表情|苦痛/, resp: /SpO2/.test(o.text) ? /SpO2/ : /呼吸|息切れ|咳|痰/, nutrition: /割|摂取|食/, sleep: /眠|覚醒/, swallow: /むせ|嚥下|飲み込|誤嚥/, anxiety: /表情|落ち着か|眠れ|涙|震え|不安|ため息/ }[k];
          const oSeg = SEG ? relSeg(o.text, SEG, 34) : relClip(o.text);
          if (qf.abnormal.has(k)) { seenK.add(k); add('agree', [q.itemId, o.itemId], `${qq}という言葉と、${oSeg}という観察${L([q.itemId, o.itemId])}がそろっていることから、${mean}と考える。`, { key: k }); }
          else if (qf.negated.has(k) && ['pain', 'anxiety'].includes(k) && /表情|苦痛|顔をしかめ|涙|落ち着か|眠れ|震え/.test(o.text)) { seenK.add(k); add('disagree', [q.itemId, o.itemId], `${qq}と話しているが、${relClip(o.text)}${L([q.itemId, o.itemId])}。言葉と様子が食い違っており、つらさを言葉にしていない可能性があるため、本人に確かめる必要がある。`, { key: k }); }
        });
      });
      // ⑤ 入院前と今：入院前の自立度・動ける範囲と、今のいちばん低い状態
      ['assist', 'mobility'].forEach(key => {
        const d = AF_DIMS.find(x => x.key === key); if (!d || !d.needs.includes(needId)) return;
        const val = f => { const t = afPlain(f.text); if (key === 'assist') { const hit = AF_ASSIST.filter(([re]) => re.test(t)); return hit.length ? Math.min(...hit.map(h => h[1])) : null; } return d.get(f); };
        // 住まいの説明（「2階建て(階段あり)」）や、条件・予定の文（「安定していたら」）は、自立度・動ける範囲の記録にしない
        const notAct = f => /住居|階建|寝具|家屋|間取り/.test(f.text) || /たら|れば|予定|目標|見込み/.test(afPlain(f.text));
        const pre = facts.filter(f => isPre(f, f.item) && !notAct(f)).map(f => ({ f, v: val(f) })).filter(x => x.v !== null && x.v !== undefined);
        const now = facts.filter(f => !isPre(f, f.item) && !notAct(f)).map(f => ({ f, v: d.get(f) })).filter(x => x.v !== null && x.v !== undefined);
        if (!pre.length || !now.length) return;
        // 今の状態は、いちばん新しい日の記録で見る（古い日の低い値を「現在」と言わない）
        const dd = x => { const w = afDayOf(x.f, x.f.item); return w ? w.day : -1; };
        const p = pre.sort((a, b) => b.v - a.v)[0], n = now.sort((a, b) => dd(b) - dd(a) || a.v - b.v)[0];
        if (p.v - n.v < 2 || out.some(r => r.type === 'before')) return;
        const RE = key === 'assist' ? /全介助|一部介助|軽介助|要介助|介助|見守り|付き添い|自立|自力|一人で|自分で/ : /床上|ベッド上|安静|臥床|端座位|座位|車椅子|車いす|立位|移乗|歩行器|杖|歩行|独歩/;
        const ps = relSeg(afPlain(p.f.text).replace(/^\s*入院前(?:は|に|[:：])?\s*/, ''), RE, 24), ns = relSeg(afPlain(n.f.text), RE, 28);
        const tail = needId === 4 ? '入院前と比べて活動量が大きく低下しており、筋力や体力の低下が進みやすいと考える。' : '入院前は自分で行えていた動作に、今は援助が必要になっている。できる部分は本人が行い、できない部分を補う援助が要ると考える。';
        const verbEnd = x => /(?:た|る|い|ず|だ)$/.test(x);
        add('before', [p.f.itemId, n.f.itemId], `入院前は${ps}${verbEnd(ps) ? 'が' : 'であったが'}、現在は${ns}${verbEnd(ns) ? '' : 'である'}${L([p.f.itemId, n.f.itemId])}。${tail}`);
      });
      // ⑥ 治療とその効果：治療の記録の後に、関係する側面がよくなっている
      better.forEach(d => {
        const tr = REL_TREAT.find(t => t.dim === d.key); if (!tr) return;
        const t = facts.find(f => tr.re.test(f.text) && REL_TREAT_ACT.test(f.text) && f.itemId !== d.to.itemId && f.itemId !== d.from.itemId && (() => { const w = afDayOf(f, f.item); return !w || w.day < d.to.day; })());
        if (!t || out.some(r => r.type === 'treat')) return;
        const what = ['assist', 'mobility'].includes(d.key) ? 'リハビリ' : '治療';
        add('treat', [t.itemId, d.from.itemId, d.to.itemId], `${relSeg(t.text, tr.re, 30)}${L([t.itemId])}の後、${d.name}は${d.kind}${d.from.day}日目の${d.from.show}から${d.kind}${d.to.day}日目の${d.to.show}へ変わっている${L([d.from.itemId, d.to.itemId])}ことから、${what}の効果が表れていると考える。`);
      });
      // 性格・生活からの予測
      const allItems = (cp && cp.items || []).filter(i => i && !i.deleted && i.text && (i.type === 's' || i.type === 'o'));
      const traitItems = new Set();
      // 性格・生活の特徴は、いちばん関係の深い欲求（表の1つ目）でだけ述べる（同じ文を欲求ごとに繰り返さない）
      REL_TRAITS.filter(t => t.needs[0] === needId).forEach(t => {
        const i = allItems.find(x => !traitItems.has(x.id) && t.re.test(String(x.text).normalize('NFKC')) && !/(?:妻|夫|娘|息子|長女|長男)[^。]{0,6}(?:は|が)[^。]{0,10}(?:独居|一人暮らし)/.test(x.text));
        if (!i) return;
        traitItems.add(i.id);
        const full = String(i.text).normalize('NFKC');
        const q = (full.match(/「[^」]{2,60}」/g) || []).find(x => t.re.test(x));
        if (q) {
          // 言葉の中の特徴は、言葉をそのまま引いて「〜と話していることから」とする（誰の言葉かも添える）
          const who = ((full.split(q)[0].match(/(妻|夫|娘|息子|長男|長女|家族)(?:から(?:は)?|は|が)?\s*$/) || [])[1]) || '';
          add('trait', [i.id], `${who ? `${who}が` : ''}${q}と話している${L([i.id])}ことから、${t.pred}。`);
          return;
        }
        const seg = relClip(full.split(/[。\n]/).find(s => t.re.test(s)) || i.text, 30);
        add('trait', [i.id], `${seg}${L([i.id])}${relFrom(seg).slice(seg.length)}、${t.pred}。`);
      });
      // 核の一文：改善の向きと、残っている課題をつなぎ、何が要点かを言う
      let core = null;
      const cond = out.find(r => r.type === 'condition');
      const imp = out.find(r => r.type === 'support' && r.dir === '改善傾向') || (better.length ? { text: '' } : null);
      if (cond && (imp || better.length)) {
        const m = REL_MEANING[cond.key];
        const what = better.length ? `${better.slice(0, 2).map(d => d.name).join('や')}は改善している` : '状態は改善している';
        core = `これらを合わせると、${what}が、動いたときの${cond.dimKey === 'NRS' ? '痛みの強まり' : 'SpO2の低下'}が残っている。そのため、${m.dir}が要点になる。`;
      } else if (worse.length) {
        core = `これらを合わせると、${worse.slice(0, 2).map(d => d.name).join('や')}は悪化の向きにあり、原因を確かめて早めに対応することが要点になる。`;
      }
      return { relations: out.slice(0, 4), core, usedIds: new Set(out.slice(0, 4).flatMap(r => r.ids)) };
    }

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

if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, { afRelations, afIsNurseAct, afNurseFacts, afFromNurseAct, NEED_VIEWPOINTS, NEED_VIEWPOINT_SOURCE, needViewpointTags, needViewpointsMissing, kwHasDrain, kwStripHistory, afClauses, afFactsOfItem, afFacts, afFactFor, afDatable, afSummary, afProgress, afMergeProgress, kwProfileFromText, kwProfile, kwWhenOf, kwApplies });
