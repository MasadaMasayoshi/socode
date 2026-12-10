    // ---- v.320 Multi-step causal chains (cause of the cause) ----
    // For each nursing problem, walk the concept graph (CTX_CAUSES, a table of general clinical knowledge: x can lead to y)
    // backwards from the problem, keeping only steps whose concept is actually found in the record, up to the root event
    // (injury, surgery, disease, drug). Then walk forwards to secondary problems (risks) and detect vicious circles.
    // Rules: every node cites the record that shows it; a chain never proves a node that the record does not show;
    // counter-evidence for the problem limits the claim; forward steps are risks (おそれ), not facts.

    (window.APP_FILE_VERSIONS = window.APP_FILE_VERSIONS || {})['27'] = 'v.338'; // Version stamp (scripts/stamp-version.js)

    // Nursing problem name → concept key in the concept graph
    const CH_PROBLEM = [[/家族/, 'family'], [/便秘|排便/, 'bowel'], [/疼痛|痛み/, 'pain'], [/不安/, 'anxiety'], [/睡眠/, 'sleep'], [/転倒|転落/, 'fall'], [/感染/, 'infection'],
      [/栄養|摂取量不足/, 'nutrition'], [/可動性|活動耐性|廃用|移動/, 'mobility'], [/せん妄|急性混乱/, 'delirium'], [/嚥下/, 'swallow'], [/褥瘡|皮膚/, 'skin'],
      [/血栓|塞栓/, 'vte'], [/呼吸|ガス交換|気道/, 'resp'], [/体液/, 'fluid'], [/血糖/, 'glucose'], [/悪心|嘔気/, 'nausea'], [/知識|自己管理|健康管理/, 'knowledge'],
      [/セルフケア/, 'selfcare'], [/家族/, 'family'], [/出血/, 'circulation'], [/縫合不全/, 'leak'], [/脱臼/, 'joint'], [/排尿|尿閉/, 'urine']];
    // How each concept reads as a noun in a sentence
    const CH_NOUN = { surgery: '手術', pain: '痛み', immobility: '安静による活動量の低下', mobility: '動ける範囲の制限', bowel: '排便の滞り', nutrition: '栄養の不足', sleep: '睡眠の妨げ',
      anxiety: '不安', delirium: '意識の乱れ（せん妄）', fall: '転倒の危険', infection: '感染', resp: '呼吸の負担', vte: '血栓', skin: '皮膚の損傷', fluid: '体液の偏り',
      nausea: '吐き気', swallow: '飲み込みの障害', glucose: '血糖の乱れ', circulation: '循環の変化', selfcare: '身の回りの動作の困難', knowledge: '知識の不足', family: '家族の負担',
      urine: '排尿の変化', joint: '関節の不安定さ', leak: '縫合不全', age: '加齢', neuro: '神経の障害', chemo: '化学療法', med: '薬の作用', drain: '体に入っている管' };
    // Root events: a chain is most useful when it reaches one of these
    const CH_ROOT = /^(?:surgery|age|neuro|chemo|u:)/; // 'med' (any drug) is too general to start a chain
    function chNoun(k, ev) { if (k === 'surgery' && ev && ev.get('surgery') && /全身麻酔|(?<!不)全麻(?![痺酔])/.test(ev.get('surgery').text + (ev.get('surgery').clause || ''))) return '全身麻酔と手術'; return CH_NOUN[k] || String(k).replace(/^u:/, ''); }
    // v.331: links that add to a problem but are not how it arises; they are named with 「あわせて」, never on the main path
    // (pain after surgery or a fracture comes from the tissue injury, not from lying still)
    const CH_CONTRIB = new Set(['immobility>pain', 'bowel>nutrition', 'nutrition>mobility', 'nausea>anxiety', 'skin>anxiety', 'pain>anxiety', 'resp>mobility', 'glucose>fluid']);
    const CH_RISK_CTX = { leak: /吻合|縫合|切除術|再建/, joint: /人工骨頭|人工関節|置換術|THA|TKA|BHA/, drain: /ドレーン|カテーテル|ルート|点滴/, chemo: /化学療法|抗がん剤/ };
    function chConceptOf(problem) { const h = CH_PROBLEM.find(([re]) => re.test(String(problem || ''))); return h ? h[1] : null; }

    // Where each concept is shown in the record: one clause that names the concept itself (its own words), is not negated,
    // is the patient's (not family's), and for bodily concepts is an observation rather than only a remark in quotes.
    const CH_ENDPOINT = new Set(['anxiety', 'knowledge', 'family', 'skin', 'fall']); // shown as results, not as links in the middle
    const CH_VOICE_OK = new Set(['pain', 'anxiety', 'sleep', 'nausea', 'knowledge']);
    // Strict wording that shows each concept as a finding (the general concept vocabulary is too broad for a chain node)
    const CH_EV = {
      surgery: /(?:術|手術)(?:を)?(?:施行|実施|を受け)|置換術|切除術|接合術|造設術|形成術/,
      age: /\d{2,3}\s*歳/,
      chemo: /(?:化学療法|抗がん剤|寛解導入)[^。、]{0,12}(?:開始|施行|投与|中)/,
      immobility: /(?:床上|ベッド上)安静|安静度|臥床|牽引|固定中|離床[^。、]{0,4}(?:でき|進ま)/,
      pain: /痛(?:い|み|む|く)|疼痛|NRS\s*[:：]?\s*[4-9]|ペインスケール[^。、]{0,4}[4-9]/,
      mobility: /介助|歩行[^。、]{0,4}(?:困難|できず)|動けない|動かせない|ふらつ|車椅子|車いす/,
      bowel: /排便(?:は)?(?:なし|ない|がない)|便秘|腹部膨満|排ガス(?:は)?(?:なし|ない)/,
      nutrition: /(?<!\d)[0-5]割|半量|半分|食欲(?:不振|低下|がない|がなく)|摂取(?:不良|量[^。、]{0,4}低下)|Alb\s*[:：]?\s*(?:[0-2]\.\d|3\.[0-4])/,
      nausea: /悪心|嘔気|吐き気|嘔吐|気持ち悪/,
      sleep: /眠れ(?:ない|なかった|ず)|中途覚醒|夜間[^。、]{0,6}覚醒|不眠/,
      resp: /息切れ|呼吸困難|息苦し|SpO2\s*[:：]?\s*(?:[0-8]\d|9[0-3])(?!\d)|痰[^。、]{0,8}(?:多|絡|出せ|出しにく|喀出)|呼吸数\s*(?:2[2-9]|3\d)/,
      infection: /発熱|3[89]\.\d|CRP\s*[:：]?\s*[1-9]|WBC\s*[:：]?\s*1\d{4}|発赤|腫脹|熱感|排膿/,
      vte: /ダイマー[^。、]{0,6}(?:高|上昇|\d)|下肢[^。、]{0,6}腫脹|ホーマンズ(?:徴候)?(?:陽性|\+)/,
      delirium: /せん妄|つじつま|見当識障害|大声|興奮|ルート[^。、]{0,4}(?:自己抜去|触)/,
      swallow: /むせ|嚥下[^。、]{0,4}(?:困難|障害|遅れ)|飲み込[^。、]{0,4}(?:にく|づら)/,
      fluid: /浮腫|むくみ|脱水|体重[^。、]{0,8}増|尿量[^。、]{0,4}(?:減|少)|口渇/,
      glucose: /血糖[^。、]{0,6}(?:\d{3}|高|低)|HbA1c|低血糖/,
      skin: /発赤|褥瘡|びらん|表皮剥離|潰瘍/,
      fall: /転倒|ふらつ/,
      circulation: /血圧[^。、]{0,6}(?:低下|変動)|出血(?!なし|量)|ショック/,
      leak: /縫合不全|排液[^。、]{0,6}(?:混濁|膿|便汁)/,
      joint: /脱臼|禁忌肢位|屈曲禁止|内旋禁止/,
      drain: /(?:ドレーン|カテーテル|ルート)[^。、]{0,8}(?:留置|挿入|中)/,
      urine: /尿閉|残尿|頻尿|失禁|排尿困難/
    };
    function chEvidence(cp, labels) {
      const items = (cp && cp.items || []).filter(i => i && !i.deleted && !i.aiSuggested && i.type !== 'unnecessary' && i.text && (i.type === 's' || i.type === 'o'));
      const reOf = k => { const c = (typeof CTX_CONCEPTS !== 'undefined' ? CTX_CONCEPTS : []).find(x => x.key === k); return c ? c.re : null; };
      const NEG = /^[^。、]{0,10}?(?:なし|ない|無し|みられ(?:ず|ない)|みられなかった|認め(?:ず|ない)|消失|陰性|問題な|\(一\)|（一）|大丈夫|我慢でき)/;
      const ev = new Map();
      items.forEach(i => {
        const pre = /^入院前|^術前/.test(String(i.timestamp || '')) || (Object.values(i.assessmentCols || {}).length && Object.values(i.assessmentCols).every(c => c === 'preadmission'));
        const facts = typeof afFactsOfItem === 'function' ? afFactsOfItem(i) : [];
        facts.forEach(f => {
          if (f.certainty !== 'fact' || f.speaker === 'family' || ['planned', 'goal'].includes(f.state) || /予定|目標|予防|指導|説明|勧め|について|前投薬|指示|検査値の推移|入院時→|関与|考えられ|と思われ|可能性/.test(f.text)) return;
          if (typeof afIsNurseAct === 'function' && afIsNurseAct(f.text)) return;
          const keys = new Set([...f.abnormal, ...[...f.concepts].filter(k => CH_ROOT.test(k) || k === 'immobility')].filter(k => k !== 'med'));
          keys.forEach(k => {
            if (f.negated && f.negated.has(k)) return;
            const re = CH_EV[k] || reOf(k);
            const plain = String(f.text).replace(/「[^」]*」/g, '');
            const src = CH_VOICE_OK.has(k) ? String(f.text) : plain;
            const m = re ? src.match(re) : null;
            if (re && !m) return;                                   // the clause must name the concept itself
            if (m && NEG.test(src.slice(m.index + m[0].length))) return; // 「むせ込みなし」は飲み込みの障害の記録にしない
            if (pre && !CH_ROOT.test(k)) return;                    // before admission only the background (disease, age) counts
            const prev = ev.get(k);
            const score = (labels[i.id] ? 2 : 0) + (f.abnormal.has(k) ? 1 : 0);
            // Show only the part of the clause that names the concept (the comma-separated segment around the match, or the whole quote)
            let shown = String(f.text);
            if (m) {
              const qs = [...src.matchAll(/「[^」]*」/g)];
              const q = qs.find(x => m.index >= x.index && m.index < x.index + x[0].length) || (CH_VOICE_OK.has(k) ? qs.find(x => re.test(x[0])) : null);
              if (k === 'age') shown = m[0]; // only the age, not the whole identity line
              else if (q) shown = q[0];
              else {
                const st = src.lastIndexOf('、', m.index) + 1; let en = src.indexOf('、', m.index + m[0].length); if (en < 0) en = src.length;
                shown = src.slice(st, en);
                const bal = x => (x.match(/[（(]/g) || []).length === (x.match(/[）)]/g) || []).length;
                if (!bal(shown)) shown = src; // a comma inside brackets: keep the whole clause
              }
              if (k === 'nausea' && /べたべた|汗|髪|かゆ/.test(shown)) return; // 「体がべたべたして気持ちが悪い」 is not nausea
              if (!CH_ROOT.test(k) && /目的で|目的に/.test(shown)) return;      // the purpose of admission is not a finding
            }
            if (!prev || score > prev.score) ev.set(k, { id: i.id, clause: String(i.text), text: shown.replace(/^[^:：「」、。\d]{1,8}\s*[:：]\s*/, '').replace(/[。\s]+$/, ''), score });
          });
        });
      });
      return ev;
    }

    // Recorded backward path from the problem's concept (at most 3 links). Middle links are bodily mechanisms (not anxiety,
    // knowledge, family, skin or fall). A disease, surgery or drug as the root is preferred to age.
    function chBackward(target, ev) {
      const causes = typeof CTX_CAUSES !== 'undefined' ? CTX_CAUSES : [];
      const rootRank = k => (/^(?:u:|surgery|chemo|neuro)/.test(k) ? 2 : k === 'age' ? 1 : 0);
      let best = [target];
      const score = p => p.length * 3 + rootRank(p[0]);
      const walk = path => {
        if (score(path) > score(best)) best = path.slice();
        const head = path[0];
        if (path.length >= 4 || (CH_ROOT.test(head) && path.length > 1)) return;
        causes.filter(([x, y]) => y === head && ev.has(x) && !path.includes(x) && !(CH_ENDPOINT.has(x)) && !CH_CONTRIB.has(`${x}>${y}`)).forEach(([x]) => walk([x, ...path]));
      };
      walk([target]);
      return best;
    }

    // Chain sentences for the home problems of one need
    function chainSentences(cp, needId, problems, labels = {}, counters = {}) {
      const ev = chEvidence(cp, labels);
      const causes = typeof CTX_CAUSES !== 'undefined' ? CTX_CAUSES : [];
      const out = [];
      const clip = t => { let x = String(t || ''); if (/^「/.test(x) && x.length > 28) return `${x.slice(0, 26).replace(/[、。\s]+$/, '')}…」`; if (x.length > 28) x = x.slice(0, 28).replace(/[、・\s][^、・\s]*$/, ''); const o = Math.max(x.lastIndexOf('('), x.lastIndexOf('（')), c = Math.max(x.lastIndexOf(')'), x.lastIndexOf('）')); if (o > c) x = x.slice(0, o); return x.replace(/[、・\s]+$/, ''); };
      const shownOnce = new Set();
      const node = k => { const e = ev.get(k); if (!e) return chNoun(k); const key = `${e.id}|${e.text}`; if (shownOnce.has(key)) return chNoun(k); shownOnce.add(key); const L = labels[e.id] ? `（${labels[e.id]}）` : ''; return `${chNoun(k, ev)}（${clip(e.text)}）${L}`; };
      (problems || []).slice(0, 2).forEach(p => {
        shownOnce.clear();
        const target = chConceptOf(p.problem);
        if (!target) return;
        const path = chBackward(target, ev);
        // A chain needs at least a cause of the cause, starts at a background event (disease, surgery, drug, age) or bed rest, and the problem itself is in the record
        if (path.length < 3 || !ev.has(target) || !(CH_ROOT.test(path[0]) || path[0] === 'immobility')) return;
        const [root, ...rest] = path;
        const mids = rest.slice(0, -1);
        const name = String(p.problem).replace(/（[^）]*）$/, '');
        // 「不安として不安につながる」のように、問題の名前が同じ語を言い直すときは「〜として」を付けない
        const sameName = name.includes(chNoun(target)) || chNoun(target).includes(name.replace(/（.*$/, ''));
        let t = `${node(root)}をきっかけに、${mids.map(node).join('、さらに')}が生じ、${ev.has(target) && !sameName ? `${node(target)}として` : ''}${name}につながっていると考える。`;
        // Counter-evidence for the problem limits how strongly the root is said to still act
        // Other recorded direct causes of the same problem work together with the main path (e.g. anaesthesia and bed rest for constipation)
        const also = causes.filter(([x, y]) => y === target && ev.has(x) && !path.includes(x) && x !== 'med' && !CH_ENDPOINT.has(x)).slice(0, 2).map(([x]) => x);
        // Several causes can act together: name every recorded direct cause, not only the one on the main path
        if (also.length) t += `あわせて、${also.map(node).join('、')}も${chNoun(target)}に関わっていると考える。`;
        const ctr = counters[target];
        if (ctr) t += `ただし、${ctr}もあり、${chNoun(root)}の影響が今も強く続いているとは言い切れない。`;
        // Forward: secondary problems not yet in the record are risks; a two-way link with a recorded problem is a vicious circle
        const fwd = causes.filter(([x, y]) => x === target && !path.includes(y) && !CH_ROOT.test(y));
        const cycle = fwd.find(([, y]) => ev.has(y) && causes.some(([x2, y2]) => x2 === y && y2 === target));
        if (cycle) t += `また、${chNoun(target)}と${chNoun(cycle[1])}は互いを強め合う関係にあり、悪循環になるおそれがある。`;
        // v.325: a risk that needs a particular treatment (an anastomosis, a joint replacement, a tube) is named only when the record has it
        const recText = (cp && cp.items || []).map(i => i && i.text).join('\n');
        const risks = fwd.filter(([, y]) => !ev.has(y) && (!CH_RISK_CTX[y] || CH_RISK_CTX[y].test(recText))).slice(0, 2).map(([, y]) => chNoun(y));
        if (risks.length) t += `この状態が続くと、${risks.join('や')}につながるおそれがある。`;
        out.push({ text: t, path, ids: path.map(k => ev.get(k) && ev.get(k).id).filter(Boolean) });
      });
      return out;
    }

if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, { CH_PROBLEM, chConceptOf, chBackward, chEvidence, chainSentences });
