    // ---- v.304 段階2：1枚のカードを、内部で一つひとつの事実に分ける（表示カードは分けない） ----
    // 事実ごとに、元のカード・時期（とその読み方）・条件（安静時・動作時など）・状態（実施・予定・中止・終了・許可）・
    // 否定と異常（注意機構の ctxFact）・確実性（事実・可能性・予防）・話し手（本人・家族）・数値の変化を持つ。
    // 判定・文章・検証はこの事実を共通に参照する。カードの分け方・S/O の規則は変えない。

    (window.APP_FILE_VERSIONS = window.APP_FILE_VERSIONS || {})['24'] = 'v.334'; // Version stamp (scripts/stamp-version.js)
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
    const AF_NURSE_ACT = /(?<!自己)(?:訪室|配膳|下膳|検温|巡視|環境整備|バイタルサインの測定)(?:した|する|を行う|を行った)?$|看護師から[^。]*を受ける$|(?:説明|指導|教育)(?:した|を行った|を実施した|を実施|を行う)?$|(?:相談|調整|依頼|手配)(?:した)?$|(?:を|に)(?:促した|伝えた|勧めた|声をかけた)$|^\s*【?(?:退院指導|服薬指導|栄養指導|生活指導|指導内容|説明内容)】?\s*[:：]/;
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
    // ---- v.313 関係の型の表（大量）----
    // a＝原因・背景の側、b＝結果・この欲求の側の事実。b はこの欲求の記録から選ぶ。
    // 見分け方：re（記録の地の文。「」の中は見ない）、q（本人の言葉「」の中）、ms（測定値と目安）、bg（入院前・背景の記録でもよい）。
    // lv：B＝2つの記録がそろう推論（考える）、C＝弱い推論（可能性がある）、R＝今後のおそれ（文の中で言い切る）。near：日のずれの許容（既定2日）。
    const RX = {
      pain: /痛(?:い|み|く|む)|疼痛|NRS\s*[4-9]|ペインスケール\s*[「(]?[4-9]|苦痛表情/,
      sleep: /眠れ(?:ない|なかった|ず)|中途覚醒|夜間[^。]{0,6}(?:覚醒|目が覚め)|入眠困難|不眠|熟睡感がない|睡眠[^。]{0,6}(?:不足|浅)/,
      intakeLow: /(?:食事|摂取|主食|副食|朝食|昼食|夕食)[^。]{0,8}(?:(?<!\d)[0-5]割|半分|半量|少な|進まない|摂れない|食べられない)|(?:(?<!\d)[0-5]割)摂取|食欲(?:が)?(?:ない|低下|不振)/,
      bowelNone: /排便(?:は)?(?:なし|ない|みられ(?:ない|ず)|がない)|\d+\s*日(?:間)?(?:排便なし|排便がない)|便秘/,
      nightUrine: /夜間[^。]{0,10}(?:トイレ|排尿|尿意)|夜間頻尿/,
      dyspnea: /息切れ|息苦し|呼吸困難|息が上が|SpO2[^。]{0,8}(?:低下|8\d|9[0-3](?!\d))/,
      fever: /発熱|3[89]\.\d\s*(?:℃|度)|37\.[5-9]\s*(?:℃|度)/,
      nausea: /悪心|嘔気|吐き気|嘔吐|気持ち悪|むかむか|ムカムカ/,
      immob: /安静(?!時)|臥床|ベッド上|床上|離床(?:でき|が進ま)/,
      opioid: /オピオイド|モルヒネ|オキシコドン|オキシコンチン|フェンタニル|トラマドール|タペンタドール|ヒドロモルフォン/,
      diuretic: /利尿|フロセミド|ラシックス|アゾセミド|スピロノラクトン|トルバプタン/,
      edema: /浮腫|むくみ/,
      weightUp: /体重[^。]{0,12}(?:増|\+\s*\d)/,
      fall: /転倒|転落|ふらつ/,
      unsteady: /ふらつ|すくみ|小刻み|突進|バランス|筋力[^。]{0,6}低下|MMT\s*[0-3]|歩行器|杖/,
      adl: /清拭|更衣|入浴|シャワー|洗髪|トイレ|歩行|洗面|整容/,
      adlHard: /介助|休憩|中断|途中で|休みながら|困難|できない|時間がかか/,
      anxietyQ: /不安|心配|怖|こわ|どうなる/,
      moveWord: /動|歩|立|起き|荷重|リハ|離床|座/,
      sedative: /睡眠薬|眠剤|ゾルピデム|マイスリー|ブロチゾラム|レンドルミン|エスゾピクロン|ルネスタ|抗不安薬|デパス/,
      antiHT: /降圧|アムロジピン|ニフェジピン|エナラプリル|カンデサルタン|オルメサルタン|利尿|α遮断|レボドパ|抗パーキンソン/,
      ortho: /起立時|立ち上がり時|起き上がり時|立位[^。]{0,4}(?:直後|時)/,
      dizzy: /ふらつ|めまい|眼前暗黒|血圧[^。]{0,6}低下/,
      dementia: /認知症|もの忘れ|物忘れ|HDS|MMSE|見当識障害/,
      danger: /転倒|ルート[^。]{0,6}(?:触|抜|引っ張)|ナースコール[^。]{0,8}(?:押せ|使え|押さ)|離院|徘徊/,
      line: /点滴|ルート|ドレーン|バルーン|尿道カテーテル|膀胱留置|ギプス|装具|シーネ/,
      restrict: /免荷|屈曲禁止|安静度|脱臼肢位|禁忌肢位|患肢[^。]{0,6}(?:禁止|制限)|荷重制限/,
      selfcareHard: /(?:清拭|更衣|入浴|洗髪|洗面|整容|着替)[^。]{0,10}(?:介助|困難|できない|時間)/,
      wet: /失禁|おむつ|オムツ|発汗|汗/,
      redness: /発赤|びらん|かぶれ|表皮剥離|褥瘡/,
      turnHard: /体位変換[^。]{0,8}(?:困難|介助|できない)|寝返り[^。]{0,6}(?:困難|できない)|自力で[^。]{0,6}(?:動けない|向きを変えられない)/,
      boneSite: /仙骨|踵|尾骨|大転子|後頭部/,
      sputum: /痰[^。]{0,10}(?:多|出しにく|絡|喀出困難|貯留|うまく出せ)/,
      cough: /咳嗽|咳(?:が|込|き込)/,
      smoke: /喫煙|タバコ|たばこ|煙草/,
      deepBreath: /深呼吸[^。]{0,6}(?:できない|困難|浅|しにく)|咳[^。]{0,6}(?:できない|弱|控え)|痰[^。]{0,6}出しにく/,
      infectLocal: /発赤|腫脹|熱感|排膿|膿|滲出液|刺入部/,
      catheter: /バルーン|尿道カテーテル|膀胱留置|CV|中心静脈/,
      hyperGlu: /血糖[^。]{0,6}(?:2\d\d|3\d\d|4\d\d|高)|HbA1c\s*[:：]?\s*(?:[7-9]|1\d)(?:\.\d)?/,
      hypoSign: /冷汗|手の震え|動悸|ふらつ|生あくび/,
      anemia: /貧血/,
      tired: /息切れ|ふらつ|倦怠|疲れ|だる/,
      question: /どうすれば|わから(?:ない|ず)|教えて|気を付け|気をつけ|いいの|大丈夫なの|ですか/,
      discharge: /退院/,
      burden: /面倒|続かな|守れ|大変|負担|好きな/,
      selfMng: /体重[^。]{0,4}測|塩分|内服|服薬|インスリン|血糖測定|食事制限|水分制限/,
      alone: /独居|一人暮らし|ひとり暮らし|日中[^。]{0,8}(?:独居|一人)/,
      needWatch: /介助|見守り|杖|歩行器|ふらつ|車椅子|車いす/,
      hobby: /趣味|楽しみ|好き|生きがい/,
      limited: /安静|制限|できない|禁止|行けない|できなく/,
      bodyChange: /ストーマ|人工肛門|脱毛|髪が抜|傷あと|手術の傷|切断|乳房/,
      bodyQ: /見たくない|嫌|ショック|恥ずかし|情けな|元の体/,
      toiletAid: /尿器|便器|ポータブル|おむつ|オムツ|床上排泄/,
      shyQ: /恥ずかし|嫌|申し訳|遠慮|迷惑/,
      hearing: /難聴|聞こえ(?:にく|づら)|補聴器|視力[^。]{0,4}低下/,
      explain: /理解|説明|聞き返|わから/,
      motiveQ: /頑張|がんば|早く[^。]{0,10}(?:帰|歩|動|治)|自分で|やってみ|リハビリ[^。]{0,6}(?:したい|頑張)/,
      progressUp: /(?:歩行|離床|リハビリ|歩け|立て)[^。]{0,16}(?:できた|延び|拡大|自立|可能となり|可能になっ|\d+\s*m)/,
      analgesic: /鎮痛|ロキソ|カロナール|アセトアミノフェン|NSAIDs|セレコックス|ボルタレン|PCA|硬膜外/,
      painEased: /痛[^。]{0,10}(?:軽減|和らい|落ち着|改善|楽)|NRS\s*[0-3](?!\d)|疼痛[^。]{0,6}(?:軽減|消失)/,
      o2: /酸素\s*\d|カニューレ|酸素マスク|リザーバー|(?<!Sp)O2\s*\d/,
      fluidLimit: /水分制限|飲水制限/,
      thirstQ: /喉が渇|のどが渇|喉がかわ|水が飲みた/,
      lowSalt: /減塩|塩分制限|心臓食|腎臓食|治療食/,
      tasteQ: /味がな|味が薄|まず|おいしくな|美味しくな/,
      denture: /義歯|入れ歯|歯がない|歯牙欠損/,
      chew: /咀嚼|噛め|かめない|むせ/,
      postop: /術後|手術/,
      ileus: /排ガス(?:は)?(?:なし|ない|みられず)|腸蠕動[^。]{0,4}(?:低下|微弱|減弱|聴取できず)/,
      lineQ: /管|点滴|チューブ|気にな|邪魔/,
      fearFallQ: /転ぶ|転倒|怖|こわ/,
      hesitate: /控え|ためら|拒否|進まない|やめ|嫌が/,
      swallowHard: /むせ|嚥下[^。]{0,4}(?:困難|障害|遅れ)|飲み込[^。]{0,6}(?:にく|づら)/,
      aspiration: /発熱|痰|肺炎|SpO2[^。]{0,6}(?:低下|8\d|9[0-3])/,
      lowAlb: /Alb\s*[:：]?\s*(?:[0-2](?:\.\d)?|3\.[0-4])(?!\d)|アルブミン[^。]{0,6}低/,
      woundSkin: /創|発赤|褥瘡|浮腫|皮膚/,
      inflamLab: /CRP\s*[:：]?\s*(?:[1-9]\d?(?:\.\d+)?)(?:\s*mg)?|WBC\s*[:：]?\s*(?:1\d{4}|[2-9]\d{4}|1\d(?:\.\d)?\s*(?:×|x|千))|白血球[^。]{0,6}(?:増|高)/,
      roleQ: /仕事|会社|職場|家事|孫|店|畑/,
      worryQ: /心配|迷惑|戻れ|休め|どうしよう|不安/,
      env: /同室|いびき|物音|音が|明る|モニター|アラーム|ナースコール|大部屋/,
      daytime: /日中[^。]{0,10}(?:傾眠|うとうと|眠気|ぼんやり|寝て)|昼寝|傾眠/,
      delir: /夜間[^。]{0,10}(?:大声|興奮|つじつま|ルート[^。]{0,4}(?:触|抜))|見当識|せん妄|昼夜逆転/,
      age: /(?:[7-9]\d)\s*歳|高齢/
    };
    const REL_RULES = [
      { id: 'pain>sleep', needs: [5], a: { re: RX.pain }, b: { re: RX.sleep }, lv: 'B', say: '痛みが睡眠を妨げている' },
      { id: 'painQ>sleep', needs: [5], a: { q: RX.pain }, b: { re: RX.sleep }, lv: 'B', say: '痛みが睡眠を妨げている' },
      { id: 'pain>intake', needs: [2], a: { re: RX.pain }, b: { re: RX.intakeLow }, lv: 'C', say: '痛みが食事の摂取を妨げている' },
      { id: 'pain>adl', needs: [4], a: { re: RX.pain }, b: { re: /離床[^。]{0,6}(?:できず|進まない|ためら)|歩行[^。]{0,4}(?:困難|できず)|動けない|動かせない|(?:移乗|起き上が|立ち上が)[^。]{0,8}(?:困難|できない)/, not: /許可/ }, lv: 'B', say: '痛みが離床や動作を妨げている' },
      { id: 'pain>fearQ', needs: [4, 10], a: { re: RX.pain }, b: { q: RX.anxietyQ, q2: RX.moveWord }, lv: 'C', say: '痛みの経験が、動くことへの不安につながっている' },
      { id: 'dysp>adl', needs: [4, 8, 6], a: { re: RX.dyspnea }, b: { re: RX.adl, re2: /息切れ|息が上が|呼吸困難|Borg|休憩|休みながら|SpO2[^。]{0,8}(?:低下|8\d|9[0-3](?!\d))|呼吸数[^。]{0,6}(?:2[2-9]|3\d)/ }, lv: 'B', say: '息切れが身の回りの動作を制限している' },
      { id: 'orthopnea>sleep', needs: [5], a: { re: /起座呼吸|横になると[^。]{0,8}(?:息|苦)|夜間[^。]{0,8}呼吸困難/ }, b: { re: RX.sleep }, lv: 'B', say: '横になると息苦しくなることが睡眠を妨げている' },
      { id: 'cough>sleep', needs: [5], a: { re: RX.cough }, b: { re: RX.sleep }, lv: 'C', say: '咳が睡眠を妨げている' },
      { id: 'nausea>intake', needs: [2], a: { re: RX.nausea }, b: { re: RX.intakeLow }, lv: 'B', say: '吐き気が食事の摂取量を減らしている' },
      { id: 'nauseaQ>intake', needs: [2], a: { q: RX.nausea }, b: { re: RX.intakeLow }, lv: 'B', say: '吐き気が食事の摂取量を減らしている' },
      { id: 'fever>intake', needs: [2], a: { re: RX.fever }, b: { re: RX.intakeLow }, lv: 'C', say: '発熱による消耗や食欲の低下が、摂取量の減少につながっている' },
      { id: 'mouth>intake', needs: [2], a: { re: /口内炎|口腔内[^。]{0,6}(?:痛|びらん)|口の中[^。]{0,6}痛|咽頭痛/ }, b: { re: RX.intakeLow }, lv: 'B', say: '口の中の痛みが食事を妨げている' },
      { id: 'mouthQ>intake', needs: [2], a: { q: /口の中[^」]{0,6}痛|口内炎|のどが痛/ }, b: { re: RX.intakeLow }, lv: 'B', say: '口の中の痛みが食事を妨げている' },
      { id: 'appetiteQ>intake', needs: [2], a: { q: /食欲(?:が)?ない|食べたくない|おなかがすかない|お腹がすかない/ }, b: { re: RX.intakeLow }, lv: 'B', say: '食欲の低下が、摂取量の減少として実際に現れている' },
      { id: 'intake>alb', needs: [2], a: { re: RX.intakeLow }, b: { re: RX.lowAlb }, lv: 'C', near: 7, say: '摂取量の不足が続き、栄養状態の低下が検査値にも表れている' },
      { id: 'alb>skin', needs: [8, 9], a: { re: RX.lowAlb, bg: true }, b: { re: RX.woundSkin }, lv: 'R', near: 7, say: '栄養状態の低下が、創や皮膚の治りにくさにつながるおそれがある' },
      { id: 'immob>bowel', needs: [3], a: { re: RX.immob }, b: { re: RX.bowelNone }, lv: 'B', near: 3, say: '安静による活動量の低下が腸の動きを弱め、排便がない状態につながっている' },
      { id: 'opioid>bowel', needs: [3], a: { re: RX.opioid }, b: { re: RX.bowelNone }, lv: 'C', near: 3, say: '医療用麻薬の作用で腸の動きが抑えられ、排便がない状態につながっている' },
      { id: 'intake>bowel', needs: [3], a: { re: /水分[^。]{0,8}(?:少な|控え|摂れ|不足)|(?<!\d)[0-5]割摂取|摂取[^。]{0,4}(?<!\d)[0-5]割/ }, b: { re: RX.bowelNone }, lv: 'C', near: 3, say: '食事や水分の量が少ないことが、便の量の減少や便の硬さにつながっている' },
      { id: 'bowel>distension', needs: [3], a: { re: RX.bowelNone }, b: { re: /腹部膨満|お腹が張|おなかが張|腹満|腹部緊満/ }, lv: 'B', say: '排便がないことで腹部の張りが生じている' },
      { id: 'bowel>distensionQ', needs: [3], a: { re: RX.bowelNone }, b: { q: /お腹が張|おなかが張|苦し|出そうで出ない/ }, lv: 'B', say: '排便がないことが、腹部の張りという苦痛になっている' },
      { id: 'postop>ileus', needs: [3], a: { re: RX.postop }, b: { re: RX.ileus }, lv: 'B', near: 3, say: '手術や麻酔の影響で、腸の動きがまだ戻りきっていない' },
      { id: 'diuretic>night', needs: [5], a: { re: RX.diuretic, bg: true }, b: { re: RX.nightUrine }, lv: 'C', say: '利尿薬の作用で夜間の排尿が増え、睡眠が途切れやすくなっている' },
      { id: 'night>sleep', needs: [5], a: { re: RX.nightUrine }, b: { re: RX.sleep }, lv: 'B', say: '夜間の排尿が睡眠を中断させている' },
      { id: 'night>fall', needs: [9], a: { re: RX.nightUrine }, b: { re: RX.unsteady }, lv: 'R', say: '夜間のトイレへの移動で転倒するおそれがある' },
      { id: 'anxQ>sleep', needs: [5], a: { q: RX.anxietyQ }, b: { re: RX.sleep }, lv: 'C', say: '不安が睡眠を妨げている' },
      { id: 'env>sleep', needs: [5], a: { re: RX.env }, b: { re: RX.sleep }, lv: 'C', say: '入院の環境の刺激（音や明るさ）が睡眠を妨げている' },
      { id: 'sleep>daytime', needs: [5], a: { re: RX.sleep }, b: { re: RX.daytime }, lv: 'B', say: '夜間の睡眠不足が、日中の眠気につながっている' },
      { id: 'sleep>delirium', needs: [5, 10], a: { re: RX.sleep }, b: { re: RX.delir }, lv: 'C', say: '睡眠の乱れが、せん妄を強めている' },
      { id: 'ortho>drug', needs: [9, 4], a: { re: RX.antiHT, bg: true }, b: { re: RX.ortho, re2: RX.dizzy }, lv: 'R', say: '起立時のふらつきに薬の作用が重なり、転倒するおそれがある' },
      { id: 'pd>fall', needs: [9, 4], a: { re: /すくみ|小刻み|突進|姿勢反射|動作緩慢|筋固縮/ }, b: { re: RX.fall }, lv: 'B', near: 7, say: '病気による歩き方や姿勢の変化が、ふらつきや転倒の起こりやすさにつながっている' },
      { id: 'age>fall', needs: [9], a: { re: RX.age, bg: true }, b: { re: RX.unsteady }, lv: 'B', near: null, say: '加齢による筋力やバランスの低下があり、転倒しやすい状態にある' },
      { id: 'sedative>fall', needs: [9], a: { re: RX.sedative, bg: true }, b: { re: /ふらつ|夜間[^。]{0,8}トイレ|転倒/ }, lv: 'R', say: '睡眠薬の作用が残る夜間や朝方に、ふらつきや転倒が起こるおそれがある' },
      { id: 'edema+weight', needs: [2, 3], a: { re: RX.edema }, b: { re: RX.weightUp }, lv: 'B', say: '体に水分がたまっていることが、むくみと体重の増加の両方に表れている' },
      { id: 'edema>dysp', needs: [1], a: { re: /浮腫|むくみ|体重[^。]{0,12}増|うっ血|胸水/ }, b: { re: RX.dyspnea }, lv: 'C', near: 3, say: '体にたまった水分が肺にも及び、息苦しさにつながっている' },
      { id: 'urine>weight', needs: [2, 3], a: { re: /尿量[^。]{0,8}(?:少|減|低下)|乏尿/ }, b: { re: RX.weightUp }, lv: 'B', say: '尿として出る水分が少なく、体に水分がたまっている' },
      { id: 'diuretic>weightDown', needs: [2, 3], a: { re: RX.diuretic, bg: true }, b: { re: /体重[^。]{0,12}(?:減|-\s*\d)|浮腫[^。]{0,6}(?:軽減|改善|消失)|尿量[^。]{0,6}(?:増|\d{4})/ }, lv: 'B', near: 7, say: '利尿薬により体にたまった水分が出され、効果が表れている' },
      { id: 'swallow>asp', needs: [2, 1], a: { re: RX.swallowHard }, b: { re: RX.aspiration }, lv: 'C', near: 3, say: '飲み込みの障害から誤嚥が起こり、呼吸器の症状につながっている' },
      { id: 'swallowQ>asp', needs: [2, 1], a: { q: /飲み込(?:みにく|めな|みづら)|むせ/ }, b: { re: RX.aspiration }, lv: 'C', near: 3, say: '飲み込みの障害から誤嚥が起こり、呼吸器の症状につながっている' },
      { id: 'sputum>spo2', needs: [1], a: { re: RX.sputum }, b: { re: /SpO2\s*[:：]?\s*(?:8\d|9[0-3])(?!\d)/ }, lv: 'C', say: '痰を出しきれないことが、酸素化の低下につながっている' },
      { id: 'sputumQ>spo2', needs: [1], a: { q: /痰|出せない|出しにく/ }, b: { re: /SpO2\s*[:：]?\s*(?:8\d|9[0-3])(?!\d)|呼吸数\s*(?:2[2-9]|3\d)/ }, lv: 'C', say: '痰を出しきれないことが、呼吸の状態の悪化につながっている' },
      { id: 'pain>breath', needs: [1], a: { re: RX.pain }, b: { re: RX.deepBreath }, lv: 'C', say: '痛みのために深呼吸や咳が十分にできず、痰がたまりやすい' },
      { id: 'smoke>sputum', needs: [1], a: { re: RX.smoke, bg: true }, b: { re: /痰/ }, lv: 'C', near: null, say: '喫煙の影響で気道の分泌物が多く、痰が出やすい' },
      { id: 'fever+lab', needs: [7, 9], a: { re: RX.fever }, b: { re: RX.inflamLab }, lv: 'B', say: '発熱と炎症の値の上昇がそろっており、体内で炎症が起きている' },
      { id: 'fever+local', needs: [7, 9], a: { re: RX.fever }, b: { re: RX.infectLocal }, lv: 'C', say: '発熱と局所の炎症の所見がそろっており、感染が起きている' },
      { id: 'cath>fever', needs: [7, 9], a: { re: RX.catheter }, b: { re: RX.fever }, lv: 'C', say: '体に入っている管が感染の入り口になっている' },
      { id: 'glu>infect', needs: [9], a: { re: RX.hyperGlu, bg: true }, b: { re: /創|感染|発熱|潰瘍/ }, lv: 'R', near: null, say: '血糖の高さが、感染しやすさや傷の治りにくさにつながるおそれがある' },
      { id: 'hypo>sign', needs: [2], a: { re: /低血糖|血糖[^。]{0,6}(?:[3-6]\d)(?!\d)/ }, b: { re: RX.hypoSign }, lv: 'B', say: '低血糖の症状が実際に出ている' },
      { id: 'anemia>tired', needs: [1, 4], a: { re: /貧血|Hb\s*[:：]?\s*(?:[5-9]|10)(?:\.\d)?(?!\d)/ }, b: { re: RX.tired }, lv: 'C', near: 3, say: '貧血による酸素を運ぶ力の低下が、息切れや疲れやすさにつながっている' },
      { id: 'q>discharge', needs: [14], a: { re: RX.discharge, bg: true }, b: { q: RX.question }, lv: 'B', near: null, say: '退院後の生活に向けて具体的に知りたいという関心があり、学ぶ準備ができている' },
      { id: 'burden>selfmng', needs: [14], a: { re: RX.selfMng, bg: true }, b: { q: RX.burden }, lv: 'R', near: null, say: '自己管理を続ける負担を感じており、退院後に続かなくなるおそれがある' },
      { id: 'alone>watch', needs: [9, 14], a: { re: RX.alone, bg: true }, b: { re: RX.needWatch }, lv: 'B', near: null, say: '見守りや手助けが必要な状態で一人で過ごす時間があり、退院後の安全に支援が要る' },
      { id: 'hobby>limit', needs: [13], a: { re: RX.hobby, bg: true }, b: { re: RX.limited }, lv: 'C', near: null, say: '楽しみにしていた活動が制限され、気分転換の機会が減っている' },
      { id: 'body>Q', needs: [10, 12, 8], a: { re: RX.bodyChange }, b: { q: RX.bodyQ }, lv: 'B', near: null, say: '体の変化を受け止めることにつらさがある' },
      { id: 'toilet>shy', needs: [3], a: { re: RX.toiletAid }, b: { q: RX.shyQ }, lv: 'R', near: null, say: '人の手を借りる排泄への抵抗から、排泄を我慢するおそれがある' },
      { id: 'line>dress', needs: [6, 8], a: { re: /点滴|ルート|ドレーン|ギプス|装具|シーネ/ }, b: { re: /更衣[^。]{0,10}(?:介助|困難|時間)|着替[^。]{0,8}(?:介助|困難)/ }, lv: 'C', say: 'ライン類や装具があることが、更衣を難しくしている' },
      { id: 'restrict>selfcare', needs: [6, 8], a: { re: RX.restrict }, b: { re: RX.selfcareHard }, lv: 'B', near: null, say: '治療上の動作の制限が、身の回りの動作に影響している' },
      { id: 'wet>skin', needs: [8], a: { re: RX.wet }, b: { re: RX.redness }, lv: 'B', say: '皮膚が湿った状態が続き、皮膚の傷みにつながっている' },
      { id: 'turn>skin', needs: [8], a: { re: RX.turnHard }, b: { re: RX.boneSite, re2: /発赤|褥瘡/ }, lv: 'B', say: '自分で体の向きを変えられないことが、圧迫による皮膚の変化につながっている' },
      { id: 'dementia>safety', needs: [9], a: { re: RX.dementia, bg: true }, b: { re: RX.danger }, lv: 'B', near: null, say: '危険の判断が難しく、自分で安全を守ることが難しい' },
      { id: 'hearing>explain', needs: [10, 14], a: { re: RX.hearing, bg: true }, b: { re: RX.explain }, lv: 'R', near: null, say: '聞こえや見え方の低下が、説明の理解に影響するおそれがある' },
      { id: 'motive>progress', needs: [4, 12], a: { q: RX.motiveQ }, b: { re: RX.progressUp }, lv: 'C', near: 3, say: '回復への意欲が、離床の進み具合を支えている' },
      { id: 'analgesic>eased', needs: [4], a: { re: RX.analgesic }, b: { re: RX.painEased }, lv: 'B', say: '鎮痛薬で痛みが和らいでおり、使う時機を工夫すれば動作を進められる' },
      { id: 'o2>spo2', needs: [1], a: { re: RX.o2 }, b: { re: /SpO2\s*[:：]?\s*(?:9[4-9]|100)(?!\d)/, not: /室内気|室内空気|RA(?![A-Za-z])|room\s*air|ルームエア|酸素(?:投与)?(?:終了|中止|off|オフ)/i }, lv: 'B', say: '酸素投与によって酸素化が保たれている。投与量を減らすときの変化を確かめる必要がある' },
      { id: 'fluid>thirst', needs: [2], a: { re: RX.fluidLimit, bg: true }, b: { q: RX.thirstQ }, lv: 'B', near: null, say: '水分制限による口の渇きが、つらさになっている' },
      { id: 'salt>taste', needs: [2], a: { re: RX.lowSalt, bg: true }, b: { q: RX.tasteQ }, lv: 'B', near: null, say: '治療食の味の物足りなさが、食事量の低下につながっている' },
      { id: 'denture>chew', needs: [2], a: { re: RX.denture, bg: true }, b: { re: RX.chew }, lv: 'C', near: null, say: '歯の状態が、噛むことや飲み込むことに影響している' },
      { id: 'line>moveQ', needs: [4], a: { re: RX.line }, b: { q: RX.lineQ }, lv: 'C', say: '体に入った管が気になり、動くことをためらわせている' },
      { id: 'fearFall>hesitate', needs: [4, 9], a: { q: RX.fearFallQ }, b: { re: /(?:歩行|離床|立位|リハビリ)[^。]{0,10}(?:控え|ためら|拒否|進まない|嫌が)/ }, lv: 'B', say: '転ぶことへの怖さが、離床を控えさせている' },
      { id: 'role>worry', needs: [12], a: { re: RX.immob, bg: true }, b: { q: RX.roleQ, q2: RX.worryQ }, lv: 'C', near: null, say: '入院による仕事や家庭での役割の中断が、心配の種になっている' },
      { id: 'dx>anxQ', needs: [10], a: { re: /と診断|診断名|疾患名|告知|再発|転移/, bg: true }, b: { q: RX.anxietyQ }, lv: 'B', near: null, say: '病気の診断や治療の始まりを受けて、今後の見通しが持てないことが不安につながっている' },
      { id: 'dx>questionQ', needs: [14], a: { re: /と診断|診断名|疾患名|手術を受け|術式|化学療法|透析導入|インスリン(?:導入|開始)|在宅酸素|HOT導入/, bg: true }, b: { q: RX.question }, lv: 'B', near: null, say: '病気や治療について確かな情報を求めており、学ぶ準備ができている' },
      { id: 'loss>moodQ', needs: [10, 12], a: { re: /麻痺|切断|脱毛|ストーマ|失禁|動けない|寝たきり|介助/, bg: true }, b: { q: /情けな|悔し|みじめ|役に立たな|元に戻ら/ }, lv: 'C', near: null, say: 'できないことが増えたことを、自分の価値の低下として受け止めている' },
      { id: 'restrictQ>mood', needs: [10, 13], a: { re: RX.restrict }, b: { q: /退屈|暇|つまらな|気が滅入|いらいら|イライラ/ }, lv: 'B', near: null, say: '動きを制限された生活が、気分の落ち込みやいらだちにつながっている' },
      // v.334: findings read together that point to a known clinical pattern (general conditions; said as a possibility)
      { id: 'rightBrain>neglect', needs: [2, 9, 4], a: { re: /右(?:中大脳動脈|大脳|半球|頭頂|側頭|被殻|視床)[^。、]{0,14}(?:梗塞|出血)|右脳/, bg: true }, b: { re: /左(?:側|の)[^。、]{0,10}(?:残す|残し|食べ残|気づかな|ぶつか|見落と|見えにく)/ }, lv: 'C', near: null, say: '右の脳の障害で左側に注意が向きにくくなり（左半側空間無視）、食事や移動で左側の見落としが起こっている' },
      { id: 'leftBrain>aphasia', needs: [10], a: { re: /左(?:中大脳動脈|大脳|半球|前頭|側頭|被殻|視床)[^。、]{0,14}(?:梗塞|出血)|左脳/, bg: true }, b: { re: /言葉が出(?:ない|にくい)|言い間違|話が通じ|うまく話せ|ことばが出/ }, lv: 'C', near: null, say: '左の脳の障害で言葉を話したり理解したりする働きが落ちている（失語）可能性があり、伝え方を工夫する必要がある' },
      { id: 'steroid>glu', needs: [2], a: { re: /ステロイド|プレドニ|デキサメタゾン|デカドロン|メチルプレドニゾロン|ソル・メドロール/, bg: true }, b: { re: /高血糖|血糖[^。、]{0,8}(?:上昇|高値|[2-4]\d\d)/ }, lv: 'C', near: null, say: 'ステロイドの作用で血糖が上がりやすくなっている可能性がある' },
      { id: 'dementia>sundown', needs: [10, 5], a: { re: /認知症|アルツハイマー|HDS|MMSE/, bg: true }, b: { re: /(?:夕方|夜間|夜)[^。、]{0,10}(?:落ち着かな|不穏|大声|帰ろうと|徘徊|混乱)/ }, lv: 'C', near: null, say: '夕方から夜にかけて混乱や落ち着かなさが強まる（夕暮れ症候群）可能性があり、時間帯に合わせた関わりが必要である' }
    ];
    // その欲求で、型の b（結果の側）に当たる記録があり、a に当たる記録もあるか（欲求の割り振りを決めるための簡易な確かめ）
    function relRuleFires(cp, r, n, facts, hit, pre) {
      const bs = facts.some(f => (f.item.hendersonIds || []).includes(n) && !pre(f) && hit(f, r.b));
      return bs && facts.some(f => (r.a.bg || !pre(f)) && hit(f, r.a));
    }
    // 2つの記録の関係を、型の表で探す。1つの欲求につき、強い推論から順に5つまで
    function relByRules(cp, needId, labels, already) {
      const items = (cp && cp.items || []).filter(i => i && !i.deleted && !i.aiSuggested && i.type !== 'unnecessary' && !i.diseaseGeneral && (i.type === 's' || i.type === 'o'));
      const facts = items.flatMap(i => afFactsOfItem(i).map(f => ({ ...f, item: i }))).filter(f => f.speaker !== 'family' && f.certainty === 'fact' && f.state !== 'planned' && f.state !== 'goal' && !(typeof afIsNurseAct === 'function' && afIsNurseAct(f.text)));
      const L = id => { const l = labels[id]; return l ? `（${l}）` : ''; };
      const dayOf = f => { const w = afDayOf(f, f.item); return w ? w.day : null; };
      const pre = f => (f.time && f.time.phase === 'before') || /^入院前/.test(String(f.item.timestamp || ''));
      const NEG = /(?:は|も)?(?:なし|ない|みられない|みられず|認めない|認めず|消失)(?:[。、]|$)/;
      const hit = (f, m) => {
        if (m.q) { const q = (String(f.text).match(/「[^」]{2,80}」/g) || []).find(x => m.q.test(x) && (!m.q2 || m.q2.test(x))); return q || null; }
        // 基準値の括弧は外す。問いかけ・目的・注意や予防の見立て・痛みの弱い値の節は、所見として使わない
        const t = afPlain(f.text).replace(/\s*[（(]\s*基準値[^）)]*[）)]?/g, '').replace(/^([^:：「」、。\d]{1,8})\s*[:：]\s*(?=\S)/, '$1は');
        if (m.not && m.not.test(t)) return null;
        const OPIN = /尋ね|聞くと|について|目的|注意が必要|必要がある|予防|リスク|おそれ|可能性|予定|指導|説明/;
        const seg = t.split(/[、。]/).find(x => m.re.test(x) && !NEG.test(x.slice(x.search(m.re))) && !OPIN.test(x) && !(/NRS|ペインスケール|安静時|体動時/.test(x) && m.re === RX.pain && !/[4-9]|10/.test((x.match(/\d+/g) || []).join(' '))));
        if (!seg) return null;
        if (m.re2 && !m.re2.test(t)) return null;
        return relClip(seg, 30);
      };
      const out = [];
      const usedPair = new Set(already || []);
      const said = new Set();
      REL_RULES.filter(r => r.needs.includes(needId)).forEach(r => {
        if (out.length >= 8 || said.has(r.say)) return;
        // 同じ型は、関係が成り立つ欲求のうち表の順でいちばん先の欲求でだけ述べる（同じ文を欲求ごとに繰り返さない）
        const home = r.needs.find(n => n === needId || relRuleFires(cp, r, n, facts, hit, pre));
        if (home !== needId) return;
        const bs = facts.filter(f => (f.item.hendersonIds || []).includes(needId) && !pre(f)).map(f => ({ f, s: hit(f, r.b) })).filter(x => x.s);
        if (!bs.length) return;
        const as = facts.map(f => ({ f, s: hit(f, r.a) })).filter(x => x.s && (r.a.bg || !pre(x.f)));
        for (const b of bs.slice().reverse()) {
          const near = r.near === undefined ? 2 : r.near;
          const a = as.find(x => x.f.itemId !== b.f.itemId && (near === null || r.a.bg && pre(x.f) || (() => { const da = dayOf(x.f), db = dayOf(b.f); return da === null || db === null || (Math.abs(da - db) <= near && da <= db + (r.lv === 'B' ? 0 : 1)); })()));
          if (!a) continue;
          const key = `${a.f.itemId}|${b.f.itemId}`;
          if (usedPair.has(key)) continue;
          usedPair.add(key); said.add(r.say);
          const end = r.lv === 'B' ? 'と考える' : r.lv === 'C' ? '可能性がある' : '';
          const say = r.lv === 'C' ? r.say.replace(/(?:ている|ていない|でいる)$/, m => m) : r.say;
          // 2つの記録を順に述べ（原因の側は続ける形、結果の側は言い切る形）、「これらを合わせると」で1つの意味にする
          const isQ = x => /^「/.test(x);
          const fin = x => x.replace(/があり$/, 'がある').replace(/(?<![あ])り$/, 'る').replace(/し$/, 'した').replace(/(?<=[進休])み$/, 'む').replace(/認め$/, '認める').replace(/増加$/, '増加している');
          const aT = isQ(a.s) ? `${a.s}${L(a.f.itemId)}と話しており` : `${a.s}${L(a.f.itemId)}`;
          const bT = isQ(b.s) ? `${b.s}${L(b.f.itemId)}と話している` : `${fin(b.s)}${L(b.f.itemId)}`;
          out.push({ type: 'rule', rule: r.id, lv: r.lv, ids: [a.f.itemId, b.f.itemId], text: `${aT}、${bT}。これらを合わせると、${say}${end}。` });
          break;
        }
      });
      const rank = { B: 0, R: 1, C: 2 };
      return out.sort((x, y) => rank[x.lv] - rank[y.lv]);
    }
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
      // v.313: 型の表による関係を足す（記録の組が重ならないもの）。全体で6つまで
      const pairs = out.map(r => r.ids.slice(0, 2).join('|'));
      const ruled = relByRules(cp, needId, labels, pairs);
      const all = out.slice(0, 4).concat(ruled).slice(0, 6);
      return { relations: all, core, usedIds: new Set(all.flatMap(r => r.ids)) };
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

if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, { REL_RULES, afRelations, afIsNurseAct, afNurseFacts, afFromNurseAct, NEED_VIEWPOINTS, NEED_VIEWPOINT_SOURCE, needViewpointTags, needViewpointsMissing, kwHasDrain, kwStripHistory, afClauses, afFactsOfItem, afFacts, afFactFor, afDatable, afSummary, afProgress, afMergeProgress, kwProfileFromText, kwProfile, kwWhenOf, kwApplies });
