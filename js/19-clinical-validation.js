// 臨床の根拠の検証（疾患・年齢・診療科に依存しない共通の仕組み）。
// ① 欲求ごとの判定が引用する根拠が、本当に元のカードに書かれているかを確かめる（出典のないものは根拠に使わない）
// ② 経過（改善傾向・悪化傾向・変化なし・経過不明）を、日ごとの記録から別の属性として付ける
// ③ 食事・排泄・清潔などを「できること／実際の状態／不快・安全」の側面に分けて見る
// ④ 看護問題の根拠が、その問題に関係する記録かを確かめる（否定された所見・無関係なカードは根拠にしない）
// ⑤ 検査値の単位の誤りを見つける（元の値は直さない）
// 元の表示カードは変えない。判定の4区分（充足・未充足・判定保留・情報不足）も増やさない。

    (window.APP_FILE_VERSIONS = window.APP_FILE_VERSIONS || {})['19'] = 'v.336'; // Version stamp (scripts/stamp-version.js)

    const cvNorm = t => String(t || '').normalize('NFKC');
    const cvPlain = t => cvNorm(t).replace(/[「」『』\s]/g, '');

    // 否定された所見（「嘔気・嘔吐なし」など）は、あるものとして数えない
    function cvAffirmed(re, text) {
      if (typeof rmPositiveMatch === 'function') return !!rmPositiveMatch(re, text);
      const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'); const t = cvNorm(text); let m;
      while ((m = g.exec(t)) !== null) { const rest = t.slice(m.index + m[0].length).split(/[。\n]/)[0]; if (!/^[^、。]{0,6}?(?:なし|無し|ない|認めず|みられず|陰性)/.test(rest)) return m; }
      return null;
    }

    // ---- ① 根拠の出典確認 ----
    function cvTraceable(factText, item) {
      const f = cvPlain(factText), t = cvPlain(item && item.text);
      if (!f || !t) return false;
      if (t.includes(f)) return true;
      if (f.length <= 2) return false;
      const grams = []; for (let k = 0; k < f.length - 1; k++) grams.push(f.slice(k, k + 2));
      return grams.filter(g => t.includes(g)).length / grams.length >= 0.5 || t.includes(f.slice(0, 3));
    }
    // 「貧血・出血（入院時→術後1日目）」のような表の見出しだけのカードは、所見ではない
    function cvHeadingOnly(item) {
      const t = cvNorm(item && item.text).trim();
      return /^[^\d]{1,30}[（(](?:入院時|術前|術後|入院前)[^）)]{0,12}→[^）)]{0,16}[）)]$/.test(t);
    }
    // その欲求とは別の領域の動作・状態を述べた一文は、その欲求の判定根拠にしない（例：食事の判定に「端坐位になり」を使わない）
    const CV_CLAUSE_OFFTOPIC = {
      2: { off: /端坐位|起き上が|起立|歩行|移乗|立位|寝返り|ADL/, need: /摂取|食べ|食欲|食事量|割|嚥下|むせ|栄養|水分/ },
      3: { off: /端坐位|起き上が|歩行|移乗|立位|寝返り/, need: /排尿|排便|尿|便|トイレ|排泄|ガス|腸/ },
      8: { off: /端坐位|起き上が|歩行|立位/, need: /入浴|清拭|更衣|洗髪|皮膚|創|発赤|清潔|整容|口腔/ },
      // 環境（安全な環境を保てるか）：保険・家族の病歴や構成・嗜好品・年齢性別・基準値つきの検査値は、安全の判断に直接つながらない
      9: { off: /保険|家系|(?:祖|父|母).{0,6}亡くし|家族構成|同居|喫煙|飲酒|アルコール|嗜好|\d+\s*[歳歲]|基準値[:：]|血小板|Plt|ヘマトクリット|Ht\b/, need: /転倒|転落|安全|危険|ライン|ドレーン|チューブ|カテーテル|ベッド|柵|ナースコール|せん妄|離床|感染|褥瘡|出血|手すり|段差|住環境|階段|見当識|ふらつ|眼鏡|補聴|義歯|視力|聴力|ふらつき/ }
    };
    function cvOffTopic(needId, text) { const r = CV_CLAUSE_OFFTOPIC[needId]; const t = cvNorm(text); return !!r && r.off.test(t) && !r.need.test(t); }
    function cvTraceableNeedWord(needId, text) { const r = CV_CLAUSE_OFFTOPIC[needId]; return !r || r.need.test(cvNorm(text)); }
    function cvValidateSufficiency(cp, res) {
      const by = new Map((cp.items || []).map(i => [String(i.id), i]));
      Object.keys(res || {}).forEach(nid => Object.keys(res[nid] || {}).forEach(ph => {
        const r = res[nid][ph];
        if (!r || !r.facts || (!(r.facts.against || []).length && !(r.facts.for || []).length)) return;
        const bad = [];
        const keep = list => (list || []).filter(f => {
          const it = by.get(String(f.id));
          const why = !it ? '元のカードが見つからない' : cvOffTopic(Number(nid), f.text) ? 'その欲求とは別の領域の記述' : cvOffTopic(Number(nid), it.text) && !cvTraceableNeedWord(Number(nid), f.text) ? 'その欲求とは別の領域の記述' : cvHeadingOnly(it) ? '表の見出しだけで所見ではない' : (!f.ref && !cvTraceable(f.text, it)) ? '引用した語が元のカードに書かれていない' : '';
          if (why) bad.push({ id: f.id, text: f.text, why });
          return !why;
        });
        r.facts.against = keep(r.facts.against); r.facts.for = keep(r.facts.for);
        if (!bad.length) return;
        r.invalidatedEvidence = bad;
        const A = r.facts.against.length, F = r.facts.for.length;
        const quote = l => l.slice(0, 3).map(f => `「${String(f.text).slice(0, 30)}」`).join('');
        if (!A && !F) { r.verdict = 'unknown'; r.reason = ''; r.evidence = []; r.need = `判定の根拠として使える記録（${(typeof sufficiencyNeededInfo === 'function' && sufficiencyNeededInfo(Number(nid))) || '実際の状態や自立度'}）が確認できない`; delete r.needsConfirmation; return; }
        if (r.verdict === 'unmet' && !A) r.verdict = F ? 'met' : 'unknown';
        else if (r.verdict === 'met' && !F) r.verdict = A ? 'unmet' : 'unknown';
        else if (r.verdict === 'conflict') { if (A && !F) r.verdict = 'unmet'; else if (F && !A) r.verdict = 'met'; }
        const use = r.verdict === 'met' ? r.facts.for : r.facts.against;
        r.reason = quote(use.length ? use : r.facts.for.concat(r.facts.against));
        r.evidence = (use.length ? use : r.facts.for.concat(r.facts.against)).slice(0, 5).map(f => f.id);
      }));
      return res;
    }

    // ---- ② 経過（別の属性。4つの判定区分は変えない） ----
    function cvProgress(cp, needId) {
      const rows = (cp.items || []).filter(i => i && !i.deleted && !i.aiSuggested && i.type !== 'unnecessary' && !i.diseaseGeneral && (i.hendersonIds || []).includes(needId) && (i.assessmentCols?.[needId] || '') !== 'preadmission');
      const pts = [];
      rows.forEach(i => {
        let v = null; try { v = sufficiencyCardVerdict(i, needId, 'post'); } catch (e) { v = null; }
        const d = typeof suffDayOf === 'function' ? suffDayOf(i) : null;
        if (v && (v.v === 'met' || v.v === 'unmet') && d !== null) pts.push({ id: i.id, day: d, v: v.v });
      });
      const days = [...new Set(pts.map(p => p.day))].sort((a, b) => a - b);
      if (days.length < 2) return { value: 'unknown', label: '経過不明', days: days.length };
      const at = d => { const g = pts.filter(p => p.day === d); return g.some(p => p.v === 'unmet') ? 'unmet' : 'met'; };
      const first = at(days[0]), last = at(days[days.length - 1]);
      const value = first === 'unmet' && last === 'met' ? 'improving' : first === 'met' && last === 'unmet' ? 'worsening' : 'unchanged';
      return { value, label: { improving: '改善傾向', worsening: '悪化傾向', unchanged: '変化なし' }[value], from: first, to: last, firstDay: days[0], lastDay: days[days.length - 1], evidence: pts.map(p => p.id) };
    }

    // ---- ③ 側面ごとの評価（できること／実際の状態／不快・安全） ----
    const CV_DIMENSIONS = {
      2: [
        { key: 'ability', label: '自分で食べられるか', ok: /自力(?:で)?摂取|自分で(?:食|摂)|セッティング後[^。]{0,8}摂取/, ng: /摂取介助|食べさせ|自力摂取(?:でき|不能)|手が(?:動かず|使えず)/ },
        { key: 'appetite', label: '食欲', ok: /食欲(?:あり|良好|が出|旺盛)|おいしい|美味/, ng: /食欲(?:なし|がない|低下|不振)|食べたくない|あまり食欲がない/ },
        { key: 'intake', label: '実際の摂取量', ok: /全量|[89]割|10割|完食/, ng: /(?:^|[^0-9])[0-5]割|半分|摂取量(?:低下|減少)|少量のみ|残す/ },
        { key: 'swallow', label: '嚥下', ok: /むせ(?:なし|ない)|嚥下(?:良好|問題なし)/, ng: /むせ(?:あり|込む)|嚥下(?:障害|困難|低下)/ }
      ],
      3: [
        { key: 'urine', label: '排尿の状態', ok: /排尿(?:あり|良好|自立|問題なし)|尿量(?:良好|十分)|自尿あり/, ng: /尿閉|頻尿|排尿(?:困難|痛)|残尿|失禁|尿量(?:減少|少な)|乏尿/ },
        { key: 'bowel', label: '排便の状態', ok: /排便(?:あり|あった|良好|\d回)/, ng: /便秘|排便(?:なし|がない|ない)|硬便|下痢|排ガス(?:なし|なく)/ },
        { key: 'toileting', label: '自分でトイレに行けるか', ok: /トイレ(?:まで)?(?:歩行|自立|自分で)|排泄[^。]{0,6}自立/, ng: /(?:トイレ|排泄)[^。]{0,12}(?:全介助|介助|おむつ|ポータブル|ベッド上)|膀胱留置カテーテル|尿道留置カテーテル/ },
        { key: 'comfort', label: '不快感', ok: /(?!)/, ng: /腹部?膨満|腹痛|残便感|排尿時痛|腹満/ }
      ],
      8: [
        { key: 'ability', label: '自分で清潔にできるか', ok: /(?:入浴|洗髪|清拭|更衣|整容)[^。]{0,8}自立/, ng: /(?:全介助|一部介助)|(?:入浴|清拭|更衣|洗髪)[^。]{0,8}介助|看護師[^。]{0,12}(?:清拭|清潔ケア|更衣|洗髪)|入浴[:：\s]*(?:不可|禁止)/ },
        { key: 'skin', label: '皮膚の状態', ok: /皮膚(?:問題なし|良好|異常なし)/, ng: /発赤|褥瘡|びらん|皮膚トラブル|創[^。]{0,4}(?:腫脹|熱感|滲出)/ },
        { key: 'comfort', label: '清潔についての本人の快・不快', ok: /さっぱり|気持ちよ/, ng: /ベタベタ|べたべた|べたつき|かゆい|不快|気持ち(?:が)?悪い/ }
      ]
    };
    function cvDimensions(cp, needId, phaseKey) {
      const defs = CV_DIMENSIONS[needId]; if (!defs) return null;
      const isPreAdm = i => (i.assessmentCols?.[needId] || '') === 'preadmission' || /^入院前/.test(String(i.timestamp || ''));
      const surgical = typeof isSurgicalPatient === 'function' && typeof surgPhaseOf === 'function' && isSurgicalPatient(cp);
      // v.274: 側面（実際の摂取量など）は、判定する時期の記録だけで評価する。術前の「全量摂取」を、術後（絶飲食など）の現在の状態として数えない。
      const inPhase = i => {
        if (phaseKey === 'pre') return isPreAdm(i);
        if (isPreAdm(i)) return false;
        if (phaseKey === 'preop') return !surgical || surgPhaseOf(i, cp) === 'pre';
        return !(surgical && surgPhaseOf(i, cp) === 'pre');
      };
      const cards = (cp.items || []).filter(i => i && !i.deleted && !i.aiSuggested && i.type !== 'unnecessary' && !i.diseaseGeneral && (i.hendersonIds || []).includes(needId) && inPhase(i) && !cvHeadingOnly(i));
      return defs.map(d => {
        const hits = cards.map(i => ({ i, ng: !!cvAffirmed(d.ng, i.text), ok: !!cvAffirmed(d.ok, i.text) })).filter(x => x.ng || x.ok);
        const days = hits.map(x => suffDayOf(x.i));
        const lastDay = days.every(x => x !== null) && days.length ? Math.max(...days) : null;
        const latest = lastDay === null ? hits : hits.filter(x => suffDayOf(x.i) === lastDay);
        const state = !latest.length ? 'none' : latest.some(x => x.ng) ? 'ng' : 'ok';
        return { key: d.key, label: d.label, state, evidence: latest.map(x => x.i.id) };
      });
    }
    // 1つの側面が良くても、他の側面に課題が残るなら、その欲求全体を「満たされている」とは判定しない（判定保留）
    function cvApplyDimensions(cp, res) {
      Object.keys(CV_DIMENSIONS).forEach(nid => {
        const r = res && res[nid]; if (!r) return;
        const dims = cvDimensions(cp, Number(nid), 'all'); if (!dims) return;
        Object.keys(r).forEach(ph => { if (r[ph]) r[ph].dimensions = ph === 'all' ? dims : cvDimensions(cp, Number(nid), ph); });
        const all = r.all; if (!all || all.verdict !== 'met') return;
        const ng = dims.filter(d => d.state === 'ng');
        if (ng.length) {
          all.verdict = 'conflict'; all.dimensionConflict = true;
          all.reason = `${dims.filter(d => d.state === 'ok').map(d => d.label).join('・') || '一部の側面'}は保たれているが、${ng.map(d => d.label).join('・')}に課題が残る`;
        }
      });
      return res;
    }

    // ---- ③' 進み具合を付ける ----
    function cvAttachProgress(cp, res) {
      // v.305: 判定の経過に、事実の変化から見た経過（js/24 afProgress）を合わせる
      Object.keys(res || {}).forEach(nid => { if (res[nid] && res[nid].all) { const v = cvProgress(cp, Number(nid)); res[nid].all.progress = typeof afProgress === 'function' ? afMergeProgress(v, afProgress(cp, Number(nid))) : v; } });
      return res;
    }
    function cvPostProcessSufficiency(cp, res) {
      try { cvValidateSufficiency(cp, res); } catch (e) { console.warn('evidence validation failed', e); }
      try { cvApplyDimensions(cp, res); } catch (e) { console.warn('dimension evaluation failed', e); }
      try { cvAttachProgress(cp, res); } catch (e) { console.warn('progress evaluation failed', e); }
      return res;
    }

    // ---- ④ 看護問題の根拠の関連性 ----
    const CV_FAMILIES = [
      { id: 'nausea', label: /悪心|嘔気|嘔吐/, ev: /悪心|嘔気|嘔吐|吐き気|吐気|むかむか|制吐|オピオイド|腸蠕動|排ガス|食欲/, symptom: /悪心|嘔気|嘔吐|吐き気|吐気|むかむか/ },
      { id: 'pain', label: /疼痛|痛み/, ev: /痛|NRS|ペインスケール|鎮痛|表情|苦痛|ロキソ|アセリオ|レペタン/, symptom: /痛|疼痛/ },
      { id: 'resp', label: /呼吸|肺|無気肺|気道|排痰|ガス交換/, ev: /呼吸|SpO2|酸素|咳|痰|肺|喫煙|%VC|FEV|麻酔|挿管|疼痛|離床|体位|深呼吸|胸|術/ },
      { id: 'vte', label: /血栓|塞栓|DVT/, ev: /下肢|腫脹|ホーマンズ|Dダイマー|ヘパリン|抗凝固|弾性|ストッキング|フットポンプ|安静|離床|術|骨折|ベッド上|歩行|臥床|しびれ|肥満|BMI|喫煙/ },
      { id: 'delirium', label: /混乱|せん妄/, ev: /せん妄|混乱|見当識|認知|夜間|睡眠|不穏|\d+歳|高齢|ここはどこ|環境|入院|麻酔|疼痛|薬|ライン|カテーテル/ },
      { id: 'infection', label: /感染/, ev: /創|ドレーン|カテーテル|ライン|点滴|発熱|体温|℃|CRP|WBC|白血球|排液|発赤|腫脹|熱感|滲出|糖尿|栄養|Alb|術/ },
      { id: 'fall', label: /転倒|転落/, ev: /転倒|転落|ふらつ|歩行|移乗|立位|筋力|MMT|バランス|めまい|貧血|Hb|ヘモグロビン|鎮痛|睡眠薬|下肢|しびれ|認知|せん妄|夜間|トイレ|車椅子|車いす|ベッド上|離床|ライン|ドレーン|カテーテル|視力|\d+歳|高齢/ },
      { id: 'dislocation', label: /脱臼/, ev: /脱臼|股関節|屈曲|内旋|内転|禁忌肢位|後方|体位|術式|人工骨頭|BHA|THA|外転枕|体動|移乗|リハ|筋力|荷重/ },
      { id: 'nutrition', label: /栄養|摂取/, ev: /食|摂取|食欲|体重|BMI|Alb|TP|嚥下|悪心|口腔|歯|義歯|水分|点滴|禁食|絶食|割/ },
      { id: 'disuse', label: /廃用|可動|活動|ADL|セルフケア/, ev: /安静|臥床|離床|歩行|移乗|ADL|介助|筋力|MMT|活動|リハ|免荷|固定|牽引|車椅子|車いす|清拭|更衣|入浴|排泄|痛|不安|怖/ },
      { id: 'constipation', label: /便秘|排便/, ev: /排便|便|腸蠕動|排ガス|オピオイド|安静|水分|食事|腹部|膨満|下剤/ },
      { id: 'urine', label: /排尿|尿/, ev: /尿|カテーテル|膀胱|残尿|排尿|腎|Cr|BUN|eGFR/ },
      { id: 'skin', label: /皮膚|褥瘡|圧迫/, ev: /皮膚|発赤|褥瘡|圧迫|Braden|ずれ|体位|栄養|Alb|浮腫|創|湿潤|体動|寝返り/ },
      { id: 'sleep', label: /睡眠/, ev: /睡眠|眠|覚醒|夜間|不眠|疼痛|環境|音/ },
      { id: 'anxiety', label: /不安(?!定)|恐怖|ストレス|対処/, ev: /不安|怖|心配|恐|緊張|眠れ|戸惑|ストレス|説明|手術|家族|今後|退院/ }
    ];
    function cvFamilyOf(problemLabel) { const l = cvNorm(problemLabel); let best = null, bi = 1e9; CV_FAMILIES.forEach(f => { const m = l.match(f.label); if (m && m.index < bi) { best = f; bi = m.index; } }); return best; } // 問題名の先頭に近い語を優先（睡眠パターン混乱→睡眠）
    // その看護問題の根拠として使ってよい記録か。無関係な記録・否定された所見は使わない。
    // 「ないこと」自体が所見になる語（排便なし・摂取量の低下など）は、否定として捨てない
    const CV_ABSENCE_IS_FINDING = /(?:排便|排ガス|排尿|自尿|尿量|摂取|睡眠|食欲|食事)[^、。]{0,4}(?:なし|ない|なく|低下|減少)|眠れ(?:ない|なかった)/;
    function cvEvidenceRelevant(problemLabel, text) {
      // これから行う予定（手術予定など）は、その問題を裏付ける所見ではない
      if (/予定\s*[)）。]?\s*$/.test(cvNorm(text).trim()) && cvNorm(text).trim().length < 40) return false;
      const fam = cvFamilyOf(problemLabel);
      if (!fam) return true;
      // 根拠の文字列は「項目名：内容」の形が多い。項目名だけが一致しても関係あるとは言えないので、内容の側で確かめる。
      const raw = cvNorm(text); const pm = raw.match(/^([^:\d][^:]{0,24}):\s*/); const t = pm && raw.length - pm[0].length > 6 ? raw.slice(pm[0].length) : raw;
      const hit = cvAffirmed(fam.ev, t) || (CV_ABSENCE_IS_FINDING.test(t) && fam.ev.test(t));
      if (!hit) return false;
      const risk = /リスク|おそれ|可能性/.test(cvNorm(problemLabel));
      if (!risk && fam.symptom && !cvAffirmed(fam.symptom, t)) return false; // 実際に起きている問題は、症状が「ある」記録だけを根拠にする
      return true;
    }
    function cvFilterEvidenceTexts(problemLabel, list) { return (list || []).filter(x => cvEvidenceRelevant(problemLabel, typeof x === 'string' ? x : (x && x.text) || '')); }

    // 看護問題の区分：実際／リスク／改善中／根拠が足りない候補
    function cvProblemStatus(cp, plan) {
      const label = cvNorm(plan && plan.problem);
      const cards = new Map((cp.items || []).map(i => [String(i.id), i]));
      const ev = (plan.evidenceIds || []).map(id => cards.get(String(id))).filter(Boolean);
      if (/（候補）|\(候補\)/.test(label) || !ev.length) return { kind: 'candidate', label: '根拠を確かめる候補' };
      if (/リスク|おそれ|可能性/.test(label)) return { kind: 'risk', label: 'リスク' };
      // v.290: 実在の問題は、根拠の記録にその問題の症状が実際にある（否定されていない）ことを確かめる。
      // 「多尿」を便秘の根拠にしたり、「痛みの訴えはなし(NRS 0)」から疼痛を立てたりしない。症状として読み取りやすい概念に限る。
      if (typeof ctxProblemConcepts === 'function' && typeof ctxFact === 'function') {
        const SYM = ['pain', 'bowel', 'sleep', 'nausea', 'swallow', 'skin', 'fluid', 'delirium', 'resp', 'urine'];
        const ks = [...ctxProblemConcepts(plan.problem)].filter(k => SYM.includes(k));
        if (ks.length && !ev.some(i => { const f = ctxFact(i); return ks.some(k => f.abnormal.has(k)); })) return { kind: 'candidate', label: '根拠の記録に症状がない候補' };
      }
      const withDay = ev.map(i => ({ i, d: typeof suffDayOf === 'function' ? suffDayOf(i) : null })).filter(x => x.d !== null);
      if (withDay.length >= 2) {
        const last = Math.max(...withDay.map(x => x.d)), latest = withDay.filter(x => x.d === last);
        if (latest.length && latest.every(x => typeof SUF_IMPROVED !== 'undefined' && SUF_IMPROVED.test(cvNorm(x.i.text)))) return { kind: 'improving', label: '改善中' };
      }
      return { kind: 'actual', label: '実際の問題' };
    }

    // ---- ⑤ 検査値の単位の確認（元の値は直さない） ----
    const CV_LAB_UNITS = [
      { re: /^eGFR$/i, ok: /mL\/min|ml\/min|mL\/分/i, name: 'eGFR' },
      { re: /^(?:Cre|Cr|クレアチニン)$/i, ok: /mg\/dL/i, name: 'クレアチニン' },
      { re: /^(?:BUN|尿素窒素)$/i, ok: /mg\/dL/i, name: 'BUN' },
      { re: /^(?:Alb|アルブミン|TP|総蛋白)$/i, ok: /g\/dL/i, name: 'Alb/TP' },
      { re: /^(?:Hb|ヘモグロビン)$/i, ok: /g\/dL/i, name: 'Hb' },
      { re: /^(?:WBC|白血球)$/i, ok: /\/μL|\/uL|\/µL|×10|10\^|\/mm3|\/mm³|10\*3|千/i, name: 'WBC' },
      { re: /^CRP$/i, ok: /mg\/dL|mg\/L/i, name: 'CRP' }
    ];
    function cvCheckLabUnits(cp) {
      const issues = [];
      (cp.items || []).filter(i => i && !i.deleted && i.text).forEach(i => {
        cvNorm(i.text).split(/\n/).forEach(line => {
          const m = line.trim().match(/^([A-Za-zぁ-んァ-ヶ一-龥]{1,8})\s*[:：]?\s*(-?\d+(?:\.\d+)?)\s*([^\s（(,，、。]{0,14})/);
          if (!m) return;
          const rule = CV_LAB_UNITS.find(r => r.re.test(m[1])); const unit = m[3] || '';
          if (rule && unit && /[A-Za-z%μµ\/]/.test(unit) && !rule.ok.test(unit)) issues.push({ id: i.id, analyte: rule.name, value: m[2], unit, text: line.trim().slice(0, 60), msg: `${rule.name}の単位「${unit}」が通常の単位と合わない（元の記録は直していません。原本で確認してください）` });
        });
      });
      return issues;
    }


    // ---- ⑥ 時期の取り出しと、時系列の食い違いの検出（日付・入院日・術後日・時刻を別々に持つ） ----
    function cvTimeOf(item) {
      const ts = cvNorm(item && item.timestamp).trim();
      const out = { calendar: null, hospDay: null, postopDay: null, phase: null, time: null, source: 'none', confident: false };
      const read = (src, where) => {
        const t = cvNorm(src);
        let m;
        if (!t) return false;
        let hit = false;
        if ((m = t.match(/(\d{1,4}年)?(\d{1,2})月(\d{1,2})日/))) { out.calendar = `${m[1] || ''}${m[2]}月${m[3]}日`; hit = true; }
        if ((m = t.match(/(?:術後|手術後)\s*(\d{1,3})\s*日目?/))) { out.postopDay = Number(m[1]); out.phase = 'postop'; hit = true; }
        else if (/手術当日|術中/.test(t)) { out.postopDay = 0; out.phase = 'op_day'; hit = true; }
        else if (/手術前日|術前/.test(t)) { out.phase = 'preop'; hit = true; }
        if ((m = t.match(/入院\s*(\d{1,3})\s*日目?/))) { out.hospDay = Number(m[1]); out.phase = out.phase || 'inpatient'; hit = true; }
        else if (/入院時|入院当日/.test(t)) { out.hospDay = 1; out.phase = out.phase || 'admission'; hit = true; }
        if (/入院前/.test(t) && !out.phase) { out.phase = 'preadmission'; hit = true; }
        if ((m = t.match(/(\d{1,2})[:：](\d{2})/))) { out.time = `${m[1]}:${m[2]}`; hit = true; }
        if (hit) { out.source = where; out.confident = true; }
        return hit;
      };
      if (ts && ts !== '日時不明' && read(ts, 'timestamp')) return out;
      if (read(item && item.fieldLabel, 'fieldLabel')) return out;
      return out; // 本文の位置や本文中の日数から時期を推測しない（時期未確認）
    }
    function cvDaysBetween(c1, c2) {
      const p = c => { const m = String(c || '').match(/(?:(\d{4})年)?(\d{1,2})月(\d{1,2})日/); return m ? new Date(Number(m[1] || 2000), Number(m[2]) - 1, Number(m[3])) : null; };
      const a = p(c1), b = p(c2); return a && b ? Math.round((a - b) / 86400000) : null;
    }
    function cvTimelineIssues(cp) {
      const issues = [];
      const items = (cp && cp.items || []).filter(i => i && !i.deleted && i.type !== 'unnecessary' && i.text);
      let surgery = null;
      items.forEach(i => { const m = cvNorm(i.text).match(/(\d{1,2}月\d{1,2}日)[^。\n]{0,12}(?:手術|置換術|切除術|形成術|固定術)(?:を)?(?:施行|実施|予定|で)?/); if (m && !surgery && !/予定/.test(m[0])) surgery = m[1]; });
      items.forEach(i => {
        const tm = cvTimeOf(i); const head = cvNorm(i.text).trim();
        const lead = head.match(/^[\[【(（]?\s*(?:術後|手術後)\s*(\d{1,3})\s*日目/);
        if (lead && ['preop', 'preadmission', 'admission'].includes(tm.phase)) issues.push({ id: i.id, kind: 'phase', msg: `本文は術後${lead[1]}日目なのに、時期が「${i.timestamp}」になっている` });
        if (lead && tm.postopDay !== null && tm.phase === 'postop' && tm.postopDay !== Number(lead[1])) issues.push({ id: i.id, kind: 'day', msg: `本文は術後${lead[1]}日目なのに、時期が「${i.timestamp}」になっている` });
        if (surgery && tm.calendar && tm.postopDay === null) {
          const d = cvDaysBetween(tm.calendar, surgery);
          if (d !== null && d < 0 && /^(?:術後|手術後)/.test(head)) issues.push({ id: i.id, kind: 'date', msg: `${tm.calendar}は手術日（${surgery}）より前だが、術後の記録になっている` });
        }
        if (surgery && tm.calendar && tm.postopDay !== null) { const d = cvDaysBetween(tm.calendar, surgery); if (d !== null && d !== tm.postopDay) issues.push({ id: i.id, kind: 'date', msg: `日付${tm.calendar}は手術日（${surgery}）の${d}日後だが、術後${tm.postopDay}日目と書かれている` }); }
      });
      return issues;
    }
    // 検査値：書かれた項目名・数値・基準値の対応を、元の文字列と突き合わせる（ずれたら解析結果を使わない）
    function cvCheckLabParse(cp) {
      const issues = [];
      if (typeof parseLabTrendEntries !== 'function') return issues;
      (cp.items || []).filter(i => i && !i.deleted && i.text).forEach(i => {
        const t = cvNorm(i.text);
        let ents = null; try { ents = parseLabTrendEntries(t); } catch (e) { ents = null; }
        (ents || []).forEach(e => {
          const v = String(e.value).replace(/,/g, '');
          if (!t.replace(/,/g, '').includes(v)) issues.push({ id: i.id, key: e.key, msg: `${e.key}の解析値「${e.value}」が原文にない（原文を確認。自動評価は行わない）` });
          if (e.ref) { const nums = (String(e.ref).match(/\d[\d.,]*/g) || []); if (nums.some(n => !t.replace(/,/g, '').includes(n.replace(/,/g, '')))) issues.push({ id: i.id, key: e.key, msg: `${e.key}の基準値「${e.ref}」が同じ行の原文にない` }); }
        });
      });
      return issues;
    }
    // v.265: implausible or unclear lab values. The recorded text is kept as written; the check only names why a value looks wrong,
    // offers correction candidates, and marks them unconfirmed. It never rewrites a card or fills in a "probably intended" value.
    const CV_LAB_PLAUS = [
      { re: /^(?:TP|総蛋白|総タンパク)/i, name: 'TP', unit: 'g/dL', min: 3, max: 10, cands: v => (v >= 30 && v <= 100 ? [{ text: `${v} g/L（g/L 表記）`, why: 'g/L なら通常範囲（60〜80 g/L）に入る' }, { text: `${(v / 10).toFixed(1)} g/dL`, why: '桁の位置の違い（60→6.0）で g/dL の通常範囲に入る' }] : []) },
      { re: /^(?:Alb|アルブミン)/i, name: 'Alb', unit: 'g/dL', min: 1, max: 6, cands: v => (v >= 10 && v <= 60 ? [{ text: `${v} g/L（g/L 表記）`, why: 'g/L なら通常範囲に入る' }] : []) },
      { re: /^(?:RBC|赤血球)/i, name: 'RBC', unit: '×10^4/μL', min: 150, max: 800, cands: (v, u) => (/^\/?[μµu]L$/i.test(u) && v >= 1000 && v <= 9999 ? [{ text: `${v} ×10^3/μL（＝${(v / 10).toFixed(1)}×10^4/μL）`, why: '/μL のまま 4 桁だと通常範囲（約 400〜550×10^4/μL）より 3 桁少ない。×10^3 の抜けの可能性' }] : []) },
      { re: /^(?:AST|GOT)/i, name: 'AST', unit: 'U/L', min: 3, max: 2000, cands: v => (v < 3 ? [{ text: `${v}□ U/L（末尾の桁の欠落）`, why: '1 桁の値は通常あり得ない。原文の桁が切れている可能性' }] : []) },
      { re: /^(?:ALT|GPT)/i, name: 'ALT', unit: 'U/L', min: 3, max: 2000, cands: v => (v < 3 ? [{ text: `${v}□ U/L（末尾の桁の欠落）`, why: '1 桁の値は通常あり得ない。原文の桁が切れている可能性' }] : []) }
    ];
    function cvCheckLabPlausibility(cp) {
      const issues = [];
      if (typeof parseLabTrendEntries !== 'function') return issues;
      const seen = [];
      (cp.items || []).filter(i => i && !i.deleted && i.text && i.type !== 'unnecessary').forEach(i => {
        let ents = null; try { ents = parseLabTrendEntries(cvNorm(i.text)); } catch (e) { ents = null; }
        (ents || []).forEach(e => {
          const rule = CV_LAB_PLAUS.find(r => r.re.test(String(e.key || e.name || '')));
          if (!rule) return;
          const v = Number(String(e.value).replace(/,/g, ''));
          if (!Number.isFinite(v)) return;
          const unit = String(e.unit || '');
          const raw = `${e.key} ${e.value}${unit}`.trim();
          seen.push({ rule, v, unit, item: i, e });
          const unitDigits = /\d/.test(unit.replace(/[×x]\s*10\^?\d+/gi, ''));
          const lowOrHigh = v < rule.min || v > rule.max;
          const tail = '（原文はそのまま保持。補正候補は未確定で、自動では書き換えません）';
          if (unitDigits) {
            issues.push({ id: i.id, msg: `${rule.name}「${raw}」：単位に数字が混じっていて読み取れない。「${rule.unit}」の読み取り誤りの可能性がある。補正候補：${rule.cands(v, unit).map(c => `${c.text}（${c.why}）`).join('／') || `${v} ${rule.unit}`}${tail}` });
          } else if (lowOrHigh) {
            const c = rule.cands(v, unit);
            issues.push({ id: i.id, msg: `${rule.name}「${raw}」：通常あり得る範囲（${rule.min}〜${rule.max} ${rule.unit}）から大きく外れている。${c.length ? `補正候補：${c.map(x => `${x.text}（${x.why}）`).join('／')}` : '読み取り・記録の誤りかを原文で確認する'}${tail}` });
          }
        });
      });
      // Same-time AST/ALT that contradict each other, and abrupt same-analyte jumps across times.
      const byTs = new Map();
      seen.forEach(x => { const k = String(x.item.timestamp || ''); if (!byTs.has(k)) byTs.set(k, {}); byTs.get(k)[x.rule.name] = x; });
      byTs.forEach((g, ts) => {
        if (g.AST && g.ALT && g.ALT.v >= 100 && g.AST.v < 10) issues.push({ id: g.ALT.item.id, msg: `${ts || '同じ時期'}のAST ${g.AST.v}・ALT ${g.ALT.v}：ALTだけが高くASTが極端に低い組み合わせは通常考えにくい。どちらかの桁の読み取り誤りの可能性がある（原文はそのまま保持。補正は未確定）` });
        if (g.AST && g.ALT && g.AST.v >= 100 && g.AST.v / Math.max(g.ALT.v, 1) >= 8) issues.push({ id: g.AST.item.id, msg: `${ts || '同じ時期'}のAST ${g.AST.v}・ALT ${g.ALT.v}：ASTがALTの約${Math.round(g.AST.v / g.ALT.v)}倍。原文の単位表記（例：「150/L」）が崩れていないか、桁の読み取り誤りがないかを確認する（原文はそのまま保持。補正は未確定）` });
      });
      ['AST', 'ALT', 'Alb', 'TP'].forEach(n => {
        const xs = seen.filter(x => x.rule.name === n && x.v >= x.rule.min && x.v <= x.rule.max);
        for (let a = 0; a < xs.length; a++) for (let b = a + 1; b < xs.length; b++) {
          const lo = Math.min(xs[a].v, xs[b].v), hi = Math.max(xs[a].v, xs[b].v);
          if (lo > 0 && hi / lo >= 10 && String(xs[a].item.timestamp) !== String(xs[b].item.timestamp) && /U\/L/.test(xs[a].unit + xs[b].unit)) issues.push({ id: xs[b].item.id, msg: `${n}が${xs[a].item.timestamp || '前の時期'}の ${xs[a].v} から${xs[b].item.timestamp || '後の時期'}の ${xs[b].v} へ約${Math.round(hi / lo)}倍に動いている。実際の変化か、読み取り誤りかを原文で確認する（原文はそのまま保持）` });
        }
      });
      return issues;
    }
    // v.265: the verdict a need is judged at (latest phase first), the same way the focus assessment reads it.
    function cvNeedVerdict(cp, needId) {
      const res = (typeof ruleSufficiencyFor === 'function' ? ruleSufficiencyFor(cp)[needId] : null) || {};
      const surgical = typeof isSurgicalPatient === 'function' && isSurgicalPatient(cp);
      const ok = x => x && x.verdict && x.verdict !== 'unknown';
      const a = surgical && ok(res.postop) ? res.postop : ok(res.post) ? res.post : (res.all || {});
      return a.verdict === 'met' ? 'met' : a.verdict === 'unmet' ? 'unmet' : a.verdict === 'conflict' ? 'hold' : 'unknown';
    }
    // v.265: the focus assessment (need verdict), the care-plan problems and the relation-map problems must tell the same story.
    function cvConsistencyIssues(cp) {
      const out = [];
      const plans = typeof carePlanList === 'function' ? carePlanList(cp) : [];
      const needName = n => (typeof focusNeedName === 'function' ? focusNeedName(n) : `欲求${n}`);
      const mapProblems = (() => { try { const m = typeof rmMap === 'function' ? rmMap(cp) : null; return m ? m.nodes.filter(n => n.type === 'nursing_problem') : []; } catch (e) { return []; } })();
      const key = t => String(t || '').replace(/（候補）$/, '').replace(/\s+/g, '');
      const planKeys = new Set(plans.map(p => key(p.problem)));
      for (let n = 1; n <= 14; n++) {
        const v = cvNeedVerdict(cp, n);
        const mine = plans.filter(p => (p.relatedNeeds || []).includes(n));
        if (v === 'unmet' && !mine.length) out.push({ id: `need${n}`, msg: `「${needName(n)}」は満たされていないと判断しているが、対応する看護問題がない（記録から問題を立てるか、判断の根拠を見直す）。` });
        if (v === 'met') mine.forEach(p => { const k = typeof cvProblemStatus === 'function' ? cvProblemStatus(cp, p).kind : 'actual'; const home = typeof focusHomeNeed === 'function' ? focusHomeNeed(p, cp) : null; if (k === 'actual' && (home === null || home === n)) out.push({ id: `plan${p.id}`, msg: `「${needName(n)}」は満たされていると判断しているが、実在の問題「${String(p.problem).slice(0, 24)}」が挙がっている。` }); });
      }
      mapProblems.forEach(m => { const k = key(m.label); if (k && plans.length && !planKeys.has(k) && !plans.some(p => key(p.problem).includes(k) || k.includes(key(p.problem)))) out.push({ id: `map${m.id}`, msg: `関連図の問題「${String(m.label).slice(0, 24)}」が看護計画にない。` }); });
      return out;
    }
    // ---- v.303 出力前の内容検証：できあがったアセスメント・看護計画の文を、患者の記録と突き合わせる ----
    // 文の不自然さ（natCheck）ではなく、内容の誤り（引用のずれ・リスクの発症扱い・予定の実施扱い・記録のない「なし」・判定との食い違い・他の患者層の知識）を数える。
    const CV_LABEL_RE = /[（(]((?:[SO]-\d+)(?:[・,、](?:[SO]-\d+))*)[）)]/g;
    const CV_HEDGE = /おそれ|恐れ|リスク|可能性|予防|防ぐ|防止|起こさ|しやすい|やすい|疑い|かもしれ|ないか|ていないか|注意/;
    function cvGrams(t) { const s = cvNorm(t).replace(/[^\p{L}\p{N}]/gu, ''); const g = new Set(); for (let k = 0; k < s.length - 1; k++) g.add(s.slice(k, k + 2)); return g; }
    function cvSentencesOf(text) { return String(text || '').split(/\n|(?<=。)/).map(s => s.trim()).filter(Boolean); }
    // ラベルの直前にある、引用した記録を指す語句（読点・句点、閉じていない括弧の後から）
    function cvCitedFragment(sent, idx) {
      let s = sent.slice(0, idx);
      const prevLab = [...s.matchAll(new RegExp(CV_LABEL_RE.source, 'g'))].pop();
      if (prevLab) s = s.slice(prevLab.index + prevLab[0].length);
      s = s.slice(Math.max(s.lastIndexOf('、'), s.lastIndexOf('。'), s.lastIndexOf('→')) + 1);
      const st = []; [...s].forEach((ch, k) => { if (ch === '（' || ch === '(') st.push(k); else if ((ch === '）' || ch === ')') && st.length) st.pop(); });
      if (st.length) s = s.slice(st[st.length - 1] + 1);
      return s.replace(/^(?:その背景には|この要因として|この患者では|また|さらに|加えて|ただし|一方|今後は)、?/, '').replace(/^[「『]|[」』]$/g, '').trim();
    }
    let cvCrLabels = null;
    function cvCrLabelRe(frag) {
      if (!cvCrLabels) { cvCrLabels = new Map(); (typeof CR_TOPICS !== 'undefined' ? CR_TOPICS : []).forEach(t => ['triggers', 'findings', 'causes', 'counter', 'info'].forEach(k => (t[k] || []).forEach(x => { if (x && x.label && x.re && !x.absence) cvCrLabels.set(x.label, [...(cvCrLabels.get(x.label) || []), x.re]); }))); }
      const list = cvCrLabels.get(String(frag || '').trim());
      // 同じ項目名が複数の話題にあるときは、どれか一つの見分け方に当てはまればよい
      return list ? { test: t => list.some(r => new RegExp(r.source, r.flags.replace('g', '')).test(t)) } : null;
    }
    function cvPatientProfile(cp) {
      const src = cvNorm([cp.sourceText || '', ...(cp.items || []).filter(i => i && !i.deleted).map(i => i.text)].join('\n'));
      // v.306: 患者の読み取り（年齢・性別・産科・小児・手術）は js/24 の kwProfileFromText に一本化
      const p = kwProfileFromText(src);
      if (typeof isSurgicalPatient === 'function' && isSurgicalPatient(cp)) p.surgical = true;
      return p;
    }
    const CV_MIX_RULES = [
      { re: /授乳|悪露|子宮復古|産褥|乳汁|後陣痛/, bad: p => !p.obstetric, why: '産科の記録がない患者に産褥期の説明' },
      { re: /前立腺|陰嚢/, bad: p => p.female && !p.male, why: '女性の患者に男性の臓器の説明' },
      { re: /子宮|卵巣|月経/, bad: p => p.male && !p.female, why: '男性の患者に女性の臓器の説明' },
      { re: /成長発達|患児|保護者|学童期|乳幼児/, bad: p => !p.child && p.age !== null && p.age >= 20, why: '成人の患者に小児の説明' },
      { re: /加齢による|高齢であ|高齢のため|高齢者では/, bad: p => p.age !== null && p.age < 50, why: '若い患者に加齢の説明' },
      { re: /手術侵襲|術創|術後合併症|手術による組織|術後の影響|術前後の/, bad: p => !p.surgical, why: '手術をしていない患者に手術の説明' },
      // v.307: 記録にない器具（ドレーン・硬膜外・PCA）の名前をアセスメントに出さない
      { re: /ドレーン|硬膜外|PCA/, bad: p => !kwHasDrain(p.src) && !/硬膜外|PCA/.test(p.src), why: '記録にない器具の名前', needOnly: true, skip: /記録がないため、確認して/ }
    ];
    function cvTextAudit(cp, opts = {}) {
      const out = [];
      const prof = cvPatientProfile(cp);
      const plans = typeof carePlanList === 'function' ? carePlanList(cp) : [];
      const riskOutcomes = [...new Set(plans.map(p => String(p.problem || '').replace(/（候補）$/, '').match(/^(.{2,14}?)(?:の)?リスク(?:状態)?$/)).filter(Boolean).map(m => m[1].replace(/^(?:急性|慢性)/, '')))].filter(x => !plans.some(p => String(p.problem || '').replace(/（候補）$/, '') === x));
      const allConcepts = new Set();
      if (typeof ctxFact === 'function') (cp.items || []).filter(i => i && !i.deleted && i.type !== 'unnecessary').forEach(i => ctxFact(i).concepts.forEach(k => allConcepts.add(k)));
      const add = (check, need, sent, detail) => out.push({ check, need, text: sent.slice(0, 90), detail });
      const texts = [];
      for (let n = 1; n <= 14; n++) {
        let d = null; try { d = buildFocusDraft(cp, n); } catch (e) { d = null; }
        if (!d) continue;
        texts.push({ need: n, analysis: d.focusAnalysis || '', integration: [].concat(d.focusIntegration || []).join(''), problem: d.focusProblem || '', labels: focusItemsByColumn(cp, n).labels });
      }
      if (opts.carePlans !== false) { let t = ''; try { t = buildCarePlansText(cp, { withRecords: false }); } catch (e) { t = ''; } texts.push({ need: 0, analysis: '', integration: '', problem: t, labels: {} }); }
      const itemById = new Map((cp.items || []).map(i => [i.id, i]));
      texts.forEach(T => {
        const byLabel = new Map(Object.entries(T.labels || {}).map(([id, l]) => [l, itemById.get(id)]));
        // ⑤ 判定と本文の向き
        if (T.need) {
          const v = cvNeedVerdict(cp, T.need); const body = `${T.analysis}\n${T.integration}`;
          if (v === 'met' && /満たされていない|充足していない|未充足/.test(body)) add('判定と本文の食い違い', T.need, (body.match(/[^。\n]*(?:満たされていない|充足していない|未充足)[^。\n]*/) || [''])[0], '判定は「満たされている」');
          if (v === 'unmet' && /(?<!概ね)満たされている(?![かと])|充足している/.test(body)) add('判定と本文の食い違い', T.need, (body.match(/[^。\n]*(?:満たされている|充足している)[^。\n]*/) || [''])[0], '判定は「満たされていない」');
        }
        cvSentencesOf(`${T.analysis}\n${T.integration}\n${T.problem}`).forEach(sent => {
          const s = cvNorm(sent);
          // ① 引用した番号の記録に、その語句の内容が書いてあるか（時期のずれも見る）
          let m; const re = new RegExp(CV_LABEL_RE.source, 'g');
          while (T.need && (m = re.exec(sent))) {
            const items = m[1].split(/[・,、]/).map(l => byLabel.get(l)).filter(Boolean);
            if (!items.length) continue;
            const frag = cvCitedFragment(sent, m.index);
            const fragN = cvNorm(frag).replace(/[^\p{L}\p{N}]/gu, '');
            const itemsText = cvNorm(items.map(i => i.text).join(' '));
            // 臨床判断の項目名（「床上排泄や人に頼ることへの抵抗」）を引いたときは、その項目の見分け方（正規表現）が引用した記録に当てはまるか
            const crRe = cvCrLabelRe(frag);
            if (crRe) { if (!crRe.test(itemsText)) add('引用と記録の不一致', T.need, sent, `「${frag.slice(0, 24)}」の内容が ${m[1]} の記録（${String(items[0].text).slice(0, 24)}）にない`); }
            // 経過のまとめ（「〜は術後1日目の床上から術後2日目の車椅子へ広がった」）は記録の引用ではないので、字の重なりでは比べない
            else if (fragN.length >= 5 && /\d/.test(fragN) && !/[「」]/.test(frag) && !/日目の.{1,20}から.{1,24}日目の|(?:許可|制限・中止)されて/.test(frag)) {
              // 文の側で足した時期（「入院8日目は」）と語尾（「であった」）は比べない
              const body = cvNorm(frag).replace(/^(?:[^\s、。]{0,8}は)?\s*(?:入院|術後|産褥|手術)?\s*(?:\d{1,3}\s*日目|当日|時|前日)(?:は|に)?/, '').replace(/(?:であった|である|はなかった|はない|がなかった|があった|を実施した|を実施している|している|した)$/, '');
              const g = cvGrams(body); const ig = cvGrams(itemsText);
              const hit = [...g].filter(x => ig.has(x)).length / Math.max(1, g.size);
              // v.312: 数値を言い換えた文（「安静時のSpO2は93%だが、動いたときは88%まで下がる」）は、その数値が引いた記録にあれば一致とみる
              const nums = cvNorm(frag).match(/\d+(?:\.\d+)?/g) || [];
              const numOk = nums.length && nums.every(x => new RegExp(`(?<![\\d.])${x.replace('.', '\\.')}(?![\\d.])`).test(itemsText));
              if (g.size >= 3 && hit < 0.5 && !numOk) add('引用と記録の不一致', T.need, sent, `「${frag.slice(0, 24)}」が ${m[1]} の記録（${String(items[0].text).slice(0, 24)}）に見当たらない`);
            }
            // 記録を引くときに語の途中で切れていないか（「中心静脈カテーテル」→「中心静であった」）
            const core = cvNorm(frag).replace(/(?:であった|である|であり|がある|があった|した|していた)$/, '');
            const cm = core !== cvNorm(frag) && core.match(/[一-龥ァ-ヶー]{2,}$/);
            if (cm && core.length >= 3 && !itemsText.includes(core + '。') && new RegExp(`${core.slice(-6).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[一-龥ァ-ヶー]`).test(itemsText) && !new RegExp(`${core.slice(-6).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![一-龥ァ-ヶー])`).test(itemsText)) add('引用の途中切れ', T.need, sent, `「${core.slice(-10)}」は ${m[1]} の記録の語の途中で切れている`);
            // 文の時期（術後○日目）が、引いた記録のその内容の時期と合うか：時期の語を記録の別の文から借りていないか
            const dm = cvNorm(frag).match(/術後\s*(\d{1,3})\s*日目/);
            if (dm && !/入院前|→/.test(sent)) {
              const rest = cvNorm(frag).replace(dm[0], '').replace(/^[はに、]/, '');
              const restG = cvGrams(rest);
              const bad = items.filter(i => {
                const t = cvTimeOf(i); const pre = Object.values(i.assessmentCols || {}).includes('preadmission') || ['preadmission', 'preop', 'admission'].includes(t.phase);
                if (pre || (t.postopDay !== null && t.postopDay !== Number(dm[1]))) return true;
                // 記録の中で、内容に一番近い文が「術後○日目」を含まず、別の文が含む
                const ss = cvSentencesOf(cvNorm(i.text));
                if (ss.length < 2 || restG.size < 3) return false;
                const score = x => { const g = cvGrams(x); return [...restG].filter(y => g.has(y)).length / restG.size; };
                const best = ss.reduce((a, b) => (score(b) > score(a) ? b : a));
                return score(best) >= 0.5 && !best.includes(dm[0]) && ss.some(x => x.includes(dm[0]));
              });
              // v.304: 事実に分けたときの時期（入院前の出来事・本文の別の日付）でも確かめる
              if (typeof afFactFor === 'function') items.forEach(i => { if (bad.includes(i)) return; const f = afFactFor(i, rest); if (f && (f.time.phase === 'before' || (f.time.source === 'own' && f.time.day !== undefined && f.time.day !== Number(dm[1])))) bad.push(i); });
              if (bad.length === items.length) add('引用と記録の時期のずれ', T.need, sent, `文は術後${dm[1]}日目だが、${m[1]} のその内容は別の時期のこと`);
            }
          }
          // ⑦ v.304 条件の取り違え：文が「安静時」などの条件と数値を言うとき、引いた記録のその数値の条件と合うか
          if (T.need && typeof afFactsOfItem === 'function') {
            const re7 = new RegExp(CV_LABEL_RE.source, 'g'); let m7;
            while ((m7 = re7.exec(sent))) {
              const items = m7[1].split(/[・,、]/).map(l => byLabel.get(l)).filter(Boolean);
              const frag = cvNorm(cvCitedFragment(sent, m7.index));
              const cond = (frag.match(/安静時|動作時|体動時|歩行時|移乗時|離床時|体位変換時|労作時|座位時|夜間/) || [])[0];
              const num = (frag.match(/(?:NRS|ペインスケール|VAS|SpO2)[^\d]{0,8}(\d{1,3})/) || [])[1];
              if (!cond || !num || !items.length) continue;
              const facts = items.flatMap(i => afFactsOfItem(i)).filter(f => f.measures.some(ms => ms.value === Number(num) || ms.to === Number(num)));
              if (facts.length && facts.every(f => f.conds.length && !f.conds.includes(cond))) add('条件の取り違え', T.need, sent, `文は${cond}の値として ${num} を引くが、${m7[1]} では${facts[0].conds.join('・')}の値`);
            }
          }
          // ② リスクの問題を、起きていることとして書いていないか
          riskOutcomes.forEach(x => {
            const r = new RegExp(`${x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:が|を)?(?:ある|起きている|起こしている|生じている|みられる|見られる|発症して|になっている|している)`);
            if (r.test(s) && !CV_HEDGE.test(s)) add('リスクの発症扱い', T.need, sent, `「${x}」はリスクの問題だが、起きていることとして書いている`);
          });
          // ③ 予定・指示を実施済みとして書いていないか
          if (T.need) {
            const re3 = new RegExp(CV_LABEL_RE.source, 'g'); let m3;
            while ((m3 = re3.exec(sent))) {
              const items = m3[1].split(/[・,、]/).map(l => byLabel.get(l)).filter(Boolean);
              const planned = i => { const f = typeof afFactFor === 'function' ? afFactFor(i, cvCitedFragment(sent, m3.index)) : null; return f ? f.state === 'planned' : /予定|予約|指示|方針|開始する|明日|翌日から/.test(cvNorm(i.text)); };
              if (items.length && items.every(planned) && !/予定|予約|指示|方針|今後|これから/.test(s) && /(?:実施|施行|開始|投与|行|受け)(?:した|された|ている|た)/.test(s.slice(m3.index))) add('予定の実施扱い', T.need, sent, `${m3[1]} は予定・指示の記録だが、実施したこととして書いている`);
            }
          }
          // ④ 記録がないことを「なし」と書いていないか（ラベルのない否定の文で、その概念が記録のどこにも出てこない）
          if (T.need && !new RegExp(CV_LABEL_RE.source).test(sent) && !/記録|わから|確認|判断|情報|おそれ|可能性|リスク|危険|予防|一般に|とは|必要/.test(s) && typeof ctxFact === 'function') {
            const f = ctxFact(sent);
            [...f.negated].filter(k => !f.abnormal.has(k) && !allConcepts.has(k)).forEach(k => add('記録のない「なし」', T.need, sent, `「${typeof ctxLabel === 'function' ? ctxLabel(k) : k}」の記録がないのに、ないと書いている`));
          }
          // ⑥ その患者に当てはまらない知識の混入
          CV_MIX_RULES.forEach(r => { if ((!r.needOnly || T.need) && !(r.skip && r.skip.test(s)) && r.re.test(s) && r.bad(prof)) add('他の患者層の知識', T.need, sent, r.why); });
          const dz = s.match(/([^\s、。「」（）()]{2,24}?(?:術|がん|癌|骨折|梗塞|腫瘍))(?:・([^\s、。（）()]{2,20}))?では/);
          // 「大腿骨頸部骨折・人工骨頭置換術では」は、どちらかが記録にあれば、その患者の知識
          const inSrc = x => { const t = String(x || '').replace(/頚/g, '頸'); const src = prof.src.replace(/頚/g, '頸'); return !!t && (src.includes(t) || (t.replace(/(?:置換|造設|切除|摘出|形成|固定)?術$/, '').length >= 4 && src.includes(t.replace(/(?:置換|造設|切除|摘出|形成|固定)?術$/, '')))); };
          if (dz && !inSrc(dz[1]) && !inSrc(dz[2]) && !/一般|多く|高齢者|小児|成人/.test(dz[1])) add('他の患者層の知識', T.need, sent, `記録にない「${dz[1]}」の説明`);
        });
      });
      // 同じ指摘の重複は一つに
      const seen = new Set();
      return out.filter(f => { const k = `${f.check}|${f.need}|${f.text}`; if (seen.has(k)) return false; seen.add(k); return true; });
    }
    // 書き出し前の監査に出す指摘（時系列・検査値の単位と解析・退けた根拠）
    function cvAuditFindings(cp) {
      const F = [];
      try { cvConsistencyIssues(cp).forEach(x => F.push({ level: '確認', area: '問題の整合', detail: x.msg, ref: x.id })); } catch (e) { /* 監査対象外 */ }
      try { cvTimelineIssues(cp).forEach(x => F.push({ level: '重要', area: '時期', detail: x.msg, ref: x.id })); } catch (e) { /* 監査対象外 */ }
      try { cvCheckLabUnits(cp).forEach(x => F.push({ level: '確認', area: '検査値の単位', detail: x.msg, ref: x.id })); } catch (e) { /* 監査対象外 */ }
      try { cvCheckLabParse(cp).forEach(x => F.push({ level: '重要', area: '検査値の解析', detail: x.msg, ref: x.id })); } catch (e) { /* 監査対象外 */ }
      try { cvCheckLabPlausibility(cp).forEach(x => F.push({ level: '確認', area: '検査値の妥当性', detail: x.msg, ref: x.id })); } catch (e) { /* 監査対象外 */ }
      try { (typeof carePlanList === 'function' ? carePlanList(cp) : []).forEach(p => (p.rejectedEvidence || []).forEach(r => F.push({ level: '軽微', area: '根拠の退け', detail: `「${String(p.problem).slice(0, 20)}」の根拠から外した：「${r.text}」（${r.reason}）`, ref: r.id }))); } catch (e) { /* 監査対象外 */ }
      return F;
    }

    // v.311: アセスメントの質の物差し（機械で数えられる手がかりによる目安。教員の採点の代わりではない）。
    // 文章を作る処理とは別に、できあがった本文だけを読んで点を付ける。正確性は内容検証（cvTextAudit）の件数を外から渡す。
    // 配点：正確性15・情報の選択10・関連づけ20・個別性15・推論の妥当性15・経過と予測10・方向性と結論10・自然さ5＝100
    function cvQualityScore(text, opts = {}) {
      const t = String(text || '').normalize('NFKC');
      const sents = t.split(/(?<=。)|\n/).map(x => x.trim()).filter(Boolean);
      const labs = x => [...new Set((x.match(/[SO]-\d+/g) || []))];
      const INTERP = /考え|判断|可能性|おそれ|推察|アセスメントできる|状態にある|必要がある|認められる/;
      const parts = {};
      parts.accuracy = Math.max(0, 15 - 5 * (Number(opts.auditIssues) || 0));
      // 情報の選択：記録をそのまま並べただけの文（引用があり解釈がない文）の割合が3割を超えた分だけ減らす
      const cited = sents.filter(x => labs(x).length);
      const listOnly = cited.filter(x => !INTERP.test(x) && !/から、|より、/.test(x)).length;
      const ratio = cited.length ? listOnly / cited.length : 0;
      parts.selection = Math.round(10 * (1 - Math.max(0, ratio - 0.3) / 0.7));
      // 関連づけ：複数の記録から一つの解釈を導く文、一般論（定義・病態）、この患者への当てはめ、原因のつながり
      // 2つの記録を並べた文の次に「これらを合わせると、〜」と1つの意味を言う形（v.312の関係の文）も、複数の記録からの解釈として数える
      const multi = sents.filter((x, k) => labs(x).length >= 2 && (INTERP.test(x) || /^これらを合わせると/.test(sents[k + 1] || ''))).length;
      parts.linking = Math.min(8, multi * 2) + (/一般に、[^。]*とは/.test(t) ? 4 : 0) + (/この患者では|を起こすおそれがあると考える|を起こす可能性がある/.test(t) ? 4 : 0) + (/この要因として|その背景には|これには|関連因子として|危険因子として/.test(t) ? 4 : 0);
      // 個別性：本人の言葉の解釈、生活の背景、強み
      const quoteInterp = sents.filter(x => /「[^」]+」/.test(x) && /から、|より、/.test(x) && INTERP.test(x)).length;
      parts.individuality = Math.min(6, quoteInterp * 3) + (/生活の背景|入院前は|家族|一人暮らし|独居|妻|夫|仕事|趣味/.test(t) ? 5 : 0) + (/強み|保たれている|できている|自立している/.test(t) ? 4 : 0);
      // 推論の妥当性：本人の言葉1つだけから言い切っている文、背景の作用を事実として言い切っている文を減点
      const over = sents.filter(x => /と判断できる|とアセスメントできる/.test(x) && labs(x).length <= 1 && /S-\d+/.test(x)).length
        + sents.filter(x => /の作用で[^。]*(?:ている|いる)(?:と判断できる|とアセスメントできる)/.test(x)).length;
      parts.validity = Math.max(0, 15 - 3 * over);
      parts.progress = (/経過|改善|悪化|変わり|延びて|上がった|下がった|広が/.test(t) ? 5 : 0) + (/おそれ|今後/.test(t) ? 5 : 0);
      parts.conclusion = (/よって、[^。]*(?:により|による)/.test(t) ? 5 : /よって、/.test(t) ? 2 : 0) + (/必要がある|援助|観察/.test(t) ? 5 : 0);
      const nat = typeof natCheck === 'function' ? natCheck(t).reduce((n, x) => n + (x.count || 1), 0) : 0;
      parts.naturalness = Math.max(0, 5 - nat);
      const total = Object.values(parts).reduce((a, b) => a + b, 0);
      return { total, parts, listRatio: Math.round(ratio * 100) / 100, overclaims: over };
    }

if (typeof module !== 'undefined' && module.exports) {
  Object.assign(module.exports, { cvQualityScore, cvTextAudit, cvCitedFragment, cvPatientProfile, cvAffirmed, cvTraceable, cvHeadingOnly, cvValidateSufficiency, cvProgress, cvDimensions, cvApplyDimensions, cvPostProcessSufficiency, cvFamilyOf, cvEvidenceRelevant, cvFilterEvidenceTexts, cvProblemStatus, cvCheckLabUnits, CV_DIMENSIONS, cvTimeOf, cvTimelineIssues, cvCheckLabParse, cvAuditFindings, cvConsistencyIssues, cvNeedVerdict, cvCheckLabPlausibility });
}
