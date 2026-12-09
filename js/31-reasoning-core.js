    // ---- v.324 One reasoning structure for the assessment, the nursing problems and the care plan; a self-check of the text ----
    // The reasoning engines (calculation, causal chains, treatment and drugs, restrictions, the patient's words) are read once into
    // one structure. The focused assessment writes it as text; the care plan takes its observations (OP) from the recorded causes
    // and the drugs in use, its help (TP) from the actions a restriction changes, and its teaching (EP) from why the restriction is set.
    // The self-check lists only the items that apply to this patient and need, and checks that the final text still carries them.

    (window.APP_FILE_VERSIONS = window.APP_FILE_VERSIONS || {})['31'] = 'v.324'; // Version stamp (scripts/stamp-version.js)

    // What to observe when a recorded condition is a cause of the problem
    const RC_OBS = {
      pain: '痛みの強さ（NRS）と、鎮痛薬を使った時刻・効果', immobility: '離床の時間・歩行距離などの活動量',
      mobility: '動ける範囲（介助量・歩行距離）', nutrition: '食事の摂取量（主食・副食の割合）と体重', sleep: '夜間の睡眠時間・中途覚醒と日中の眠気',
      anxiety: '不安を表す言葉・表情と、その内容', nausea: '吐き気・嘔吐の有無と食事への影響', fluid: '水分の出納（飲水量・点滴量・尿量）',
      resp: '呼吸数・SpO2・呼吸音と息切れ', delirium: '見当識・注意力と、昼夜のリズム', neuro: '麻痺・感覚の障害の程度', chemo: '化学療法の投与日と、その後の副作用の出方',
      drain: '体に入っている管の種類・固定・挿入部', circulation: '血圧・脈拍と手足の循環', bowel: '排便の回数・性状と腹部の張り', urine: '尿量・排尿回数と残尿感',
      glucose: '血糖値の推移', infection: '体温と、創部や挿入部の感染の徴候', skin: '皮膚の発赤・損傷の部位と大きさ', swallow: '食事中のむせ・飲み込みの様子'
    };
    // A cause read together with the problem it leads to
    const RC_OBS_PAIR = { 'surgery>bowel': '腸蠕動音・排ガスの有無（全身麻酔と手術で落ちた腸の動きが戻っているか）', 'surgery>resp': '深呼吸や咳ができているか、痰の量と性状、呼吸音',
      'immobility>vte': '下肢の腫れ・痛み・左右差と、足関節を動かせているか', 'immobility>skin': '骨の突出部（仙骨部・踵）の発赤', 'immobility>bowel': '腸蠕動音と腹部の張り（動く量が減ると腸の動きも落ちる）',
      'med>bowel': '鎮痛薬・鉄剤などの使用と排便の変化', 'surgery>pain': '創部の状態と、痛みが動作でどう変わるか' };
    // Cause → problem pairs worth observing in a care plan (general clinical knowledge; the pair must also be on the recorded path)
    const RC_PLAN_PAIRS = { pain: /^(?:mobility|sleep|resp|fall|nutrition|selfcare)$/, nutrition: /^(?:infection|skin|mobility|leak)$/, immobility: /^(?:vte|skin|bowel|resp|mobility)$/,
      sleep: /^(?:delirium|fall)$/, med: /^(?:fall|bowel|delirium)$/, nausea: /^nutrition$/, fluid: /^(?:fall|delirium|circulation)$/, resp: /^(?:sleep|mobility)$/,
      neuro: /^(?:swallow|fall|skin|mobility)$/, swallow: /^nutrition$/, surgery: /^(?:bowel|resp|pain)$/, drain: /^infection$/, glucose: /^(?:infection|leak)$/ };
    // Already observed in the plan (another wording of the same observation)
    const RC_HAVE = { pain: /NRS|疼痛の程度|痛みの程度|痛みの強さ/, nutrition: /摂取量/, immobility: /離床|活動量|歩行距離/, resp: /SpO2|呼吸数/, sleep: /睡眠/, nausea: /悪心|嘔気|吐き気/,
      fluid: /出納|尿量/, bowel: /排便/, skin: /発赤/, swallow: /むせ/, neuro: /麻痺/, mobility: /介助量|歩行距離/, 'surgery>resp': /呼吸音|喀出|痰/, 'surgery>bowel': /腸蠕動|排ガス/,
      'immobility>vte': /下肢の(?:腫|痛)|腫脹|左右差/, 'surgery>pain': /創部/ };
    // Side effects that matter for each problem (picked out of the drug reference's watch list)
    const RC_DRUG_WATCH = { bowel: /便秘|下痢|便/, fall: /めまい|ふらつき|血圧低下|眠気|起立性|転倒|低血糖|頻尿/, nutrition: /悪心|食欲|嘔吐|味覚|口内炎|下痢/, fluid: /脱水|尿量|むくみ|浮腫|カリウム|ナトリウム|水分/,
      resp: /呼吸抑制|喘息|咳/, delirium: /せん妄|幻覚|眠気|意識/, sleep: /不眠|眠気/, circulation: /出血|血圧/, glucose: /低血糖|高血糖|血糖/, infection: /感染|白血球|好中球|発熱/,
      skin: /皮疹|発疹|出血斑|皮膚/, nausea: /悪心|嘔吐/, mobility: /ふらつき|めまい|筋力|ジスキネジア|眠気/, urine: /尿閉|排尿|頻尿/, knowledge: /./ };
    // How to help, and what to teach, when a restriction is ordered; which problems it belongs to
    const RC_RS = {
      'hip-posterior': { teach: /脱臼|可動性|移動/, prob: /脱臼|転倒|可動性|セルフケア|移動|活動|更衣|入浴|排泄/, how: '高めの椅子や補高便座を使い、股関節を90度以上曲げない・内側にひねらない', why: '股関節の後ろの支えが弱く、深く曲げたりひねったりすると脱臼しやすい' },
      'hip-anterior': { teach: /脱臼|可動性|移動/, prob: /脱臼|転倒|可動性|セルフケア|移動|活動|更衣/, how: '脚を後ろへ伸ばしながら外にひねらない', why: '股関節の前の支えが弱く、脚を後ろに伸ばして外にひねると脱臼しやすい' },
      'non-weight': { teach: /転倒|可動性|移動/, prob: /転倒|可動性|移動|活動|セルフケア|排泄|入浴/, how: '歩行器や杖を使い、患肢にかける体重が指示を超えない', why: '骨が固まるまで体重をかけると、骨折部がずれたり固定がゆるんだりする' },
      'traction': { teach: /可動性|安楽|疼痛/, prob: /可動性|褥瘡|皮膚|便秘|血栓|活動|セルフケア|安楽|疼痛/, how: '重りが床や寝具に触れず、牽引の方向がずれない', why: '骨折部の位置を保ち、痛みを抑えるために引っ張っている' },
      'bedrest': { teach: /可動性|活動|廃用/, prob: /可動性|活動|血栓|褥瘡|便秘|廃用|セルフケア/, how: '指示された安静の範囲を超えない', why: '出血や循環の変化を防ぎ、体の回復を待つ' },
      'fasting': { teach: /栄養|体液|脱水/, prob: /栄養|体液|脱水|口腔|摂取/, how: '口からは摂らず、口の乾きは含嗽や口腔ケアで和らげる', why: '治療のために腸を休ませ、動きが戻るのを待つ' },
      'fluid-salt': { teach: /体液|自己管理|知識|健康管理/, prob: /体液|心不全|自己管理|知識|栄養|浮腫|健康管理/, how: o => (/塩分|減塩/.test(o) && !/水分|飲水/.test(o) ? 'だし・酸味・香辛料で味付けを工夫し、食事の塩分量を一緒に確かめる' : '1日の飲水量を時間帯ごとに分けて配分し、飲んだ量を一緒に記録する'), why: '心臓や腎臓が水分や塩分を出しきれず、むくみや息切れが強まる' }
    };
    function rcItems(cp) { return (cp && cp.items || []).filter(i => i && !i.deleted && !i.aiSuggested && i.type !== 'unnecessary' && i.text && (i.type === 's' || i.type === 'o')); }
    function rcRecordText(cp) { return rcItems(cp).map(i => i.text).join('\n').normalize('NFKC'); }

    // Restrictions in force (the order as recorded, the general rule behind it)
    function rcRestrictions(cp) {
      if (typeof RS_RULES === 'undefined' || typeof rsOrder !== 'function') return [];
      const all = rcRecordText(cp);
      const out = [];
      RS_RULES.forEach(rule => {
        if (!rule.ctx.test(all) || (rule.not && rule.not.test(all)) || out.some(o => o.rule.id === rule.id)) return;
        const it = rcItems(cp).find(i => rule.re.test(String(i.text).normalize('NFKC')) && !/解除|終了|中止/.test(String(i.text)));
        const o = it && rsOrder(it.text, rule.re);
        if (o && o.order) out.push({ rule, order: o.order, why: o.why, item: it });
      });
      return out;
    }
    // Drugs in use (not routine infusions or antibiotics), with the needs they touch
    function rcDrugs(cp) {
      if (typeof findDrugsInText !== 'function') return [];
      const out = [];
      rcItems(cp).forEach(i => findDrugsInText(i.text).forEach(({ drug, term }) => {
        if (out.some(o => o.drug.id === drug.id) || !drug.watch || /輸液|補液|抗菌|セフェム|ペニシリン|局所麻酔/.test(drug.cls || '')) return;
        const seg = typeof txSeg === 'function' ? txSeg(i.text, new RegExp(term.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'))) : i.text;
        if (typeof txStatus === 'function' && txStatus(seg) !== 'inUse') return;
        out.push({ drug, item: i });
      }));
      return out;
    }
    // Recorded causes of a problem: the main path back to its root, and other recorded direct causes
    function rcCausesOf(cp, problem, ev) {
      if (typeof chConceptOf !== 'function') return { target: null, causes: [] };
      const target = chConceptOf(problem);
      if (!target) return { target: null, causes: [] };
      ev = ev || chEvidence(cp, {});
      const path = chBackward(target, ev).filter(k => k !== target);
      const edges = typeof CTX_CAUSES !== 'undefined' ? CTX_CAUSES : [];
      const direct = edges.filter(([x, y]) => y === target && ev.has(x) && x !== 'med' && !path.includes(x)).map(([x]) => x);
      return { target, causes: [...new Set([...path.slice().reverse(), ...direct])].filter(k => ev.has(k)), ev };
    }

    // Care plan lines from the reasoning structure. Each line names why it is there (the recorded cause, the drug, the order).
    function rcPlanLines(cp, plan, model = null) {
      const have = (model && model.op || []).join('\n').normalize('NFKC');
      const out = { op: [], tp: [], ep: [] };
      const problem = String(plan && plan.problem || '').normalize('NFKC');
      if (!problem) return out;
      
      const needs = new Set([...(plan.relatedNeeds || []), ...(typeof guessPlanNeeds === 'function' ? guessPlanNeeds(plan) : [])].map(Number));
      try {
        const target = chConceptOf(problem);
        const ev = target ? chEvidence(cp, {}) : null;
        // Only the recorded path back from the problem (nearest cause first); the problem itself must be in the record unless it is a risk
        if (target && (ev.has(target) || /リスク|おそれ|危険/.test(problem))) {
          const path = chBackward(target, ev).filter(k => k !== target && ev.has(k)).reverse();
          path.filter(k => RC_PLAN_PAIRS[k] && RC_PLAN_PAIRS[k].test(target) && !(RC_HAVE[`${k}>${target}`] || RC_HAVE[k] || /$^/).test(have)).map(k => ({ k, obs: (RC_OBS_PAIR[`${k}>${target}`] || '').replace(/（[^）]*）$/, '') || RC_OBS[k] })).filter(x => x.obs).slice(0, 2)
            .forEach(({ k, obs }) => out.op.push(`${obs}（${chNoun(k, ev)}が関わっているため）`));
        }
        const watchRe = target && RC_DRUG_WATCH[target];
        if (watchRe) {
          rcDrugs(cp).forEach(d => {
            if (out.op.length >= 3) return;
            const w = String(d.drug.watch).replace(/[（(][^）)]*[）)]/g, '').split(/[、。]/).map(x => x.trim()).filter(x => x && x.length <= 16 && watchRe.test(x)).slice(0, 3);
            if (w.length) out.op.push(`${w.join('・')}（${d.drug.name}（${d.drug.cls}）を使っているため）`);
          });
        }
      } catch (e) { /* chains are optional */ }
      rcRestrictions(cp).forEach(r => {
        const k = RC_RS[r.rule.id];
        if (!k || !k.prob.test(problem)) return;
        // The reason is taught in the plans the restriction mainly belongs to (decided by the problem alone, so regeneration is stable)
        const teachHere = k.teach.test(problem);
        // An action the order allows (「トイレ歩行のみ可」) is not one the restriction changes
        const allowed = ((r.order.match(/[(（]([^)）]{2,})(?:のみ)?可[)）]/) || [])[1] || '').slice(0, 3);
        const strip = a => String(a).replace(/[（(][^）)]*[）)]/g, '');
        const acts = Object.entries(r.rule.adl || {}).filter(([n]) => needs.has(Number(n))).map(([, a]) => strip(a)).filter(a => !allowed || !a.includes(allowed));
        const how = typeof k.how === 'function' ? k.how(r.order) : k.how;
        if (acts.length) out.tp.push(`${r.order}の指示を守れるよう、${acts.slice(0, 2).join('、')}は、${how}ように援助する`);
        if (teachHere) out.ep.push(`${r.order}が必要な理由（${k.why}）と、守れないときに起こること（${String(r.rule.risk).replace(/^守れないと/, '').replace(/。$/, '')}）を説明し、守る方法を自分の言葉で言ってもらう`);
      });
      return out;
    }
    // Merge into a plan model without repeating what it already says
    function rcMergePlan(model, add) {
      if (!model || !add) return model;
      const key = s => String(s || '').normalize('NFKC').replace(/[（(][^）)]*[）)]/g, '').replace(/[、。\s・]/g, '').slice(0, 10);
      ['op', 'tp', 'ep'].forEach(k => {
        const cur = [...(model[k] || [])];
        (add[k] || []).forEach(l => { const kk = key(l); if (!cur.some(c => key(c) === kk || String(c).includes(String(l).slice(0, 12)))) cur.push(l); });
        model[k] = cur;
      });
      return model;
    }

    // Self-check: only the items that apply to this patient and need. "kept" = the reasoning the engines produced is still in the final text.
    function rcSelfCheck(text, core, cp, needId, opts = {}) {
      const t = String(text || '').normalize('NFKC');
      const items = rcItems(cp).filter(i => (i.hendersonIds || []).includes(needId));
      const pre = items.some(i => /^入院前|^術前/.test(String(i.timestamp || '')) || /入院前|術前|以前は|もともと/.test(String(i.text)));
      const kept = list => (list || []).some(s => { const x = String(s).replace(/[⁢-⁤]/g, '').normalize('NFKC'); return t.includes(x.slice(0, 14)) || t.includes(x.slice(-14)); });
      const sents = t.split(/(?<=。)/).filter(Boolean);
      const C = [
        ['cite', '判断の根拠に記録の番号（S-n・O-n）が付いている', items.length > 0, /[SO]-\d+/.test(t)],
        ['audit', '引用と記録の内容が食い違っていない', true, !(Number(opts.auditIssues) > 0)],
        ['so', '本人の言葉（S）と観察・測定（O）の両方を使っている', items.some(i => i.type === 's') && items.some(i => i.type === 'o'), /S-\d+/.test(t) && /O-\d+/.test(t)],
        ['pre', '入院前（術前）と今を比べている', pre, /入院前|術前|以前は|もともと/.test(t)],
        ['calc', '計算できる値（BMI・摂取量・尿量・出納など）を計算して使っている', !!(core && core.calc.length), kept(core && core.calc)],
        ['cause', '今の状態に至った原因（原因の原因）を書いている', !!(core && core.chain.length), kept(core && core.chain.map(c => c.text))],
        ['multi', '原因を一つに絞らず、記録にある複数の原因を挙げている', !!(core && core.chain.some(c => /あわせて、/.test(c.text))), /あわせて、/.test(t)],
        ['counter', '判断に反する記録（反証）を踏まえている', !!(core && Object.keys(core.counters).length), /ただし|一方で|言い切れない/.test(t)],
        ['treat', '治療・薬・麻酔の影響を書いている', !!(core && core.treat.length), kept(core && core.treat)],
        ['restrict', '治療上の制限の理由と、制限で変わる動作を書いている', !!(core && core.restrict.length), kept(core && core.restrict)],
        ['voice', '本人の言葉の意味を、背景と合わせて読んでいる', !!(core && core.voice.length), kept(core && core.voice)],
        ['home', '入院前の生活の場と今の体を比べ、退院後の危険を書いている', !!(core && core.home), kept(core && core.home ? [core.home] : [])],
        ['risk', '今後起こりうることを「おそれ・可能性」として書いている（事実と分けている）', !!(core && core.problems.length), /おそれ|可能性/.test(t)],
        ['conclude', '結論（よって、…）がある', !!(core && core.problems.length), /よって、/.test(t)],
        ['care', '看護の方向（…必要がある）につなげている', !!(core && core.problems.length), /必要がある|要点になる|援助/.test(t)],
        ['missing', '判断に必要で記録にない情報を挙げている', !!(core && core.missing), /記録にない|記録がない|確認する/.test(t)],
        ['infer', '推論だけで状態を確定していない（推論は「考える・可能性」で書く）', !!(core && core.chain.length), !/つながっている。|原因である。/.test(t)],
        ['absent', '「ない」と「記録がない」を分けている', true, !(Number(opts.auditIssues) > 0) && !/記録のない「なし」/.test(t)],
        ['list', '記録を並べるだけになっていない（解釈がついている）', items.length > 2, (typeof cvQualityScore2 === 'function' ? cvQualityScore2(t).listRatio : 0) <= 0.5],
        ['length', '長すぎない（30文以内）', true, sents.length <= 30]
      ];
      const list = C.filter(c => c[2]).map(([key, label, , ok]) => ({ key, label, ok: !!ok }));
      return { items: list, applicable: list.length, passed: list.filter(x => x.ok).length, failed: list.filter(x => !x.ok).map(x => x.key) };
    }

if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, { RC_OBS, RC_RS, rcRestrictions, rcDrugs, rcCausesOf, rcPlanLines, rcMergePlan, rcSelfCheck });
