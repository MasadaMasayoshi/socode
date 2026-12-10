    // ---- v.325 Editing the finished assessment text ----
    // The text is assembled from several reasoning engines, so the same claim (e.g. "anaesthesia slowed the bowel") can be said
    // several times in different words. This pass reads the finished lines once, as an editor would:
    // 1. a line is dropped when every sentence in it repeats a cause→effect claim already made, or restates records cited elsewhere;
    // 2. a repeated claim at the end of a line (nothing in the line depends on it) is dropped;
    // 3. an event clause with no finding at the head of a record (「手術室へ入室、」) is removed.
    // Nothing is dropped that would leave a record (S-n / O-n) uncited, and counter-evidence (ただし・一方で・言い切れない) is never dropped.

    (window.APP_FILE_VERSIONS = window.APP_FILE_VERSIONS || {})['32'] = 'v.335'; // Version stamp (scripts/stamp-version.js)

    // Everyday words for a concept that the concept table (CTX_CONCEPTS) does not list
    const ED_EXTRA = { age: /加齢|高齢/, bowel: /腸の動き|お腹が張|腹部の張り/, surgery: /麻酔/, resp: /深呼吸/, nutrition: /食べ/, mobility: /動け|動く|体動|可動|活動/, sleep: /眠|覚醒|寝つ|寝れ|寝られ/, selfcare: /清潔|着替え|洗髪|体を拭/, skin: /発赤|創部|傷/ };
    const ED_CAUSAL = /影響|により|による|ため|が関係|関わって|つながって|背景|から、|重なって|減らして|妨げて|強めて|弱めて|招いて/;
    const ED_INTERP = /考え|可能性|おそれ|言い切れない|ではない/;
    const ED_COUNTER = /ただし|一方で|一方、|言い切れない|とは限らない/;
    const ED_DEPENDS = /^(?:これら|これ|その|この|それ|また、|さらに、|ただし、|一方|しかし、|そのため|このため|以上)/;
    const ED_EVENT_HEAD = /^[^、。「」（）]{0,14}(?:へ|に)(?:入室|帰室|退室|転棟|入院)(?:した|し)?、/;

    function edConcepts(s, keepQuotes = false) {
      const t = String(s || '').replace(keepQuotes ? /$^/ : /「[^」]*」/g, '').replace(/（[SO]-\d+(?:・[SO]-\d+)*）/g, '');
      const set = new Set();
      (typeof CTX_CONCEPTS !== 'undefined' ? CTX_CONCEPTS : []).forEach(c => { if (c.re && c.re.test(t)) set.add(c.key); });
      Object.entries(ED_EXTRA).forEach(([k, re]) => { if (re.test(t)) set.add(k); });
      return set;
    }
    // cause→effect claims made by an interpreting sentence (pairs from the general cause table that both appear)
    function edClaims(s) {
      if (!ED_INTERP.test(s)) return [];
      const c = edConcepts(s);
      // A state claim: one condition said to be present (「便秘の状態にあり」「便秘があると考える」), with no negation
      if (c.size === 1 && /(?:の状態にあ|があると考え|がみられると考え|状態にあると考え)/.test(s) && !/(?:ない|なく|ず、|保たれ|改善)/.test(s)) return [`state:${[...c][0]}`];
      if (!ED_CAUSAL.test(s)) return [];
      return (typeof CTX_CAUSES !== 'undefined' ? CTX_CAUSES : []).filter(([a, b]) => a !== b && c.has(a) && c.has(b) && a !== 'med').map(([a, b]) => `${a}>${b}`);
    }
    const edLabels = s => (String(s).match(/[SO]-\d+/g) || []);
    // Sentences end at 「。」 outside a quotation (「…眠れた。」 is one quote, not two sentences)
    function edSplit(line) {
      const out = []; let cur = '', depth = 0;
      for (const ch of String(line || '')) { cur += ch; if (ch === '「') depth++; else if (ch === '」') depth = Math.max(0, depth - 1); else if (ch === '。' && depth === 0) { out.push(cur); cur = ''; } }
      if (cur.trim()) out.push(cur);
      return out.filter(x => x.trim());
    }

    function edTidy(lines) {
      const L = (lines || []).map(l => edSplit(l).map(s => s.replace(ED_EVENT_HEAD, m => (/[SO]-\d/.test(m) ? m : ''))));
      const log = [];
      const drop = L.map(ss => ss.map(() => false));
      const C = L.map(ss => ss.map(s => (ED_COUNTER.test(s) ? [] : edClaims(s)))); // a counter sentence limits a claim; it does not make it
      const labelCount = () => { const c = {}; L.forEach((ss, i) => ss.forEach((s, j) => { if (!drop[i][j]) edLabels(s).forEach(x => { c[x] = (c[x] || 0) + 1; }); })); return c; };
      const tryDrop = (cells, kind) => {
        cells.forEach(([i, j]) => { drop[i][j] = true; });
        const cnt = labelCount();
        if (cells.some(([i, j]) => edLabels(L[i][j]).some(x => !cnt[x]))) { cells.forEach(([i, j]) => { drop[i][j] = false; }); return false; } // would leave a record uncited
        log.push({ kind, text: cells.map(([i, j]) => L[i][j]).join('') });
        return true;
      };
      // Is every claim of sentence (i, j) also made by a kept sentence in another line?
      // The stronger statement of a claim (more records joined in its line) is the one kept
      const strength = i => new Set(L[i].flatMap(edLabels)).size;
      const madeElsewhere = (i, j) => C[i][j].length > 0 && C[i][j].every(c => C.some((cs, k) => k !== i && strength(k) >= strength(i) && cs.some((x, m) => !drop[k][m] && x.includes(c))));
      const plainFact = s => !ED_INTERP.test(s) && edLabels(s).length > 0 && !/「/.test(s);
      // Lines that hold counter-evidence or several sentences keep the claim; short restating lines and line endings give it up.
      // Pass 1: whole lines that only restate (repeated claims and records cited elsewhere)
      L.forEach((ss, i) => {
        if (!ss.length || ss.some(s => ED_COUNTER.test(s))) return;
        const rep = ss.map((s, j) => madeElsewhere(i, j));
        if (rep.some(Boolean) && ss.every((s, j) => rep[j] || plainFact(s))) tryDrop(ss.map((_, j) => [i, j]), 'line');
      });
      // Pass 2: a repeated claim that closes a line (nothing after it depends on it; the line keeps its opening)
      L.forEach((ss, i) => {
        const j = ss.length - 1;
        if (j < 1 || drop[i][j] || ED_COUNTER.test(ss[j]) || !madeElsewhere(i, j)) return;
        tryDrop([[i, j]], 'sentence');
      });
      // Pass 3: a sentence whose quotation is cut off (「 without 」) cannot be read; drop it when its records are cited elsewhere
      L.forEach((ss, i) => ss.forEach((s, j) => {
        if (drop[i][j]) return;
        const open = (s.match(/「/g) || []).length, close = (s.match(/」/g) || []).length;
        if (open !== close) tryDrop([[i, j]], 'broken');
      }));
      // Pass 4: 「…が関わっているかは記録からはわからない」 must not list a cause the text itself names as acting
      const causesSaid = new Set();
      L.forEach((ss, i) => ss.forEach((s, j) => { if (!drop[i][j]) C[i][j].forEach(c => { if (!c.startsWith('state:')) causesSaid.add(c.split('>')[0]); }); }));
      L.forEach((ss, i) => ss.forEach((s, j) => {
        const m = !drop[i][j] && s.match(/^(.*?)(が関わっているかは記録からはわからない。)$/);
        if (!m) return;
        const items = m[1].split('・');
        const keep = items.filter(x => ![...edConcepts(x)].some(k => causesSaid.has(k)));
        if (keep.length === items.length) return;
        log.push({ kind: 'unknown-but-said', text: s });
        if (keep.length) L[i][j] = `${keep.join('・')}${m[2]}`; else drop[i][j] = true;
      }));
      // v.331 Pass 5: a line that only repeats records (no interpretation) whose numbers and words are all said elsewhere.
      // The course by day (「入院3日目は…」) and the background (入院前・今回) stay: they are the story, not a repeat.
      const keptText = (skipI) => L.map((ss, i) => (i === skipI ? '' : ss.filter((_, j) => !drop[i][j]).join(''))).join('\n');
      const STORY = /^(?:入院前|今回|術前|入院時|入院後|手術当日|(?:術後|入院|産褥|病日)\s*\d+\s*日目|経過)/;
      L.forEach((ss, i) => {
        if (!ss.length || ss.some((s, j) => drop[i][j]) || STORY.test(ss[0]) || ss.some(s => ED_INTERP.test(s) || ED_COUNTER.test(s) || /必要がある|判断する|援助|計算すると|にあたる|kcal|mL\/kg|出納/.test(s))) return; // a calculated value is a reading, not a repeat
        if (!ss.every(s => edLabels(s).length)) return;
        const rest = keptText(i);
        const quotes = ss.join('').match(/「[^」]{4,}」/g) || [];
        if (quotes.some(q => !rest.includes(q.slice(1, 9)))) return; // the patient's words would be lost
        tryDrop(ss.map((_, j) => [i, j]), 'restate');
      });
      // Pass 6: one reading per remark. When the same words of the patient (S-n) are interpreted in several sentences,
      // the reading that joins the most records is kept.
      const QUOTE_READ = /(?:」|この言葉|これらの言葉)（(S-\d+)(?:・[SO]-\d+)*）(?:という言葉|より|から|は、|と話して)/;
      const reads = {};
      L.forEach((ss, i) => ss.forEach((s, j) => {
        if (drop[i][j] || !ED_INTERP.test(s) || ED_COUNTER.test(s)) return;
        const labs = new Set();
        let m; const re = new RegExp(QUOTE_READ.source, 'g');
        while ((m = re.exec(s)) !== null) labs.add(m[1]);
        const rel = s.match(/という言葉と、[^。]*観察（([^）]+)）/); // 「言葉」と観察がそろっている型
        if (rel) (rel[1].match(/S-\d+/g) || []).forEach(x => labs.add(x));
        labs.forEach(x => (reads[x] = reads[x] || []).push([i, j]));
      }));
      Object.values(reads).forEach(cells => {
        if (cells.length < 2) return;
        const score = ([i, j]) => new Set([...edLabels(L[i][j]), ...(L[i].length === 1 ? [] : [])]).size + (/合わせて考えると|そろっている|これらを合わせると/.test(L[i][j]) ? 1 : 0);
        const best = cells.slice().sort((a, b) => score(b) - score(a))[0];
        cells.filter(c => c !== best).forEach(([i, j]) => {
          if (drop[i][j]) return;
          const others = edLabels(L[i][j]).filter(x => !/^S-/.test(x) || !Object.keys(reads).includes(x));
          if (others.length && edLabels(L[i][j]).length > 1) return; // the sentence also reads other records: keep it
          if (tryDrop([[i, j]], 'reread') && L[i][j + 1] && !drop[i][j + 1] && !L[i].slice(0, j).some((_, k) => !drop[i][k])) L[i][j + 1] = L[i][j + 1].replace(/^(?:また|さらに)、/, '');
        });
      });
      // Pass 7: the same thing said to be kept (「酸素化は保たれている」) is said once
      const okKey = s => { if (!/保たれ(?:て|ており|ている)/.test(s) || ED_COUNTER.test(s) || /が、|しかし/.test(s)) return ''; const c = [...edConcepts(s)].sort(); return c.length ? `ok:${c.join('+')}` : ''; };
      const okSeen = new Set();
      L.forEach((ss, i) => ss.forEach((s, j) => {
        if (drop[i][j]) return;
        const k = okKey(s);
        if (!k) return;
        if (!okSeen.has(k)) { okSeen.add(k); return; }
        // the whole line goes when the rest of it only lists records or repeats a care point (「〜の変化を確かめる必要がある」)
        const restOnly = ss.every((x, m) => m === j || drop[i][m] || plainFact(x) || (/必要がある/.test(x) && !/「/.test(x) && edLabels(x).length === 0));
        if (restOnly) tryDrop(ss.map((_, m) => [i, m]).filter(([, m]) => !drop[i][m]), 'kept-again');
        else if (j === ss.length - 1) tryDrop([[i, j]], 'kept-again');
      }));
      const out = L.map((ss, i) => ss.filter((_, j) => !drop[i][j]).join('')).filter(x => x.trim());
      return { lines: out, log };
    }

if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, { edConcepts, edClaims, edTidy });
