    // ---- v.321 Treatment, drug and general-anaesthesia effects ----
    // For each drug found in the record (built-in drug reference, js/14) and for general anaesthesia, state why it is used,
    // what it does to the body, what to watch for, which need it affects, whether its effect or side effect can be seen in the
    // record, and its status (in use / stopped / planned). Anaesthesia effects are written only within the period after surgery
    // when they apply, and recovery findings (bowel sounds, flatus, voiding, SpO2) limit the claim.

    (window.APP_FILE_VERSIONS = window.APP_FILE_VERSIONS || {})['28'] = 'v.343'; // Version stamp (scripts/stamp-version.js)

    function txItems(cp) {
      return (cp && cp.items || []).filter(i => i && !i.deleted && !i.aiSuggested && i.type !== 'unnecessary' && i.text && (i.type === 's' || i.type === 'o'));
    }
    function txSeg(t, re) {
      const s = String(t || '').normalize('NFKC');
      const m = s.match(re); if (!m) return '';
      const st = Math.max(s.lastIndexOf('、', m.index), s.lastIndexOf('。', m.index)) + 1;
      let en = s.slice(m.index).search(/[、。]/); en = en < 0 ? s.length : m.index + en;
      return s.slice(st, en).replace(/^[^:：「」、。\d]{1,8}\s*[:：]\s*/, '').trim();
    }
    // Side-effect words in the drug reference that can also be observed in a record
    const TX_OBSERVABLE = ['血圧低下', 'めまい', 'ふらつき', 'むくみ', '浮腫', '便秘', '眠気', '出血', '低血糖', '頻脈', '徐脈', '悪心', '嘔気', '吐き気', '下痢', '発疹', '口渇', '頻尿', '転倒', 'せん妄', '呼吸抑制'];
    function txStatus(seg) { return /中止|休薬|終了|中断/.test(seg) ? 'stopped' : /予定|開始予定|検討/.test(seg) ? 'planned' : 'inUse'; }

    // Drug sentences for one need (only drugs whose reference tags include the need, at most two, those with an observed effect first)
    function txDrugSentences(cp, needId, labels = {}) {
      if (typeof findDrugsInText !== 'function') return [];
      const items = txItems(cp);
      const needItems = items.filter(i => (i.hendersonIds || []).includes(needId));
      const found = [];
      items.forEach(i => findDrugsInText(i.text).forEach(({ drug, term }) => {
        if (!(drug.tags || []).includes(needId) || found.some(f => f.drug.id === drug.id)) return;
        const seg = txSeg(i.text, new RegExp(term.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')));
        if (txStatus(seg) !== 'inUse') return;
        // An observation in this need's records that matches a side effect named in the reference
        const watchWords = TX_OBSERVABLE.filter(w => String(drug.watch || '').includes(w) || (w === '浮腫' && /むくみ/.test(drug.watch)) || (w === 'ふらつき' && /めまい|血圧低下/.test(drug.watch)));
        let obs = null;
        needItems.some(n => { const w = watchWords.find(x => new RegExp(`${x}(?!なし|は?ない)`).test(String(n.text).normalize('NFKC'))); if (w) { obs = { item: n, word: w, seg: txSeg(n.text, new RegExp(w)) }; return true; } return false; });
        found.push({ drug, term, item: i, seg, obs, watchWords });
      }));
      // Infusions, antibiotics and local anaesthetics are routine around treatment; mention them only when a side effect is seen
      const routine = f => /輸液|補液|抗菌|セフェム|ペニシリン|局所麻酔/.test(f.drug.cls) && !f.obs;
      for (let k = found.length - 1; k >= 0; k--) if (routine(found[k])) found.splice(k, 1);
      found.sort((a, b) => (b.obs ? 1 : 0) - (a.obs ? 1 : 0));
      const L = i => (i && labels[i.id] ? `（${labels[i.id]}）` : '');
      return found.slice(0, 2).map(f => {
        // The first sentence of the reference, unless that cut would leave a bracket open
        const w0 = String(f.drug.watch || ''), cut = w0.split('。')[0];
        const watch = ((cut.match(/[（(]/g) || []).length === (cut.match(/[）)]/g) || []).length ? cut : w0).replace(/。$/, '');
        // v.343: one sentence: what the drug is for, what to watch, and why (a drug named alone reads as a list)
        const head = `${f.term}（${f.drug.cls}）${L(f.item)}は${f.drug.use}の治療に使われており、主な注意点は${watch}である`;
        return f.obs
          ? `${head}。${f.obs.seg}${L(f.obs.item)}がみられ、この薬の作用（${f.obs.word}）が関わっている可能性がある。`
          : `${head}ため、${(f.watchWords.slice(0, 2).join('や')) || watch}の有無を観察する必要がある。`;
      });
    }

    // General anaesthesia: per-need effect, the period it applies (days after surgery) and the finding that shows recovery
    const TX_GA = {
      1: { days: 3, effect: '麻酔薬や筋弛緩薬の影響で呼吸が浅くなり、咳の反射も弱まるため、痰がたまって無気肺を起こしやすい', recover: /呼吸音[^。、]{0,4}(?:清|良好)|SpO2\s*[:：]?\s*9[5-9]|深呼吸(?:が)?でき/, recovered: '呼吸の状態は保たれている' },
      2: { days: 2, effect: '麻酔の影響で吐き気や嘔吐が起こりやすく、食事の再開や摂取量に影響しやすい', recover: /(?:悪心|嘔気|吐き気)(?:は)?(?:なし|ない)|食事[^。、]{0,6}(?:開始|再開)[^。、]{0,10}(?:摂取|全量|割)/, recovered: '吐き気はおさまり食事が進みつつある' },
      3: { days: 3, effect: '麻酔と手術操作の影響で腸の動き（腸蠕動）が一時的に低下し、排ガスや排便が遅れやすい。また、排尿の反射も抑えられ、尿が出にくくなることがある', recover: /腸蠕動(?:音)?[^。、]{0,4}(?:あり|良好|聴取|回復|亢進)|排ガス(?:は)?(?:あり|有|確認)/, recovered: '腸の動きは回復しつつある' },
      5: { days: 3, effect: '麻酔と手術の影響で睡眠と覚醒のリズムが乱れやすい', recover: /眠れた|よく眠|熟睡/, recovered: '眠れるようになってきている' },
      7: { days: 1, effect: '麻酔によって体温を調節する働きが抑えられるため、術後早期は体温が下がったり変動したりしやすい', recover: /体温\s*[:：]?\s*(?:36\.\d|37\.[0-4])/, recovered: '体温は保たれている' },
      10: { days: 3, effect: '麻酔と手術の負担は、高齢者では術後せん妄の誘因になる', recover: /見当識[^。、]{0,4}(?:良好|保たれ)|会話[^。、]{0,4}(?:成立|可能)/, recovered: '意識ははっきりしている', when: prof => prof && prof.age >= 65 }
    };
    function txAnesthesiaSentence(cp, needId, labels = {}) {
      const spec = TX_GA[needId];
      if (!spec) return '';
      const items = txItems(cp);
      const ga = items.find(i => /全身麻酔|(?<!不)全麻(?![痺酔])/.test(String(i.text)) && !/予定|既往|歴/.test(txSeg(i.text, /全身麻酔|(?<!不)全麻(?![痺酔])/)));
      if (!ga) return '';
      const prof = typeof kwProfileFromText === 'function' ? kwProfileFromText(items.map(i => i.text).join('\n')) : null;
      if (spec.when && !spec.when(prof)) return '';
      // Days after surgery: the latest day among records written after surgery
      const post = items.filter(i => /術後|POD|手術当日|帰室/.test(String(i.timestamp || '') + String(i.text).slice(0, 12)));
      const days = post.map(i => (typeof suffDayOf === 'function' ? suffDayOf(i) : null)).filter(d => d !== null && d !== undefined && d >= 0);
      const day = days.length ? Math.max(...days) : null;
      const L = i => (labels[i.id] ? `（${labels[i.id]}）` : '');
      const needItems = items.filter(i => (i.hendersonIds || []).includes(needId));
      const rec = needItems.slice().reverse().find(i => spec.recover.test(String(i.text).normalize('NFKC')));
      if (day !== null && day > spec.days + 4) return ''; // long after surgery the anaesthesia is no longer a cause
      let t = `全身麻酔${L(ga)}を受けており、${spec.effect}。`;
      if (rec) t += `ただし、${txSeg(rec.text, spec.recover) || String(rec.text).slice(0, 30)}${L(rec)}と記録されており、${spec.recovered}と考えられるため、麻酔の影響が今も続いているとは言い切れない。`;
      else if (day !== null && day > spec.days) t += `術後${day}日目であり、麻酔の直接の影響は弱まっている時期である。`;
      return t;
    }

if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, { TX_GA, txDrugSentences, txAnesthesiaSentence });
