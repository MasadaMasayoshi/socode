    // ---- v.324 One reasoning structure for the assessment, the nursing problems and the care plan; a self-check of the text ----
    // The reasoning engines (calculation, causal chains, treatment and drugs, restrictions, the patient's words) are read once into
    // one structure. The focused assessment writes it as text; the care plan takes its observations (OP) from the recorded causes
    // and the drugs in use, its help (TP) from the actions a restriction changes, and its teaching (EP) from why the restriction is set.
    // The self-check lists only the items that apply to this patient and need, and checks that the final text still carries them.

    (window.APP_FILE_VERSIONS = window.APP_FILE_VERSIONS || {})['31'] = 'v.337'; // Version stamp (scripts/stamp-version.js)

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
    // The mechanism of a cause → problem pair, as a noun phrase for a relation-map box (general knowledge)
    const RC_MECH = {
      'pain>nutrition': '痛みによる食事量の低下', 'pain>mobility': '痛みによる動作の制限', 'pain>sleep': '痛みによる睡眠の妨げ', 'pain>selfcare': '痛みによる身の回りの動作のしにくさ',
      'pain>resp': '痛みによる深呼吸・咳の抑制', 'pain>fall': '痛みによる動作の不安定さ', 'nutrition>infection': '栄養の不足による抵抗力の低下', 'nutrition>mobility': '栄養の不足による筋力・体力の低下',
      'nutrition>skin': '栄養の不足による皮膚の弱まり', 'nutrition>leak': '栄養の不足による創の治りにくさ', 'nausea>nutrition': '吐き気による食事量の低下', 'swallow>nutrition': '飲み込みにくさによる食事量の低下',
      'neuro>swallow': '神経の障害による飲み込む機能の低下', 'neuro>fall': '神経の障害による動作・判断の不安定さ', 'neuro>mobility': '神経の障害による運動の障害', 'neuro>skin': '神経の障害による自力での体位変換の困難',
      'resp>sleep': '息苦しさによる睡眠の妨げ', 'resp>mobility': '息苦しさによる動ける量の低下', 'immobility>vte': '安静による下肢の血流の停滞', 'immobility>skin': '安静による同じ部位の圧迫',
      'immobility>bowel': '安静による腸の動きの低下', 'immobility>resp': '安静による肺のふくらみにくさ', 'immobility>mobility': '安静による筋力の低下', 'sleep>delirium': '睡眠の妨げによる昼夜のリズムの乱れ',
      'sleep>fall': '眠気による転びやすさ', 'med>fall': '薬の作用によるふらつき・眠気', 'med>bowel': '薬の作用による腸の動きの低下', 'med>delirium': '薬の作用による意識の乱れやすさ',
      'fluid>fall': '体液の偏りによるふらつき', 'fluid>delirium': '体液の偏りによる意識の乱れやすさ', 'fluid>circulation': '体液の偏りによる血圧・脈の変化', 'surgery>bowel': '麻酔と手術による腸の動きの低下',
      'surgery>resp': '麻酔と手術による痰の出しにくさ', 'surgery>pain': '手術による組織の損傷', 'drain>infection': '管を伝った細菌の侵入', 'glucose>infection': '高血糖による抵抗力の低下', 'glucose>leak': '高血糖による創の治りにくさ'
    };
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
        ['multi', '原因を一つに絞らず、記録にある複数の原因を挙げている', !!(core && core.chain.some(c => /あわせて、/.test(c.text))), /あわせて、|が重なって関わっている/.test(t)],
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

    // v.329: the relation map shows the recorded causes the reasoning found. For each nursing problem, a recorded cause on the
    // causal path (or a direct cause from the general pair table) that no box upstream of the problem shows yet is joined to it:
    // an existing box that shows the cause is reused; otherwise a box is made from the record (with its card).
    function rcMapCauses(map, cp) {
      if (!map || !Array.isArray(map.nodes) || typeof chEvidence !== 'function' || typeof edConcepts !== 'function') return 0;
      const ev = chEvidence(cp, {});
      const edges = typeof CTX_CAUSES !== 'undefined' ? CTX_CAUSES : [];
      const byId = new Map(map.nodes.map(n => [n.id, n]));
      const RECORD_TYPES = new Set(['symptom', 'vital', 'lab', 'disease', 'treatment', 'patient_fact', 'medication']);
      const newId = pre => (typeof rmNewId === 'function' ? rmNewId(pre) : `${pre}_${Math.random().toString(36).slice(2, 10)}`);
      const typeOf = (k, text) => (k === 'age' ? 'patient_fact' : k === 'neuro' || /^u:/.test(k) ? 'disease' : k === 'surgery' ? 'treatment' : /\d\s*(?:g\/dL|mg\/dL|mEq|mmol|U\/L)/.test(text) ? 'lab' : 'symptom');
      const itemById = new Map(rcItems(cp).map(i => [String(i.id), i]));
      const needsOf = e => { const i = e && itemById.get(String(e.id)); return i ? (i.hendersonIds || []) : []; };
      let added = 0;
      map.nodes.filter(n => n.type === 'nursing_problem').forEach(p => {
        const target = chConceptOf(p.label);
        if (!target) return;
        const up = new Set([p.id]), st = [p.id];
        while (st.length) { const id = st.pop(); map.edges.forEach(e => { if (e.target === id && !up.has(e.source)) { up.add(e.source); st.push(e.source); } }); }
        const shown = new Set([...up].flatMap(id => { const n = byId.get(id); return n && n.id !== p.id ? [...edConcepts(n.label, true)] : []; }));
        const path = chBackward(target, ev).filter(k => k !== target);
        const direct = edges.filter(([x, y]) => y === target && x !== 'med').map(([x]) => x);
        const want = [...new Set([...path.slice().reverse(), ...direct])]
          .filter(k => ev.has(k) && !shown.has(k) && RC_PLAN_PAIRS[k] && RC_PLAN_PAIRS[k].test(target))
          // v.336: pain that the record ties to coughing or breathing (chest pain on coughing) is not shown as the cause of eating less,
          // unless the record itself is among the eating records
          .filter(k => !(k === 'pain' && target === 'nutrition') || needsOf(ev.get(k)).includes(2) || !/咳|せき|呼吸|深呼吸|息を吸/.test(String(ev.get(k).clause || ev.get(k).text || '')))
          .slice(0, 2);
        want.forEach(k => {
          const e0 = ev.get(k);
          // Reuse only a box made from the same record that shows this cause (not an instruction or an evaluation by staff)
          let src = map.nodes.find(n => RECORD_TYPES.has(n.type) && (n.itemIds || []).map(String).includes(String(e0.id)) && (typeof CH_EV !== 'undefined' && CH_EV[k] ? CH_EV[k].test(String(n.label).normalize('NFKC')) : edConcepts(n.label, true).has(k)) && !/指導|説明|評価|看護師より|予定/.test(n.label));
          if (!src && typeOf(k, e0.text) === 'lab') return; // values are evidence, not a cause box of their own
          if (!src) {
            const label = String(e0.text).replace(/^「|」$/g, '').slice(0, 40);
            src = { id: newId('n'), type: typeOf(k, e0.text), label: /^「/.test(e0.text) ? `「${label}」` : label, evidence: String(e0.clause || e0.text).slice(0, 200), source: 'record', observed: true, epistemicStatus: 'observed', origin: 'reasoning', priority: 0, itemIds: [e0.id] };
            map.nodes.push(src); byId.set(src.id, src);
          }
          if (['lab', 'vital'].includes(src.type)) return; // values are evidence attached to their box, not a cause box of their own
          // An observation that is already shown as the sign of a mechanism (痰の貯留 → 湿性咳嗽) is not itself a cause:
          // the mechanism behind it is what acts on the problem
          if (src.type === 'symptom') { const behind = map.edges.filter(e => e.target === src.id).map(e => byId.get(e.source)).find(n => n && n.type === 'pathophysiology'); if (behind) src = behind; }
          // The map's rule: a problem grows out of a flow (mechanism → problem), not straight from an observation box.
          // The cause joins the mechanism just before the problem; only a box that is itself inside a flow joins the problem.
          const mech = map.edges.filter(e => e.target === p.id).map(e => byId.get(e.source)).filter(n => n && n.type === 'pathophysiology');
          const cOf = n => edConcepts(n.label, true);
          const root = ['disease', 'treatment', 'patient_fact'].includes(src.type);
          // the mechanism that names this cause; else one that names only the problem; a disease or treatment may drive any mechanism of the problem
          const fit = mech.find(n => cOf(n).has(k)) || mech.find(n => { const c = cOf(n); return c.has(target) && [...c].every(x => x === target); }) || (root ? mech.find(n => n.origin !== 'reasoning') : null);
          let to = fit || (map.edges.some(e => e.target === src.id) ? p : null);
          if (!to) {
            // No mechanism yet: add the general mechanism of this pair (「痛みによる栄養の不足」) between the record and the problem
            const label = RC_MECH[`${k}>${target}`] || `${chNoun(k, ev)}による${chNoun(target, ev)}`;
            let m = map.nodes.find(n => n.type === 'pathophysiology' && n.label === label);
            if (!m) {
              m = { id: newId('n'), type: 'pathophysiology', label, evidence: '', observed: true, source: 'knowledge', priority: 0, itemIds: [], origin: 'reasoning', epistemicStatus: 'inferred', certainty: 'uncertain', sourceRefs: [] };
              map.nodes.push(m); byId.set(m.id, m);
              map.edges.push({ id: newId('e'), source: m.id, target: p.id, relation: 'contributes_to', predicted: false, origin: 'reasoning', evidence: `一般的な知識：${chNoun(k, ev)}は${chNoun(target, ev)}につながりやすい` });
            }
            to = m;
          }
          if (!to || src.id === to.id) return;
          if (map.edges.some(e => e.source === src.id && (e.target === to.id || e.target === p.id))) return;
          map.edges.push({ id: newId('e'), source: src.id, target: to.id, relation: ['lab', 'vital'].includes(src.type) ? 'supports' : 'contributes_to', predicted: false, origin: 'reasoning', evidence: `記録にある${chNoun(k, ev)}が、この問題に関わる（一般的な知識：${chNoun(k, ev)}は${chNoun(target, ev)}につながりやすい）` });
          added++;
        });
      });
      return added;
    }

    // v.335: one problem, several recorded causes. For the main state of a need (eating less, sleeping badly, moving less), every
    // recorded finding that is a known contributor is gathered into one sentence with its record, instead of explaining the state
    // by a single cause. General knowledge of contributors per state; the record decides which are present.
    const MC_TARGETS = [
      { need: 2, state: /(?:主食|副食|全体|食事|昼食|朝食|夕食)[^。、]{0,6}(?:[0-7]割|半量|半分)|摂取量[^。、]{0,6}(?:低下|減)|食欲(?:不振|低下|がない)/, noun: '食事の摂取量の低下',
        causes: [['食事中の疲れ', /疲労|疲れ|摂取速度[^。、]{0,4}低下/], ['左側に置かれた食べ物の見落とし', /左(?:側|の)[^。、]{0,12}(?:残す|気付きにく|気づきにく|見落と)/],
          ['飲み込みにくさ（むせ）', /むせ|飲み込みにく|嚥下[^。、]{0,6}(?:困難|遅れ)/], ['痛み', /(?:口|喉|のど|胸|腹|創)[^。、]{0,6}痛|疼痛のため/],
          ['吐き気', /悪心|嘔気|吐き気|嘔吐/], ['口の中の痛みや乾き', /口内炎|口腔[^。、]{0,6}(?:びらん|乾燥|痛)/], ['息苦しさ', /息切れ|呼吸困難|息苦し/],
          ['味やにおいのつらさ', /味がしない|においがつらい|味が合わない/]] },
      { need: 5, state: /眠れ(?:ない|なかった|ず)|中途覚醒|夜間[^。、]{0,6}覚醒|不眠|寝つけ/, noun: '睡眠の妨げ',
        causes: [['痛み', /痛(?:い|み|く)|疼痛/], ['咳や息苦しさ', /咳|息苦し|呼吸困難|喘鳴/], ['夜間の排尿', /(?:夜間|夜中|[0-5]時)[^。、]{0,8}(?:排尿|トイレ|尿意)/],
          ['不安', /不安|心配|怖/], ['かゆみ', /かゆ|掻痒/], ['日中の活動の少なさ', /日中[^。、]{0,8}(?:臥床|寝て|うとうと)/]] },
      { need: 4, state: /歩行[^。、]{0,6}(?:困難|できない)|介助を要|移乗[^。、]{0,8}介助|離床[^。、]{0,6}(?:進まない|できない)|膝折れ/, noun: '動ける範囲の制限',
        causes: [['麻痺', /麻痺/], ['痛み', /痛(?:い|み|く)|疼痛/], ['動くことへの不安・恐怖', /怖|不安/], ['治療上の制限', /安静|免荷|禁止|牽引/],
          ['疲れやすさ', /疲労|疲れ/], ['ふらつき', /ふらつ|めまい/], ['息切れ', /息切れ|息苦し/]] }
    ];
    function rcMultiCause(cp, needId, labels = {}) {
      const t = MC_TARGETS.find(x => x.need === needId);
      if (!t) return '';
      const items = rcItems(cp).filter(i => !/^入院前|^術前/.test(String(i.timestamp || '')));
      const mine = items.filter(i => (i.hendersonIds || []).includes(needId));
      const L = i => (labels[i.id] ? `（${labels[i.id]}）` : '');
      const sentOf = (i, re) => String(i.text).normalize('NFKC').split(/[。\n]/).find(x => re.test(x) && !/(?:なし|ない|みられない|認めない)(?:[、。]|$)/.test(x.slice(x.search(re)))) || '';
      const want = typeof AP_NEED_CONCEPTS !== 'undefined' && AP_NEED_CONCEPTS[needId] ? new Set(AP_NEED_CONCEPTS[needId]) : null;
      // a remark counts for this need only when it is about this need (「飲み込みにくい。疲れる」 is eating, not walking)
      const fitsNeed = i => i.type !== 's' || !want || typeof edConcepts !== 'function' || [...edConcepts((String(i.text).match(/「[^」]*」/g) || [String(i.text)]).join(''), true)].some(k => want.has(k));
      // the comma-separated part of the sentence that names the finding (not the whole sentence)
      const segOf = (x, re) => { const m = x.match(re); if (!m) return x; const st0 = x.lastIndexOf('、', m.index) + 1; let en = x.indexOf('、', m.index + m[0].length); if (en < 0) en = x.length; let seg = x.slice(st0, en); if (seg.replace(/[^一-龠ぁ-んァ-ヶ\d]/g, '').length < 6 && st0 > 0) seg = x.slice(x.lastIndexOf('、', st0 - 2) + 1, en); const nx = en < x.length ? x.slice(en + 1).split('、')[0] : ''; if (nx && re.test(nx) && nx.length <= 12) seg += `、${nx}`; return seg; };
      const now = mine.filter(i => !/^入院時|^入院日|^入院当日/.test(String(i.timestamp || '')));
      const st = now.find(i => i.type === 'o' && sentOf(i, t.state)) || now.find(i => sentOf(i, t.state));
      if (!st) return '';
      const clip = (x, n) => { let y = String(x).replace(/^[^:：「」、。\d]{1,8}\s*[:：]\s*/, '').replace(/^本人\s*[:：]\s*/, '').trim(); if (y.length > n) y = y.slice(0, n).replace(/[、\s][^、\s]*$/, ''); return y; };
      const found = [];
      t.causes.forEach(([name, re]) => {
        const it = mine.find(i => sentOf(i, re) && fitsNeed(i)); // only what is recorded for this need
        if (it && !found.some(f => f.name === name)) found.push({ name, it });
      });
      if (found.length < 2) return '';
      const stText = clip(segOf(sentOf(st, t.state), t.state), 26);
      const parts = found.slice(0, 4).map(f => `${f.name}${L(f.it)}`);
      let out = st.type === 's' ? `本人が「${stText.replace(/^「|」$/g, '')}」${L(st)}と話している${t.noun}には、${parts.join('、')}が重なっていると考える。` : `${stText}${L(st)}という${t.noun}には、${parts.join('、')}が重なっていると考える。`;
      // The patient's own words about one of these causes are quoted once
      const q = found.find(f => f.it.type === 's' && /「[^」]+」/.test(f.it.text)) || null;
      const qi = q ? q.it : mine.find(i => i.type === 's' && fitsNeed(i) && t.causes.some(([, re]) => re.test(i.text)) && /「[^」]+」/.test(i.text));
      if (qi) { const qq = String(qi.text).match(/「[^」]{2,40}」/); if (qq) out += `本人も${qq[0]}${L(qi)}と話しており、そのつらさを感じている。`; }
      return out;
    }
    // v.336: the same "one state, several causes" reading for every need and problem, from the general concept graph
    // (CTX_CAUSES: which conditions lead to which) and the record evidence (chEvidence). The table above adds everyday
    // contributors the graph does not name (fatigue, neglect). A cause counts when its record belongs to this need, or is an
    // observation (not a remark) — a remark about another need is not read into this one.
    // pairs in the general graph too loose to name as a cause of this patient's state
    const RC_WEAK = new Set(['skin>anxiety', 'nausea>anxiety', 'skin>fall']);
    function rcMultiCauseGeneral(cp, needId, problems, labels = {}) {
      if (typeof chEvidence !== 'function' || typeof CTX_CAUSES === 'undefined') return [];
      const ev = chEvidence(cp, labels);
      const itemsById = new Map(rcItems(cp).map(i => [String(i.id), i]));
      const mine = id => { const i = itemsById.get(String(id)); return i && (i.hendersonIds || []).includes(needId); };
      const usable = e => { const i = itemsById.get(String(e.id)); return !!i && (mine(e.id) || i.type === 'o'); };
      const L = e => (labels[e.id] ? `（${labels[e.id]}）` : '');
      const clip = t => { let x = String(t || ''); if (/^「/.test(x) && x.length > 24) return `${x.slice(0, 22).replace(/[、。\s]+$/, '')}…」`; if (x.length > 24) x = x.slice(0, 24).replace(/[、・\s][^、・\s]*$/, ''); return x; };
      const out = [];
      const targets = [...new Set((problems || []).map(p => (typeof chConceptOf === 'function' ? chConceptOf(p.problem || p.name || p) : null)).filter(Boolean))];
      targets.forEach(target => {
        const st = ev.get(target);
        if (!st || !mine(st.id)) return; // the state itself must be recorded in this need
        const causes = CTX_CAUSES.filter(([x, y]) => y === target && x !== target && x !== 'med' && !RC_WEAK.has(`${x}>${y}`) && ev.has(x) && usable(ev.get(x)))
          .map(([x]) => x).filter((x, k, a) => a.indexOf(x) === k)
          .filter((x, k, a) => a.findIndex(y => ev.get(y).text === ev.get(x).text) === k); // one record names one cause
        if (causes.length < 2) return;
        const parts = causes.slice(0, 4).map(x => `${chNoun(x, ev)}（${clip(ev.get(x).text)}）${L(ev.get(x))}`);
        out.push(`${chNoun(target, ev)}（${clip(st.text)}）${L(st)}には、${parts.join('、')}が重なって関わっていると考える。`);
      });
      return out;
    }

    // v.335: eating broken into its actions (taking food to the mouth, seeing the whole tray, swallowing, keeping on to the end,
    // noticing food left at the mouth, preparing the meal). What is kept and what is hard, each with its record.
    const EAT_PARTS = [
      ['食べ物を口へ運ぶこと', /自力摂取|自分で(?:食|摂)|スプーン|箸を使/, /食事介助|摂取介助|全介助/],
      ['トレー全体を見渡すこと', null, /左(?:側|の)[^。、]{0,12}(?:残す|気付きにく|気づきにく|見落と)|右(?:側|の)[^。、]{0,12}(?:残す|見落と)/],
      ['飲み込むこと', /むせ(?:なし|込みなし)|嚥下(?:良好|問題な)/, /むせ|飲み込みにく|嚥下[^。、]{0,6}(?:困難|遅れ)/],
      ['最後まで食べ続けること', null, /疲労|疲れ|摂取速度[^。、]{0,4}低下|途中で[^。、]{0,6}(?:休|やめ)/],
      ['口のまわりの食べ残しに気付くこと', null, /(?:口角|口腔内|口の中|口の周)[^。、]{0,10}(?:残渣|食物|食べかす)[^。]{0,16}(?:気付いていない|気付かない|気づいていない)/],
      ['食事の準備（ふたを開ける・切り分ける）', /(?:ふた|蓋|容器)[^。、]{0,6}(?:開け|あけ)[^。、]{0,4}(?:られ|る)|切り分け[^。、]{0,4}(?:られ|る)/, /(?:ふた|蓋|容器)[^。、]{0,6}(?:開けられない|介助)|切り分け[^。、]{0,4}介助/]
    ];
    function rcEatingParts(cp, labels = {}) {
      const items = rcItems(cp).filter(i => (i.hendersonIds || []).includes(2) && !/^入院前|^術前/.test(String(i.timestamp || '')));
      const L = i => (labels[i.id] ? `（${labels[i.id]}）` : '');
      const ok = [], ng = [], none = [];
      EAT_PARTS.forEach(([name, okRe, ngRe]) => {
        const bad = ngRe && items.find(i => ngRe.test(String(i.text).normalize('NFKC')));
        const good = okRe && items.find(i => okRe.test(String(i.text).normalize('NFKC')));
        if (bad) ng.push(`${name}${L(bad)}`); else if (good) ok.push(`${name}${L(good)}`); else none.push(name);
      });
      if (!ng.length || ok.length + ng.length < 3) return '';
      return `食事の動作に分けてみると、${ok.length ? `${ok.join('、')}はできているが、` : ''}${ng.join('、')}に難しさがある。${none.length ? `${none.slice(0, 2).join('・')}の記録はなく、確かめる必要がある。` : ''}`;
    }

    // v.337: what the patient can and cannot do, for the needs that are not daily-living actions (general knowledge, after the
    // Henderson collection items and the FIM steps). Each part: [name, record words showing it is kept, record words showing it is hard].
    // A hard cue followed by a denial (「息切れなし」) does not count.
    const FUNC_PARTS = {
      1: [['深呼吸をすること', /深呼吸(?:が)?(?:でき|十分)|トライボール[^。]{0,12}(?:でき|上が)/, /深呼吸[^。、]{0,6}(?:できな|しにく|浅)|呼吸が浅い|十分に(?:吸え|吐け)ない/],
          ['咳をして痰を出すこと', /自力(?:で)?(?:の)?(?:排痰|喀出)|痰を(?:自分で)?(?:出せ|出して)いる|喀出(?:良好|可能)/, /痰[^。、]{0,12}(?:出せない|出しにく|うまく出せ|切れにく)|喀出(?:困難|不良|が難し)|(?:痰の|口腔内|気管)吸引/],
          ['横になって楽に呼吸すること', /臥位[^。、]{0,6}(?:でも)?(?:苦痛なく|楽)/, /横になると[^。]{0,10}(?:苦し|息がしにく|息苦し)|起座呼吸|臥位[^。、]{0,6}(?:で)?(?:苦し|息苦し)/],
          ['動いても息が続くこと', /(?:歩行|動作|労作)[^。、]{0,10}(?:息切れ|呼吸困難)(?:は)?(?:なし|ない|みられない)/, /労作時[^。、]{0,6}(?:息切れ|呼吸困難|SpO2)|動く(?:と|たび)[^。、]{0,8}(?:息切れ|息が切れ|苦し)|(?:歩行|歩く|歩いた)[^。]{0,14}(?:息切れ|SpO2[^。、]{0,6}(?:低下|\d{2}\s*%まで))|(?:着替え|会話)[^。、]{0,8}(?:だけ)?で(?:も)?息が切れ/],
          ['酸素なしで保つこと', /室内気で(?:の)?\s*SpO2\s*(?:9[4-9]|100)|酸素(?:投与)?(?:は)?(?:中止|終了|off|オフ)/i, /室内気で(?:の)?\s*SpO2\s*(?:[5-8]\d|9[0-3])(?!\d)|酸素[^。、]{0,4}(?:投与|吸入|開始)|\d\s*L\/分/]],
      5: [['寝つくこと', /入眠(?:良好|でき|スムーズ)|すぐに眠れ/, /寝つけ|入眠困難|寝ようとすると[^。]{0,10}(?:眠れ|出て)|なかなか眠れ/],
          ['朝まで眠り続けること', /熟睡|朝まで(?:眠|寝)|中途覚醒(?:なし|はない)/, /中途覚醒|(?:夜間|夜中)[^。、]{0,8}(?:覚醒|目が覚め|起きて)|\d時[^。、]{0,10}覚醒|何度も目が覚め/],
          ['休んだ感じを得ること', /すっきり(?:と)?(?:起き|目覚め)|よく眠れ|熟眠感(?:あり|がある)/, /寝た気がしない|熟眠感(?:が)?(?:ない|なし)|日中[^。、]{0,8}(?:うとうと|傾眠|眠気)/]],
      9: [['危険に気づくこと', /危険(?:を)?理解|(?:転倒|転ば)[^。、]{0,8}(?:気を付け|注意して)/, /危険(?:の)?(?:認識|理解)(?:が)?(?:ない|乏し|不十分)|自己抜去|(?:制止|説明)[^。、]{0,8}(?:聞かず|守れず)/],
          ['助けを呼ぶこと', /ナースコール[^。、]{0,8}(?:押せ|押して|使用でき|使え(?:る|て))/, /ナースコール[^。、]{0,10}(?:押さず|押さない|使わ|使用せず|使用しない)/],
          ['ふらつかずに動くこと', /歩行(?:は)?(?:安定|しっかり)|ふらつき(?:は)?(?:なし|ない|みられない)/, /ふらつ|つまず|よろけ|転倒(?:した|しそう)/]],
      10: [['話を理解すること', /理解(?:は)?(?:良好|でき|して)|指示(?:に従え|が入る)|質問に(?:適切に)?(?:答え|返答)/, /理解(?:が)?(?:困難|できない|難し)|指示が入らない|つじつまが合わない|話がかみ合わ/],
          ['思いや必要を言葉にすること', /(?:訴え|伝え)られ|自分から[^。、]{0,6}話|希望を(?:伝え|話)/, /構音障害|言葉が出(?:ない|にく)|失語|発語(?:が)?(?:少な|乏し|ない)|表出(?:が)?(?:少な|乏し)|話したがらない/],
          ['聞くこと・見ること', /聴力(?:は)?(?:問題な|良好)|補聴器[^。、]{0,6}(?:で|使用し)[^。、]{0,8}(?:会話|聞こえ)/, /難聴|聞こえ(?:にく|が悪)|視力(?:の)?低下|見えにく/]],
      14: [['説明を理解すること', /理解(?:は)?(?:良好|できて|している)|説明[^。、]{0,10}(?:復唱|言い直せ)/, /わから(?:ない|なく)|分から(?:ない|なく)|理解(?:が)?(?:不十分|不足|できていない)|覚えられ(?:ない|な)|頭に入らない/],
          ['手技を自分で行うこと', /手技(?:は)?(?:自立|確実|でき)|自分で(?:測定|注射|交換|管理)(?:でき|して)/, /手技[^。、]{0,8}(?:不十分|できない|戸惑|誤り|不確実)|うまく(?:できない|吸えない|上げられない)|(?:注射|測定)[^。、]{0,8}(?:できない|間違)/],
          ['生活に取り入れて続けること', /自宅でも続け|毎日(?:実施|行って|続け)|自己管理(?:が)?(?:でき|良好)/, /自己中断|続けられ(?:ない|な)|面倒|守れていない|(?:内服|服薬)[^。、]{0,8}(?:忘れ|不規則)/]]
    };
    const RC_DENIED = /^[^。、]{0,4}(?:なし|なく|ない|認めず|みられず|見られず|消失)/;
    function rcFuncParts(cp, needId, labels = {}) {
      const parts = FUNC_PARTS[needId];
      if (!parts) return '';
      const items = rcItems(cp).filter(i => (i.hendersonIds || []).includes(needId) && !/^入院前|^術前/.test(String(i.timestamp || '')));
      const L = i => (labels[i.id] ? `（${labels[i.id]}）` : '');
      const hits = (re, i) => { const t = String(i.text).normalize('NFKC'); const m = t.match(re); return !!m; };
      const hard = (re, i) => { const t = String(i.text).normalize('NFKC'); const g = new RegExp(re.source, re.flags.replace('g', '') + 'g'); let m; while ((m = g.exec(t))) { if (/(?:ない|ず|にく|困難|不良|低下|浅い)$/.test(m[0]) || !RC_DENIED.test(t.slice(m.index + m[0].length))) return true; if (!m[0].length) g.lastIndex++; } return false; };
      const ok = [], ng = [], none = [];
      parts.forEach(([name, okRe, ngRe]) => {
        // the latest record decides (a later 「眠れた」 after an earlier 「眠れない」)
        const rev = items.slice().reverse();
        const k = rev.findIndex(i => hard(ngRe, i) || hits(okRe, i));
        if (k < 0) { none.push(name); return; }
        const i = rev[k];
        if (hard(ngRe, i)) ng.push(`${name}${L(i)}`); else ok.push(`${name}${L(i)}`);
      });
      if (!ng.length || ok.length + ng.length < 2) return '';
      return `${typeof focusNeedName === 'function' ? focusNeedName(needId) : 'この欲求'}を働きに分けてみると、${ok.length ? `${ok.join('、')}はできているが、` : ''}${ng.join('、')}に難しさがある。${none.length ? `${none.slice(0, 2).join('・')}の記録はなく、確かめる必要がある。` : ''}`;
    }

    // v.337: why a need is not met, in Henderson's three sources of independence — strength (体力), will (意思力) and knowledge (知識).
    // The recorded factors of this need are sorted into the three, and each kind calls for its own help: strength is made up for,
    // will is supported by hearing the patient's thoughts, knowledge is given by explanation and practice. Said only when two or
    // more kinds are recorded (one kind is already said by the reasoning above).
    const RC_THREE = [
      ['体力', [[/痛(?:み|い|く|む)|疼痛|創痛/, '痛み'], [/息切れ|息苦し|呼吸困難|息が切れ/, '息苦しさ'], [/倦怠|だるさ|だるい|疲れ(?:やす|る|た)|疲労/, '疲れやすさ'], [/筋力(?:の)?低下|力が入らない/, '筋力の低下'], [/麻痺/, '麻痺'], [/ふらつ/, 'ふらつき'], [/発熱|\b3[89](?:\.\d)?\s*°?C/, '発熱'], [/悪心|嘔気|吐き気|嘔吐/, '吐き気'], [/浮腫|むくみ/, 'むくみ'], [/安静(?!時)|ベッド上|床上|免荷|牽引/, '治療上の安静']],
        'できない部分を補い体力に合わせて少しずつ広げること'],
      ['意思力', [[/不安|怖い|こわい|恐怖|心配(?!(?:しないで|いらない|ない))/, '不安や恐怖'], [/遠慮|迷惑|申し訳|世話になりたくない/, '人に頼ることへの遠慮'], [/意欲(?:の)?低下|やる気が(?:出ない|ない)|面倒/, '意欲の低下'], [/拒否|したくない|いい(?:です)?」|しんどいからいい/, '気が進まないこと'], [/恥ずかし|見られたくない|人目/, '人目を気にする気持ち'], [/情けない|落ち込|悔し|みじめ/, '落ち込み']],
        '思いを聴き本人が取り組める形を一緒に考えること'],
      ['知識', [[/わから(?:ない|なく)|分から(?:ない|なく)|知らな|どうすれば|教えて|知りたい/, '分からないこと'], [/理解(?:が)?(?:不十分|不足|できていない|困難)/, '理解の不足'], [/覚えられ(?:ない|な)|頭に入らない/, '覚えることの難しさ'], [/認知症|もの忘れ|物忘れ|見当識/, '認知機能の低下']],
        '分かるように説明し練習の機会をつくること']
    ];
    function rcThreeSources(cp, needId, labels = {}, unmet = true) {
      const items = rcItems(cp).filter(i => (i.hendersonIds || []).includes(needId) && !/^入院前|^術前/.test(String(i.timestamp || '')));
      const L = i => (labels[i.id] ? `（${labels[i.id]}）` : '');
      const found = RC_THREE.map(([kind, words, help]) => {
        const got = [];
        words.forEach(([re, noun]) => {
          if (got.length >= 2) return;
          const i = items.slice().reverse().find(x => { const t = String(x.text).normalize('NFKC'); const m = t.match(re); return m && (/(?:ない|なく|ず)$/.test(m[0]) || !RC_DENIED.test(t.slice(m.index + m[0].length))); });
          if (i) got.push(`${noun}${L(i)}`);
        });
        return { kind, got, help };
      }).filter(x => x.got.length);
      if (found.length < 2) return [];
      return [`${unmet ? '満たされていない背景' : '今ある問題の背景'}を体力・意思力・知識に分けると、${found.map(x => `${x.kind}の面では${x.got.join('・')}`).join('、')}が関わっており、援助として${found.map(x => x.help).join('、')}が必要である。`];
    }

if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, { FUNC_PARTS, rcFuncParts, RC_THREE, rcThreeSources, MC_TARGETS, rcMultiCause, rcMultiCauseGeneral, rcEatingParts, RC_MECH, RC_OBS, RC_RS, RC_PLAN_PAIRS, rcMapCauses, rcRestrictions, rcDrugs, rcCausesOf, rcPlanLines, rcMergePlan, rcSelfCheck });
