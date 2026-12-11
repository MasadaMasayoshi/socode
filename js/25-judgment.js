    // ---- v.314 判断設計書（文章を作る前に、何を伝えるかを内部で決める）----
    // 欲求ごとに、充足の判定・看護問題・役割ごとに選んだ根拠（主根拠・補助根拠）・選ばなかった記録とその理由・
    // 推論（原因・反証・不足情報）・記録どうしの関係・核の一文を1つのデータにまとめる。
    // 本文は、この設計書に沿って、7つの段（患者像と経緯→いまの状態の統合→原因と病態→経過・個別性・反証→予測→看護の方向性→統合）の順に並べ、
    // 設計書で選ばなかった記録の羅列は本文に出さない。判定の言い回し・カードの分け方・S/O の規則は変えない。

    (window.APP_FILE_VERSIONS = window.APP_FILE_VERSIONS || {})['25'] = 'v.343'; // Version stamp (scripts/stamp-version.js)

    // 根拠の役割と点（初期値。教員の評価と比べて調整する）
    const JD_ROLES = [
      { role: 'state', pts: 30, name: '看護問題を直接示す' },
      { role: 'impact', pts: 25, name: '生活・動作への影響' },
      { role: 'subjective', pts: 15, name: '本人の訴え' },
      { role: 'cause', pts: 20, name: '原因の判断に役立つ' },
      { role: 'compare', pts: 10, name: '入院前・術前との比較' },
      { role: 'person', pts: 10, name: '価値観・生活背景' }
    ];
    const JD_IMPACT = /介助|できない|できず|困難|制限|休憩|中断|食べられ|眠れ|歩けない|動けない|(?<!\d)[0-5]割|半量|半分|息切れ|ふらつ/;
    const JD_PERSON = /したい|希望|大切|好き|趣味|仕事|一人暮らし|独居|我慢|遠慮|申し訳|迷惑|性格|几帳面|心配性/;
    const JD_INTERP = /考え|判断|可能性|おそれ|推察|アセスメント|必要|状態にある|認められる/;
    function jdGrams(t) { const s = String(t || '').normalize('NFKC').replace(/[（(][SO]-[\d・]+[）)]/g, '').replace(/[^\p{L}\p{N}]/gu, ''); const g = new Set(); for (let k = 0; k < s.length - 1; k++) g.add(s.slice(k, k + 2)); return g; }
    function jdOverlap(a, b) { const A = jdGrams(a), B = jdGrams(b); if (!A.size || !B.size) return 0; let n = 0; A.forEach(x => { if (B.has(x)) n++; }); return n / Math.min(A.size, B.size); }

    // 判断設計書を作る。o：{ labels, verdict, established, stat, reasons, rel, all }
    function jdBuild(cp, needId, o) {
      const labels = o.labels || {};
      const all = (o.all || []).filter(i => i && (i.type === 's' || i.type === 'o') && !(typeof focusNotRecord === 'function' && focusNotRecord(i)) && !(typeof focusIsHeadingCard === 'function' && focusIsHeadingCard(i)));
      const reasons = (o.reasons || []).filter(r => (o.established || []).some(p => r.topic.plan.test(String(p.problem))));
      const reOf = list => list.flatMap(r => (r.topic[list.key] || []).map(x => x.re));
      const stateRe = reasons.flatMap(r => [...(r.topic.triggers || []), ...(r.topic.findings || [])].map(x => x.re));
      const causeRe = reasons.flatMap(r => (r.topic.causes || []).map(x => x.re));
      void reOf;
      const evIds = new Set((o.established || []).flatMap(p => p.evidenceIds || []));
      const dayOf = i => (typeof suffDayOf === 'function' ? suffDayOf(i) : null);
      const days = all.map(dayOf).filter(d => d !== null && d !== undefined);
      const latest = days.length ? Math.max(...days) : null;
      const isPre = i => (i.assessmentCols && i.assessmentCols[needId] === 'preadmission') || /^入院前|^術前/.test(String(i.timestamp || '')) || /入院前|術前/.test(String(i.text));
      const nurseOnly = i => typeof afNurseFacts === 'function' && afNurseFacts(i).length && afNurseFacts(i).length === afFactsOfItem(i).length;
      // 1. 候補の記録に、役割と点を付ける（予定・目標・可能性の見立て・家族の言葉だけの記録・医療者の関わりだけの記録は使わない）
      const cands = all.filter(i => !nurseOnly(i) && !/予定|目標|の方針/.test(String(i.text)) || evIds.has(i.id)).map(i => {
        const t = String(i.text).normalize('NFKC');
        const roles = [];
        // The state role needs a sign of the problem itself (not just being listed as plan evidence, which can be a normal finding)
        if (stateRe.some(re => re.test(t) && !new RegExp(`(?:${re.source})[^。、]{0,8}(?:なし|ない|みられず|認めず)`).test(t))) roles.push('state');
        if (JD_IMPACT.test(t.replace(/「[^」]*」/g, ''))) roles.push('impact');
        if (i.type === 's' || /「[^」]{2,}」/.test(t)) roles.push('subjective');
        if (causeRe.some(re => re.test(t))) roles.push('cause');
        if (isPre(i)) roles.push('compare');
        if (JD_PERSON.test(t)) roles.push('person');
        let score = (evIds.has(i.id) ? 10 : 0) + roles.reduce((s, r) => s + (JD_ROLES.find(x => x.role === r) || { pts: 0 }).pts, 0);
        const d = dayOf(i);
        if (latest !== null && d !== null && d !== undefined && d >= latest - 1) score += 15;
        if (!roles.length) score -= 15;
        return { id: i.id, label: labels[i.id] || '', text: t, roles, score };
      });
      // 2. 点の順ではなく、役割ごとに1つずつ選ぶ。意味の重なる記録は選ばない（重なりは減点の代わりに不採用の理由として残す）
      const chosen = [], rejected = [];
      JD_ROLES.forEach(({ role }) => {
        const pool = cands.filter(c => c.roles.includes(role) && !chosen.some(x => x.id === c.id)).sort((a, b) => b.score - a.score);
        for (const c of pool) {
          const dup = chosen.find(x => jdOverlap(x.text, c.text) >= 0.6);
          if (dup) { if (!rejected.some(r => r.id === c.id)) rejected.push({ id: c.id, label: c.label, why: `意味が重なる（${dup.label}）` }); continue; }
          chosen.push({ ...c, role });
          break;
        }
      });
      cands.filter(c => !chosen.some(x => x.id === c.id) && !rejected.some(r => r.id === c.id)).forEach(c => rejected.push({ id: c.id, label: c.label, why: c.roles.length ? '同じ役割のより重要な記録を選んだ' : '看護問題との関係が弱い' }));
      const main = chosen.filter(c => ['state', 'impact', 'subjective'].includes(c.role));
      const support = chosen.filter(c => !['state', 'impact', 'subjective'].includes(c.role));
      const relations = (o.rel && o.rel.relations) || [];
      const mode = !(o.established || []).length ? (o.verdict === 'met' ? 'met' : 'unknown')
        : (o.established || []).every(p => (o.stat ? o.stat(p).kind : 'actual') === 'risk') ? 'risk' : 'problem';
      // Pathway: how the patient got from the pre-admission baseline to the current state
      // (baseline → onset/diagnosis → treatment or restriction → current state → the problem).
      // v.317: built from atomic facts (js/24), so each link is one clause with its own time and state, not a regex cut of a card.
      const allItems = (cp.items || []).filter(i => i && !i.deleted && i.text && (i.type === 's' || i.type === 'o'));
      const factsOf = list => list.flatMap(i => (typeof afFactsOfItem === 'function' ? afFactsOfItem(i) : [{ text: String(i.text), time: {}, state: 'finding', certainty: 'fact' }]).map(f => ({ ...f, item: i })));
      const plain = t => String(t || '').normalize('NFKC').replace(/「[^」]*」/g, '').replace(/^[^:：「」、。\d]{1,8}\s*[:：]\s*/, '').replace(/[、\s]+$/, '').trim();
      const balanced = t => (t.match(/[（(]/g) || []).length === (t.match(/[）)]/g) || []).length;
      const usable = f => f.certainty === 'fact' && !['planned', 'goal'].includes(f.state) && f.speaker !== 'family' && !/予定|目標|検討|許可|指導|説明|→|⇒/.test(f.text) && balanced(plain(f.text)) && plain(f.text).length >= 4;
      // What "how the patient managed before admission" means differs by need
      const BASE = { 1: /息切れ(?:なし|なく|はな)|呼吸苦(?:なし|はな)|在宅酸素|HOT|SpO2/, 2: /普通食|常食|全量|食欲|1日3食|自立/, 3: /排便|排尿|便秘/, 4: /自立|独歩|杖|歩行|ADL|一人で/, 5: /睡眠|寝つき|\d+時間|眠剤|就寝/, 6: /更衣|着替|自立/, 7: /平熱|体温/, 8: /入浴|シャワー|自立/, 9: /自立|独歩|杖|一人暮らし|独居|同居/, 10: /会話|相談|家族|聞こえ/, 12: /仕事|会社|主婦|退職|役割/, 13: /趣味|楽しみ|散歩|旅行/, 14: /理解|自己管理|内服|通院/ }[needId];
      const ONSET = /受傷|転倒し|転落し|と診断され|診断名|疾患名|搬送され|急性増悪|(?:ため|により)[^。]{0,12}入院/;
      const TREAT = /術(?:を)?(?:施行|実施)|手術を受け|(?:床上|ベッド上)安静|禁止|免荷|固定|牽引|絶食|禁食|NPPV|酸素[^。、]{0,8}開始|化学療法|抗がん剤|透析(?:導入|開始)|膀胱留置|尿道カテーテル|ドレーン|嚥下調整食|食事制限|塩分制限|水分制限|尿器|便器/;
      const needFacts = factsOf(all), caseFacts = factsOf(allItems);
      const baseF = BASE ? needFacts.find(f => usable(f) && (isPre(f.item) || (f.time && f.time.phase === 'before' && f.time.source === 'own')) && BASE.test(plain(f.text)) && !/術後|入院後|住居|寝具|階建|ため|ので|増加し|悪化し/.test(f.text) && !ONSET.test(f.text)) : null;
      const onsetF = [...needFacts, ...caseFacts].find(f => f.certainty === 'fact' && ONSET.test(f.text) && !/既往|歴|年前|予定|について|言動/.test(f.text) && balanced(plain(f.text)));
      const treatF = needFacts.find(f => usable(f) && !isPre(f.item) && f.state !== 'ended' && f.state !== 'stopped' && TREAT.test(plain(f.text)) && f !== onsetF && !/安静時|抜去|終了|中止/.test(f.text));
      const pathway = (o.established || []).length && baseF && (treatF || onsetF) ? {
        pre: { id: baseF.item.id, text: plain(baseF.text) },
        onset: onsetF ? { id: onsetF.item.id, text: plain(onsetF.text) } : null,
        treat: treatF ? { id: treatF.item.id, text: plain(treatF.text) } : null,
        now: null,
        state: String(((o.established || [])[0] || {}).note || '').replace(/[。\s]+$/, ''),
        problem: String(((o.established || [])[0] || {}).problem || '').replace(/（[^）]*）$/, '')
      } : null;
      return {
        pathway,
        need: needId, verdict: o.verdict, mode,
        problems: (o.established || []).map(p => ({ name: String(p.problem), kind: o.stat ? o.stat(p).kind : '', state: p.note || '', evidenceIds: p.evidenceIds || [] })),
        main, support, rejected,
        reasoning: reasons.map(r => ({ topic: r.topic.id, status: r.status, causes: r.supported.map(x => ({ label: x.label, ids: x.ids })), counter: r.counter.map(x => ({ label: x.label, ids: x.ids })), missing: (r.missingInfo || []).map(x => ({ label: x.label, why: x.why || '', lv: x.lv || '' })) })),
        relations: relations.map(r => ({ type: r.rule || r.type, lv: r.lv || '', ids: r.ids })),
        core: (o.rel && o.rel.core) || '',
        usedIds: new Set([...chosen.map(c => c.id), ...relations.flatMap(r => r.ids)])
      };
    }

    // 文の単位（kind つき）を、設計書に沿って7つの段の順に並べ直し、選ばなかった記録の羅列を外す
    // v.332: one line of thought per nursing problem. The state, cause and impact steps (2–4) are regrouped so that each problem
    // is told in one block (its state → its causes → its effect on life), in the order the problems are set; sentences about
    // none of the problems follow them. Background (1), forecast (5), care (6) and judgment (7) keep their places.
    function jdGroupByProblem(units, bp) {
      const probs = (bp && bp.problems || []).filter(p => p.name);
      if (probs.length < 2 || typeof edConcepts !== 'function') return units;
      const keysOf = p => { const s = new Set(edConcepts(p.name, true)); const k = typeof chConceptOf === 'function' ? chConceptOf(p.name) : null; if (k) s.add(k); if (s.has('mobility')) { s.add('immobility'); s.add('joint'); } return s; };
      const pk = probs.map(keysOf);
      const mid = units.filter(u => u.s >= 2 && u.s <= 4);
      if (mid.length < 3) return units;
      const owner = u => { const c = edConcepts(u.text, true); const i = pk.findIndex(ks => [...ks].some(k => c.has(k))); return i < 0 ? probs.length : i; };
      const grouped = mid.map((u, n) => ({ u, g: owner(u), n })).sort((a, b) => a.g - b.g || a.u.s - b.u.s || a.n - b.n).map(x => x.u);
      const head = units.filter(u => u.s < 2), tail = units.filter(u => u.s > 4);
      return [...head, ...grouped, ...tail];
    }
    function jdShape(units0, bp, labels) {
      let units = units0;
      if (!bp || bp.mode === 'met' || bp.mode === 'unknown') return units;
      const sel = new Set([...bp.usedIds].map(id => labels[id]).filter(Boolean));
      const labsOf = t => String(t).match(/[SO]-\d+/g) || [];
      const recordOnly = u => !JD_INTERP.test(u.text) && !/から、|より、/.test(u.text);
      const relStep = u => (/いずれも|入院前は|効果が表れている|ことから、(?:見通し|痛みや困りごと|決めたこと|生活の変更|退院後は手助け)/.test(u.text) ? 4 : 2);
      const step = u => {
        // Care sentences go to the nursing-direction step whatever kind they were given.
        if (/援助を行う。$|必要がある。$|必要である。$/.test(u.text) && !/から、|より、|これらを合わせると|一般に、/.test(u.text)) return 6;
        switch (u.kind) {
          case 'event': case 'pre': return 1;
          case 'now': return 2;
          case 'relation': return relStep(u);
          case 'reason': case 'cause': return 3;
          case 'change': case 'strength': case 'person': case 'nurse': return 4;
          case 'predict': return 5;
          case 'care': return 6;
          default: return 7;
        }
      };
      const kept = [];
      // The pathway sentence explains why the patient is in the current state; it closes the background step.
      const pw = bp.pathway;
      if (pw && (pw.state || pw.now)) {
        const L = id => (labels[id] ? `（${labels[id]}）` : '');
        const cut = (t, n) => {
          let x = String(t || '').replace(/[。\s]+$/, '');
          if (x.length > n) x = x.slice(0, n).replace(/[、・\s]?[^、・\s]*$/, '') || x.slice(0, n);
          // Never leave an unclosed bracket at the end of a cut clause
          const open = Math.max(x.lastIndexOf('('), x.lastIndexOf('（')), close = Math.max(x.lastIndexOf(')'), x.lastIndexOf('）'));
          if (open > close) x = x.slice(0, open).replace(/[、・\s]+$/, '');
          return x;
        };
        const end = x => (/(?:た|る|い|だ|ず)$/.test(x) ? '' : 'であった');
        const parts = [];
        // Each step becomes "X後、" (an event that happened), so the sentence reads as a sequence in time.
        // 「暮らしであった」is rewritten to「暮らした」by the naturalness pass, so say「暮らしをしていた」
        const past = x => (/暮らし$/.test(x) ? `${x}をしていた` : /(?:独居|同居)$/.test(x) ? `${x}であった` : (typeof focusPredicate === 'function' ? focusPredicate(x, false) : x)).replace(/[。\s]+$/, '');
        const after = x => `${/(?:施行|実施|開始|装着|導入)$/.test(x) ? `${x}した` : /(?:る|た|し|され|り|け|め)$/.test(x) ? past(x) : `${x}となった`}後`;
        const steps = [pw.onset && pw.onset.text ? `${after(cut(pw.onset.text, 34))}${L(pw.onset.id)}` : '', pw.treat && pw.treat.text && (!pw.onset || pw.treat.id !== pw.onset.id) ? `${after(cut(pw.treat.text, 30))}${L(pw.treat.id)}` : ''].filter(Boolean);
        // Only clean clauses: balanced brackets, no leftover field labels; the state comes from the problem itself
        const clean = x => !x || ((x.match(/[（(]/g) || []).length === (x.match(/[）)]/g) || []).length && !/[:：]/.test(x));
        const st = pw.state;
        if (steps.length && st && clean(pw.pre && pw.pre.text) && clean(pw.onset && pw.onset.text) && clean(pw.treat && pw.treat.text) && !/病室へ入る|来院|入室/.test(pw.pre ? pw.pre.text : '')) {
          const pre = pw.pre && pw.pre.text ? `入院前は${past(cut(pw.pre.text, 30).replace(/^入院前(?:は|に)?/, ''))}${L(pw.pre.id)}が、` : '';
          const tail = /おそれがある$|可能性がある$/.test(st) ? `${st}状態にある` : `現在は${st}状態にある`;
          if (pre) units = units.filter(u => !(u.kind === 'relation' && /^入院前は/.test(u.text)));
          kept.push({ text: `${pre}${steps.join('、')}、${tail}。${pre ? '入院前からのこの変化' : 'この経過'}が、${pw.problem || '今の問題'}につながっていると考える。`, kind: 'event', s: 1, k: 9999 });
        }
      }
      const count = {};
      units.forEach((u, k) => {
        const s = step(u);
        const ls = labsOf(u.text);
        // 解釈のない記録の文は、設計書で選んだ記録だけ（ラベルのない記録の文も外す）
        // 経過の文（変化の文・2つ以上の日をつないだ文）は、時系列の要約として残す
        const span = (String(u.text).match(/(?:入院|術後|産褥|手術)\s*\d+\s*日目|手術当日|術前/g) || []).length >= 2 || /経過とともに|改善している|悪化している|新たな課題/.test(u.text);
        // Pre-admission sentences are the baseline for judging change since admission, so they are always kept.
        if ([1, 2, 4].includes(s) && ['event', 'now'].includes(u.kind) && recordOnly(u) && !span && !/^(?:入院前|術前|受傷前|発症前)(?:は|の)/.test(u.text)) {
          if (u.kind === 'event' && (count.event = (count.event || 0) + 1) <= 2) { kept.push({ ...u, s, k }); return; }
          if (!ls.length || !ls.every(l => sel.has(l))) return;
        }
        // 記録ごとの解釈は、いまの状態の段で4つまで（設計書で選んだ記録を引くものを先に）
        if (u.kind === 'now' && !recordOnly(u)) { u.pri = ls.some(l => sel.has(l)) ? 0 : 1; }
        if (u.kind === 'nurse' && (count.nurse = (count.nurse || 0) + 1) > 1) return;
        if (u.kind === 'care' && (count.care = (count.care || 0) + 1) > 2) return;
        kept.push({ ...u, s, k });
      });
      // Quote interpretations carry individuality, so they are not counted against the cap.
      const interp = kept.filter(u => u.kind === 'now' && u.pri !== undefined && !/「[^」]+」|（[SO]-\d+）の言葉/.test(u.text)).sort((a, b) => a.pri - b.pri || a.k - b.k).slice(4);
      // A record-only sentence whose records are all already cited by an interpretation sentence repeats them; drop it.
      const interpLabs = new Set(kept.filter(u => !recordOnly(u)).flatMap(u => labsOf(u.text)));
      for (let k = kept.length - 1; k >= 0; k--) {
        const u = kept[k];
        if (u.kind !== 'now' || !recordOnly(u) || /経過とともに|新たな課題|^(?:入院前|術前|受傷前|発症前)(?:は|の)/.test(u.text)) continue;
        const ls = labsOf(u.text);
        if (ls.length && ls.every(l => interpLabs.has(l)) && (String(u.text).match(/(?:入院|術後|産褥|手術)\s*\d+\s*日目/g) || []).length < 2) kept.splice(k, 1);
      }
      // When no sentence in the "current state" step cites the chosen main evidence, synthesize one from the blueprint:
      // the main records (state, impact, patient's words) followed by what they show together.
      const mainLabs = (bp.main || []).map(c => labels[c.id]).filter(Boolean);
      const cites = kept.some(u => u.s === 2 && labsOf(u.text).some(l => mainLabs.includes(l)));
      if (!cites && (bp.main || []).some(c => c.role === 'state' && labels[c.id]) && (bp.problems || []).length && bp.problems[0].kind !== 'risk') {
        const clip = t => (typeof focusFact === 'function' ? focusFact(t, 46) : String(t).slice(0, 46)).replace(/[。\s]+$/, '');
        const facts = bp.main.filter(c => labels[c.id]).map(c => `${clip(c.text)}（${labels[c.id]}）`);
        const st = String(bp.problems[0].state || '').replace(/[。\s]+$/, '');
        const text = `${facts.join('、')}${st ? `。これらから、${st}${/おそれがある$|可能性がある$/.test(st) ? 'と考える' : '状態にあると考える'}` : ''}。`;
        kept.push({ text, kind: 'now', s: 2, k: -1 });
      }
      let out = kept.filter(u => !interp.includes(u)).sort((a, b) => a.s - b.s || a.k - b.k);
      out = jdGroupByProblem(out, bp);
      return out.map(({ text, kind }) => ({ text, kind }));
    }

    // v.314 質の物差し（第2版）：正確性・安全性は合否で別に見る。関連づけは文の数ではなく水準（0〜4）で採点する
    function cvQualityScore2(text, opts = {}) {
      const t = String(text || '').normalize('NFKC');
      const sents = t.split(/(?<=。)|\n/).map(x => x.trim()).filter(Boolean);
      const labs = x => [...new Set((x.match(/[SO]-\d+/g) || []))];
      const pass = !(Number(opts.auditIssues) > 0);
      const cited = sents.filter(x => labs(x).length);
      const listOnly = cited.filter(x => !JD_INTERP.test(x) && !/から、|より、/.test(x)).length;
      const ratio = cited.length ? listOnly / cited.length : 0;
      const quotesPerLabel = (() => { const c = {}; sents.forEach(x => labs(x).forEach(l => { c[l] = (c[l] || 0) + 1; })); const v = Object.values(c); return v.length ? v.filter(n => n >= 3).length / v.length : 0; })();
      const parts = {};
      // 情報の選択・重要度（15）：羅列の割合と、同じ記録の引きすぎ
      parts.selection = Math.max(0, Math.round(15 * (1 - Math.max(0, ratio - 0.25) / 0.75) - 10 * quotesPerLabel));
      // 情報の関連づけ・統合（20）：水準 0 羅列／1 記録ごとの解釈／2 複数の記録を結ぶ／3 原因や生活への影響を導く／4 反証や個別性を踏まえて看護につなげる
      const lv1 = sents.some(x => labs(x).length && JD_INTERP.test(x));
      const lv2 = sents.some((x, k) => labs(x).length >= 2 && (JD_INTERP.test(x) || /^これらを合わせると/.test(sents[k + 1] || '')));
      const lv3 = lv2 && /妨げ|つながって|影響して|制限して|関係していると考え|により/.test(t);
      const lv4 = lv3 && /一方で|一方、|ただし|記録上みられない|反する/.test(t) && /ことから、|話して|価値|希望|意欲/.test(t) && /必要がある|要点になる/.test(t);
      const level = lv4 ? 4 : lv3 ? 3 : lv2 ? 2 : lv1 ? 1 : 0;
      parts.linking = level * 5;
      // 原因・病態の推論（15）：一般論（定義・病態）と、この患者への当てはめ
      parts.cause = (/一般に、[^。]*とは/.test(t) ? 5 : 0) + (/この患者では|を起こすおそれがあると考える|を起こす可能性がある/.test(t) ? 5 : 0) + (/この要因として|その背景には|これには|関係していると考え|これらを合わせると/.test(t) ? 5 : 0);
      // 個別性・残存能力（15）
      const qi = sents.filter(x => /「[^」]+」/.test(x) && /から、|より、|と話しており|これらを合わせると/.test(x + ' ') && JD_INTERP.test(x)).length;
      parts.individuality = Math.min(6, qi * 3) + (/生活の背景|入院前は|家族|一人暮らし|独居|仕事|趣味|性格|と話していることから/.test(t) ? 5 : 0) + (/強み|保たれている|できている|自立して|意欲/.test(t) ? 4 : 0);
      parts.progress = (/経過|改善|悪化|変わり|延びて|上がった|下がった|広が/.test(t) ? 5 : 0) + (/おそれ|今後/.test(t) ? 5 : 0);
      // 反証・情報不足の扱い（10）
      parts.counter = (/一方で|ただし|記録上みられない|保たれて/.test(t) ? 5 : 0) + (/記録にない情報として|を確認し、|判断できない|記録がないため/.test(t) ? 5 : 0);
      parts.conclusion = (/よって、[^。]*(?:により|による)/.test(t) ? 5 : /よって、/.test(t) ? 2 : 0) + (/必要がある|援助|要点になる/.test(t) ? 5 : 0);
      const nat = typeof natCheck === 'function' ? natCheck(t).reduce((n, x) => n + (x.count || 1), 0) : 0;
      parts.naturalness = Math.max(0, 5 - nat - (sents.length > 30 ? 2 : 0));
      const total = Object.values(parts).reduce((a, b) => a + b, 0);
      return { pass, total, parts, linkLevel: level, listRatio: Math.round(ratio * 100) / 100 };
    }

    // v.338 教員の目で見たアセスメントの出来（100点）。看護学校の実習評価の観点（情報の解釈・分析：充足・未充足と正常・異常の判断、
    // 原因・誘因、今後の予測、看護の方向性、個別性、系統的な表現）に沿って、決まった言い回しではなく「その患者の記録に基づいて
    // 書けているか」で点をつける。正確さ（記録との食い違い）は点に混ぜず、合否（pass）で別に出す。
    // 満たされている欲求では、原因・予測・方向性は問わない（当てはまる項目だけで100点に換算する）。
    function cvTeacherScore(text, opts = {}) {
      const t = String(text || '').normalize('NFKC');
      // split at 。 outside quotes (a quote can hold several sentences)
      const sents = []; t.split('\n').forEach(line => { let cur = '', depth = 0; for (const ch of line) { cur += ch; if (ch === '「') depth++; else if (ch === '」') depth = Math.max(0, depth - 1); else if (ch === '。' && !depth) { sents.push(cur.trim()); cur = ''; } } if (cur.trim()) sents.push(cur.trim()); });
      for (let k = sents.length - 1; k >= 0; k--) if (!sents[k] || /^#\d|^（候補）|^関連する問題/.test(sents[k])) sents.splice(k, 1);
      const labs = x => [...new Set((x.match(/[SO]-\d+/g) || []))];
      const cited = sents.filter(x => labs(x).length);
      // a sentence that follows a cited one (「これらを合わせると」「その背景には」) speaks about those records
      const near = k => labs(sents[k]).length || /^(?:これらを合わせると|その背景には|このことから|これは|そのため)/.test(sents[k]) && k > 0 && labs(sents[k - 1]).length;
      const general = sents.filter(x => /一般に、|とは[^。]{2,}(?:である|こと)。/.test(x) && !labs(x).length);
      const unmet = /満たされていない|今ある問題|現在の問題|（実際の問題）|おそれがある（/.test(t) && !/^[^\n]*概ね満たされている。現時点で看護問題は挙がらない/m.test(t);
      const CAUSAL = /ため(?:、|に)|により|による|によって|背景には|が原因|が関わ|て関わって|につながって|影響して|妨げて|招いて|強めて|から生じ/;
      const parts = {}, max = {};
      // 1. 情報の選択と解釈（20）：欲求に関係する記録を選び、記録ごとに意味（正常・異常、入院前との比較）を述べている。羅列・同じ記録の繰り返し・一般論ばかりは減点
      {
        // a record is read when its sentence, or the sentence right after it, says what it means
        const reads = x => JD_INTERP.test(x) || /から、|より、|ことから|示して|にあたる|を表して|ため、[^。]*問題である|関わっている|表れている/.test(x);
        const interp = sents.filter((x, k) => labs(x).length && (reads(x) || (sents[k + 1] && !labs(sents[k + 1]).length && reads(sents[k + 1])))).length;
        const ratio = cited.length ? interp / cited.length : 0;
        const c = {}; sents.forEach(x => labs(x).forEach(l => { c[l] = (c[l] || 0) + 1; }));
        const over = Object.values(c).filter(n => n >= 3).length;
        const compare = /基準|低下|上昇|増加|減少|入院前|普段|以前|から[^。]{1,20}へ|比べ|変わり|改善|悪化/.test(t) ? 1 : 0;
        parts.info = cited.length ? Math.max(0, Math.round(12 * ratio) + 5 * compare + (cited.length >= 2 ? 3 : 0) - 2 * over - (general.length > Math.max(2, sents.length / 4) ? 3 : 0)) : 0;
        max.info = 20;
      }
      // 2. 充足・未充足の判断と根拠（15）：判断を述べ、その根拠の記録を示し、記録と食い違っていない
      {
        const judged = /満たされている|満たされていない|判定保留|判断できる情報が足りない|情報不足/.test(t);
        const basis = sents.some((x, k) => /と判断する|満たされている|満たされていない/.test(x) && (labs(x).length || labs(sents[k - 1] || '').length || /以上から|これらから/.test(x)));
        parts.judge = (judged ? 6 : 0) + (basis ? 5 : 0) + (Number(opts.auditIssues) > 0 ? 0 : 4);
        max.judge = 15;
      }
      // 3. 原因・誘因の分析（20）：この患者の記録に当てはめた原因、病態の仕組み、複数の要因の関係
      if (unmet) {
        const applied = sents.filter((x, k) => near(k) && CAUSAL.test(x)).length;
        const mech = /仕組み|ことで|ため、[^。]*(?:低下|減少|増加|たまり|起こ)|一般に、|によって[^。]{4,}こと/.test(t) && applied ? 1 : 0;
        const multi = /重なって|あわせて、|をきっかけに|悪循環|さらに[^。]*が生じ|体力・意思力・知識/.test(t) ? 1 : 0;
        parts.cause = Math.min(10, applied * 4) + 4 * mech + 6 * multi;
        max.cause = 20;
      }
      // 4. 今後の予測（10）：このまま続くと何が起こるか、何に気をつけるか
      if (unmet) {
        const pred = /このまま|続くと|おそれがある|今後は|予測され|つながるおそれ|可能性がある/.test(t);
        const concrete = /(?:おそれ|可能性)がある/.test(t) && /肺炎|無気肺|褥瘡|転倒|感染|脱水|低栄養|せん妄|血栓|廃用|筋力|悪化|再発|合併症|遅れ/.test(t);
        parts.predict = (pred ? 6 : 0) + (concrete ? 4 : 0);
        max.predict = 10;
      }
      // 5. 個別性（15）：本人の言葉とその意味、生活の背景、強み・できていること
      {
        const q = sents.filter(x => /「[^」]{2,}」/.test(x) && (JD_INTERP.test(x) || /から、|ことから|と話して|という言葉/.test(x))).length;
        const life = /入院前|普段|生活|家族|妻|夫|娘|息子|仕事|趣味|退院後|一人暮らし|独居/.test(t);
        const strength = /強み|保たれ|できている|自立して|意欲|自分で/.test(t);
        parts.person = Math.min(7, q * 4) + (life ? 4 : 0) + (strength ? 4 : 0);
        max.person = 15;
      }
      // 6. 看護の方向性（10）：原因・本人の状態に応じた援助の方向、結論の問題が分析と一致
      if (unmet) {
        const dir = sents.filter(x => /援助|支援|必要がある|必要である|整える|促す|観察を続ける/.test(x));
        const tied = dir.some(x => CAUSAL.test(x) || /に合わせ|に応じ|を補|を防|を減ら|を和らげ|を確かめ|本人/.test(x));
        parts.direction = (dir.length ? 4 : 0) + (tied ? 3 : 0) + (/よって、/.test(t) ? 3 : 0);
        max.direction = 10;
      }
      // 7. 系統的で読みやすい文章（10）：判断→原因→予測→方向性の流れ、簡潔さ（長すぎは減点）、不自然な表現
      {
        const nat = typeof natCheck === 'function' ? natCheck(t).reduce((n, x) => n + (x.count || 1), 0) : 0;
        const len = sents.length > 35 ? 4 : sents.length > 25 ? 2 : 0;
        const dup = sents.length - new Set(sents.map(x => x.replace(/（[SO]-[\d・SO-]+）/g, ''))).size;
        parts.writing = Math.max(0, 10 - len - Math.min(3, nat) - Math.min(3, dup));
        max.writing = 10;
      }
      const got = Object.values(parts).reduce((a, b) => a + b, 0), full = Object.values(max).reduce((a, b) => a + b, 0);
      return { pass: !(Number(opts.auditIssues) > 0), total: Math.round(100 * got / full), parts, max, unmet, sentences: sents.length };
    }

if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, { JD_ROLES, jdBuild, jdShape, cvQualityScore2, cvTeacherScore });
