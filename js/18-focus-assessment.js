// 重点アセスメント：欲求ごとに、S・O（入院前／入院後）→ 情報の分析・解釈 → 統合 → 看護問題の明確化を一画面で書く。
// S・Oは分類ボードの内容から自動で並べ、分析・解釈／統合／看護問題の明確化も、記録・充足判定・看護計画（関連図の看護問題）から自動で下書きする。手で直した欄は自動では上書きしない（myAssessments の追加項目に保存）。

    (window.APP_FILE_VERSIONS = window.APP_FILE_VERSIONS || {})['18'] = 'v.344'; // Version stamp (scripts/stamp-version.js)

    const FOCUS_FIELDS = [
      { key: 'focusAnalysis', label: '情報の分析・解釈', ph: 'S・Oの情報から、なぜその状態なのか（原因・関連要因）、今後どうなりそうかを書きます。\n例：術後は疼痛（O-3）と荷重への不安（S-2）から、歩行を避けて活動量が低下している。' },
      { key: 'focusIntegration', label: '統合', ph: '分析・解釈をまとめ、この欲求の全体像（満たされている／いない、その理由）を書きます。' },
      { key: 'focusProblem', label: '看護問題の明確化', ph: '例：右大腿骨人工骨頭置換術後、疼痛と荷重への不安により歩行が困難である。' }
    ];
    let focusNeedId = null;

    function focusSelectedNeed(cp) {
      if (focusNeedId && HENDERSON_NEEDS.some(n => n.id === focusNeedId)) return focusNeedId;
      const withData = HENDERSON_NEEDS.find(n => myNeedRecordItems(cp, n.id).length);
      return (withData || HENDERSON_NEEDS[0]).id;
    }
    function focusEntry(cp, needId) { return (cp.myAssessments && cp.myAssessments[needId]) || null; }
    function focusHasText(cp, needId) {
      const e = focusEntry(cp, needId);
      return !!e && FOCUS_FIELDS.some(f => String(e[f.key] || '').trim());
    }

    function focusItemsByColumn(cp, needId) {
      // v.292: 同じ欲求・同じ時期に同じ内容の記録が二重に入っているときは一つだけ示す（「周1回」と「週1回」の表記ゆれも同じとみなす）
      const normT = t => String(t || '').normalize('NFKC').replace(/【[^】]*】|[\s●◎○、。,.:：()（）]/g, '').replace(/周(\d)/g, '週$1');
      const seenT = new Map();
      const items = myNeedRecordItems(cp, needId).filter(i => {
        const k = `${i.type}|${i.assessmentCols?.[needId] || 'unclassified'}|${normT(i.text)}`;
        if (normT(i.text).length < 6) return true;
        if (seenT.has(k)) return false;
        seenT.set(k, true); return true;
      });
      const labels = assessmentSeqLabels(items, needId);
      const cols = { preadmission: [], postadmission: [], unclassified: [] };
      items.forEach(i => { const c = i.assessmentCols?.[needId] || 'unclassified'; (cols[c] || cols.unclassified).push(i); });
      return { labels, cols };
    }

    function focusCellHtml(needId, type, data) {
      const COLS = [['preadmission', '入院前'], ['postadmission', '入院後'], ['unclassified', '未分類']];
      let html = '';
      COLS.forEach(([col, title]) => {
        let list = data.cols[col].filter(i => i.type === type);
        if (!list.length) return;
        if (typeof collapseVitalCards === 'function') list = collapseLabCards(collapseVitalCards(list, needId), needId);
        html += `<div class="fa-sub">${title}</div>`;
        assessmentDayGroups(col, list).forEach(g => {
          if (g.day) html += `<div class="fa-day${g.background ? ' fa-bg' : ''}">${escapeHtml(g.day)}</div>`;
          g.items.forEach(i => {
            const ts = i.timestamp && !['日時不明', '自動推定', 'AI推定'].includes(i.timestamp) ? `<span class="fa-ts">${escapeHtml(i.timestamp)}</span>` : '';
            html += `<div class="fa-card"><b>${escapeHtml(data.labels[i.id] || '')}</b> ${ts}${escapeHtml(i.text).replace(/\n/g, '<br>')}</div>`;
          });
        });
      });
      return html || '<div class="fa-empty">この欲求に分類された情報はありません</div>';
    }


    // ---- 自動作成：記録・充足判定・看護計画（関連図由来の看護問題）から、分析・解釈／統合／看護問題を下書きする ----
    function focusClip(t, n = 40) {
      const x = String(t || '').replace(/\s+/g, ' ').replace(/^\[[^\]]{1,10}\]\s*/, '').replace(/^[^:：「]{1,10}[:：]\s*/, '').replace(/[「」]/g, '').replace(/[。.]+$/, '').trim();
      return clauseClip(x, Math.floor(n * 1.8));
    }
    // A record turned into a clause for the narrative. Unlike focusClip it keeps quotation marks and turns a field label into
    // 「labelは」 (タバコ：なし → タバコはなし); scene labels (検温・回診・昼食 ...) and heading words left at the edge of a card by the
    // layout (…理解良好、趣味) are dropped from the sentence only — the card itself is unchanged.
    const FOCUS_HEAD_WORD = '(?:性格|宗教|理解力|趣味|嗜好品?|清潔|更衣|身体的特徴|食事|排泄|活動|睡眠|職業|家族構成|家族歴|既往歴|生活様式|夕食|昼食|朝食)';
    function focusFact(t, n = 50, item) {
      const PROFILE = /^(?:保険|介護保険|職業|家族構成|趣味|性格|宗教|嗜好品?|生活様式)$/;
      if (item && item.fieldLabel && PROFILE.test(item.fieldLabel) && !String(t || '').startsWith(item.fieldLabel)) t = `${item.fieldLabel}：${t}`;
      t = String(t || '').replace(/^([^\t:：「」、。]{1,8})\t+/, '$1：');
      let x = String(t || '').normalize('NFKC').replace(/\s+/g, ' ').replace(/^\[[^\]]{1,10}\]\s*/, '').trim();
      x = x.replace(/\s*[（(]\s*基準値[^）)]*[）)]/g, ''); // v.290: 基準値の括弧は文に入れない（途中で切れて「基準値: 4である」となるのを防ぐ）
      x = x.replace(new RegExp('[、。]\\s*' + FOCUS_HEAD_WORD + '$'), '').replace(new RegExp('^' + FOCUS_HEAD_WORD + '[、]\\s*'), '');
      x = x.replace(/^(?:検温|回診|ケア|RH|リハビリ|昼食|夕食|朝食|処置|観察)\s*[:：。、]\s*/, '');
      x = x.replace(/^([^:：「」、。]{1,8})\s*[:：]\s*(?=\S)/, '$1は').replace(/、([^:：「」、。]{1,6})\s*[:：]\s*(?=\S)/g, '、$1');
      x = x.replace(/[。.]+$/, '');
      if (x.length <= n * 1.8) return x;
      const lim = x.slice(0, Math.floor(n * 1.8)); const k = Math.max(lim.lastIndexOf('、'), lim.lastIndexOf('。'));
      let out = k >= n * 0.5 ? x.slice(0, k) : lim;
      if ((out.match(/「/g) || []).length > (out.match(/」/g) || []).length) out += '…」';
      // v.286: 途中で切った文の括弧（ ）を閉じる
      const openP = (out.match(/[（(]/g) || []).length - (out.match(/[）)]/g) || []).length;
      if (openP > 0) out += '…' + '）'.repeat(openP);
      return out;
    }
    function focusIsHeadingCard(i) { return new RegExp('^' + FOCUS_HEAD_WORD + '$').test(String(i && i.text || '').normalize('NFKC').trim()); }
    // The need a problem is explained under (usual nursing convention); falls back to the first related need.
    const FOCUS_HOME_RULES = [[/気道|ガス交換|換気|無気肺|肺炎|呼吸/, 1], [/清潔|入浴|皮膚|褥瘡|更衣/, 8], [/栄養|摂取|嚥下|体液量|脱水|血糖/, 2], [/便秘|排尿|排便|尿閉|イレウス|失禁/, 3], [/睡眠/, 5], [/体温|発熱|低体温/, 7], [/感染|転倒|転落|血栓|塞栓|出血|せん妄|脱臼|損傷リスク/, 9], [/知識|自己管理|指導|学習/, 14], [/不安|恐怖|コミュニケーション/, 10], [/役割|家族/, 12], [/可動|移動|活動|疼痛|痛み|廃用|離床|セルフケア/, 4]];
    function focusHomeNeed(p, cp) {
      const rel = (p && p.relatedNeeds) || [];
      const hit = FOCUS_HOME_RULES.find(([re, n]) => re.test(String(p && p.problem || '')) && (!rel.length || rel.includes(n)));
      if (!rel.length) return hit ? hit[1] : null;
      const home = hit ? hit[1] : rel[0];
      // v.336: a problem is explained where this patient's records are. When its main need has no record at all and another of its
      // related needs has, it is explained there (an empty section would carry the problem with nothing behind it).
      if (cp && Array.isArray(cp.items)) {
        const has = n => cp.items.some(i => i && !i.deleted && (i.type === 's' || i.type === 'o') && (i.hendersonIds || []).includes(n));
        if (!has(home)) { const alt = rel.find(n => n !== home && has(n)); if (alt != null) return alt; }
      }
      return home;
    }
    // A recorded finding turned into a sentence ending (past for earlier days, present for the latest):
    // 「皮膚トラブル見られず」→「皮膚トラブルは見られなかった」, 「べたつきあり」→「べたつきがある」, 「…を実施」→「…を実施した」.
    function focusPredicate(t, present, label = '') {
      const x = String(t || '').replace(/[。.、\s]+$/, '').replace(/^([^:：「」、。]{1,8})\s*[:：]\s*(?=\S)/, '$1は').replace(/^(.{1,10}は)(不可|禁止)\s+/, '$1$2で、');
      let m;
      if ((m = x.match(/^(.*?)(?:は|も)?(?:見られず|みられず|認めず|認められず)$/))) return `${m[1]}は${present ? '見られない' : '見られなかった'}${label}`;
      if ((m = x.match(/^(.*?)(?:は|も)?(?:なし|無し)$/))) return `${m[1]}は${present ? 'ない' : 'なかった'}${label}`;
      if ((m = x.match(/^(.*?)(?:が)?(?:あり|有り)$/))) return `${m[1]}が${present ? 'ある' : 'あった'}${label}`;
      if ((m = x.match(/^(.*?)(?:を)?(?:実施|施行)$/))) return `${m[1]}${/(?:ながら|て|で|に|と|、)$/.test(m[1]) ? '' : 'を'}${present ? '実施している' : '実施した'}${label}`;
      if (!present && /ていない$/.test(x)) return `${x.replace(/^(?:現在|今)は/, '').replace(/ていない$/, 'ていなかった')}${label}`;
      if (/(?:る|た|い|だ|ない|ず)$/.test(x)) return `${x}${label}`;
      // v.307: 動作の名詞で終わる一節（「2分で回復」「SpO2 88%まで低下」）は「〜である」にせず、した／している
      if (/(?:回復|改善|低下|上昇|消失|出現|増加|減少|軽減|悪化|増強|再開|開始|終了|入眠|離床|帰宅|転倒|作動)$/.test(x)) return `${x}${present ? 'している' : 'した'}${label}`;
      // v.300: 動詞・形容詞の連用形で終わる一節（「転倒し」「制限され」「なく」「端坐位になり」）は、活用して言い切る（「〜しである」にしない）
      if ((m = x.match(/^(.*)(され|させ)$/))) return `${m[1]}${m[2]}${present ? 'ている' : 'た'}${label}`;
      if ((m = x.match(/^(.*[^でに])し$/))) return `${m[1]}${present ? 'している' : 'した'}${label}`;
      if ((m = x.match(/^(.*)なく$/))) return `${m[1]}${present ? 'ない' : 'なかった'}${label}`;
      if ((m = x.match(/^(.*)なり$/))) return `${m[1]}${present ? 'なっている' : 'なった'}${label}`;
      if (!/(?:ため|はじめ|まとめ|腫れ|汚れ|ただれ)$/.test(x) && (m = x.match(/^(.*[^でに])(れ|け|め|べ|え|せ)$/))) return `${m[1]}${m[2]}${present ? 'ている' : 'た'}${label}`;
      // 話し言葉の終わり（「〜でしょう」「〜よ」「〜ね」）は、そのまま言い切る
      if (/(?:でしょう|ましょう|です|ます|よ|ね|な|か)$/.test(x)) return `${x}${label}`;
      return `${x}${present ? 'である' : 'であった'}${label}`;
    }
    // v.311: 結論（参考例の形）：「よって、〔この患者の原因〕により、〔状態〕。（〔看護問題〕）」。
    // 原因は、推論の型で記録から確かめた要因を先に、なければ関連図の上流の要因を使う。主な欲求がほかの項の問題は、その項で述べる。
    function focusConclusion(cp, established, reasons, needId, stat) {
      const home = established.filter(p => focusHomeNeed(p, cp) === null || focusHomeNeed(p, cp) === needId);
      if (!home.length) return `よって、${established.map(p => focusClip(p.problem, 34)).join('、')}が、この欲求の看護問題として挙がる。`;
      return home.map((p, k) => {
        const r = (reasons || []).find(x => x.topic.plan.test(String(p.problem)));
        // 関連図の要因のうち、理論の名前・可能性の見立て・予定や入院の事実・長すぎる説明は、原因の語として使わない
        const noun = c => { const x = String(c || '').replace(/[。、\s]+$/, ''); return /(?:必要|可能|困難|不十分|不安定|不良)$/.test(x) ? `${x}なこと` : crNoun(x); };
        let causes = r && r.supported.length ? r.supported.map(x => noun(x.label)) : focusMapChainRoles(cp, focusMapNodeOf(cp, p)).causes.slice().reverse()
          .filter(c => !/可能性|エリクソン|ロイ|マズロー|\s対\s|予定|目的|入院した|おそれ|記載なし/.test(String(c))).map(c => noun(focusAsNoun(c)));
        // v.330: a mechanism box from the general pair table (「痛みによる食事量の低下」) is named by its cause in the conclusion,
        // because the state that follows already says the effect (「痛みにより、食事が十分にとれず」, not 「…の低下により、食事が…」)
        const mechs = typeof RC_MECH !== 'undefined' ? new Set(Object.values(RC_MECH)) : new Set();
        causes = causes.map(c => (mechs.has(c) ? c.replace(/による.+$/, '') : c));
        causes = [...new Set(causes)].filter(c => c.length <= 28).slice(0, 3);
        const risk = stat(p).kind === 'risk' || /リスク/.test(String(p.problem));
        const name = String(p.problem).replace(/（[^）]*）$/, '');
        let state = String(p.note || '').replace(/[。\s]+$/, '');
        // リスク状態の「状態」の欄が、おそれではなく今の困りごと（「〜できない」）を書いているときは、おそれの言い方にする
        if (!state || (risk && !/おそれ|リスク|危険|可能性/.test(state))) state = risk ? `${name.replace(/(?:の)?リスク(?:状態)?$/, '')}を起こすおそれがある` : `${name}の状態にある`;
        return `${k === 0 ? 'よって' : 'また'}、${causes.length ? `${causes.join('、')}により、` : ''}${state}（${name}）。`;
      }).join('');
    }
    function focusNeedName(needId) { return String((HENDERSON_NEEDS.find(n => n.id === needId) || {}).name || '').replace(/^\d+\.\s*/, ''); }
    function focusPlansForNeed(cp, needId, itemIds) {
      const list = typeof carePlanList === 'function' ? carePlanList(cp) : [];
      // この欲求に関係すると決まっている看護問題だけを出す。関係する欲求が未設定の問題だけ、根拠カードの重なりで補う（他の欲求の問題が混ざらないように）。
      return list.filter(p => (p.relatedNeeds || []).length ? p.relatedNeeds.includes(needId) : (p.evidenceIds || []).some(id => itemIds.has(id)));
    }
    function focusLabelsOf(ids, labels) {
      const out = [...new Set((ids || []).map(id => labels[id]).filter(Boolean))].sort((x, y) => x.localeCompare(y, 'ja', { numeric: true }));
      return out.length ? `（${out.join('・')}）` : '';
    }
    function focusQuoteList(facts, items, labels) {
      // Inner quotation marks become 『』 so a quoted remark inside the evidence stays readable.
      const bal = t => { let x = t; if (x.includes('』') && !x.includes('『')) x = x.replace(/』/g, ''); if (x.includes('『') && !x.includes('』')) x = x.replace(/『/g, ''); return x; };
      const clipQ = t => { const full = String(t || '').replace(/「/g, '『').replace(/」/g, '』'); const c = focusClip(full, 30); return focusClip(full, 1000).length > c.length || full.length >= 40 ? c + '…' : c; };
      // The same card or the same wording is quoted once.
      const seen = new Set();
      return (facts || []).filter(f => { const k = String(f.id); const w = String(f.text || '').replace(/[(（][^)）]*[)）]/g, '').trim(); if (seen.has(k) || seen.has(w)) return false; seen.add(k); seen.add(w); return true; }).slice(0, 3).map(f => `「${bal(clipQ(f.text))}」${focusLabelsOf([f.id], labels)}`).join('、');
    }

    // ---- 関連図・看護計画との連動 ----
    function focusProbKey(t) { return String(t || '').replace(/（候補）$/, '').replace(/\s+/g, ''); }
    function focusMapNodeOf(cp, plan) {
      const nodes = cp.relationMap && Array.isArray(cp.relationMap.nodes) ? cp.relationMap.nodes : [];
      const key = focusProbKey(plan.problem);
      return nodes.find(n => n.type === 'nursing_problem' && focusProbKey(n.label) === key) || null;
    }
    // 関連図で、その看護問題へ入ってくる矢印をさかのぼり、病態・症状・治療の四角を最大3つ拾う
    // 関連図の上流のノードを、役割（原因・関連要因／症状・状態／実施中の介入）に分ける。介入や症状を「原因」として並べない。
    const FOCUS_INTERVENTION_RE = /鎮痛薬?|鎮痛剤|投与|内服|点滴|見守り|介助(?:で|下|により)|訓練|リハビリ(?!室)|移乗し|指導|ストッキング|ドレナージ/;
    const FOCUS_RESTRICT_RE = /安静|固定|制限|禁止|荷重|牽引|術式|麻酔|手術|カテーテル|ライン|ドレーン/;
    // The outcome a risk problem warns of (e.g. 無気肺・肺炎), read from the future-risk node that leads to the problem on the relation map.
    function focusRiskOutcome(cp, plan) {
      try {
        const node = focusMapNodeOf(cp, plan), map = cp.relationMap;
        if (!node || !map) return '';
        const byId = new Map(map.nodes.map(n => [n.id, n]));
        const f = map.edges.filter(e => e.target === node.id).map(e => byId.get(e.source)).find(n => n && n.type === 'future_risk');
        return f ? String(f.label).replace(/の可能性$/, '').replace(/\s*[（(].*$/, '') : '';
      } catch (e) { return ''; }
    }
    function focusMapChainRoles(cp, node) {
      const map = cp.relationMap; const out = { causes: [], symptoms: [], interventions: [] };
      if (!map || !node || !Array.isArray(map.edges)) return out;
      const byId = new Map(map.nodes.map(n => [n.id, n]));
      const seen = new Set([node.id]); let frontier = [node.id];
      for (let depth = 0; depth < 3 && frontier.length; depth++) {
        const next = [];
        frontier.forEach(id => map.edges.filter(e => e.target === id).forEach(e => {
          const n = byId.get(e.source);
          if (!n || seen.has(n.id)) return;
          // v.278: a treatment/management link (a drain that monitors a leak, an analgesic that treats pain) is an intervention, never a cause.
          const nonCausal = typeof RM_NON_CAUSAL_RELATIONS !== 'undefined' && RM_NON_CAUSAL_RELATIONS.has(e.relation);
          if (nonCausal && !(FOCUS_INTERVENTION_RE.test(n.label) && !FOCUS_RESTRICT_RE.test(n.label))) return;
          // v.336: a disease is itself a factor, but what led to the disease (the fall, bone density) is its own cause, not this problem's
          seen.add(n.id); if (n.type !== 'disease') next.push(n.id);
          const label = focusClip(n.label, 30);
          // A symptom predicted from general knowledge (排痰困難 when 自力排痰可能 is recorded) is not a symptom of this patient.
          if (n.type === 'symptom') { if (n.observed !== false && n.source !== 'knowledge') out.symptoms.push(label); }
          else if (FOCUS_INTERVENTION_RE.test(n.label) && !FOCUS_RESTRICT_RE.test(n.label)) out.interventions.push(label);
          else if (['pathophysiology', 'treatment', 'disease'].includes(n.type)) out.causes.push(label);
        }));
        frontier = next;
      }
      Object.keys(out).forEach(k => { out[k] = [...new Set(out[k])].slice(0, 3); });
      return out;
    }
    function focusMapChain(cp, node) {
      const map = cp.relationMap;
      if (!map || !node || !Array.isArray(map.edges)) return [];
      const byId = new Map(map.nodes.map(n => [n.id, n]));
      const out = [], seen = new Set([node.id]);
      let frontier = [node.id];
      for (let depth = 0; depth < 3 && frontier.length && out.length < 3; depth++) {
        const next = [];
        frontier.forEach(id => map.edges.filter(e => e.target === id).forEach(e => {
          const n = byId.get(e.source);
          if (!n || seen.has(n.id)) return;
          seen.add(n.id); next.push(n.id);
          if (['pathophysiology', 'symptom', 'treatment', 'disease'].includes(n.type) && out.length < 3) out.push(focusClip(n.label, 26));
        }));
        frontier = next;
      }
      return out;
    }
    function focusLinksHtml(cp, plans) {
      if (!plans.length) return '';
      return `<div class="fa-links"><div class="fa-sub">関連図・看護計画で開く</div>${plans.slice(0, 8).map(p => {
        const node = focusMapNodeOf(cp, p);
        return `<div class="fa-link-row"><span>${escapeHtml(focusClip(p.problem, 28))}</span>${node ? `<button type="button" class="btn btn-outline" onclick="focusOpenMap('${node.id}')">関連図</button>` : ''}<button type="button" class="btn btn-outline" onclick="focusOpenPlan('${p.id}')">看護計画</button></div>`;
      }).join('')}</div>`;
    }
    window.focusOpenMap = function(nodeId) {
      if (typeof rmFocusProblems !== 'function') return;
      switchView('relation');
      rmFocusProblems([nodeId]);
    };
    window.focusOpenPlan = function(planId) {
      switchView('careplan');
      if (typeof carePlanOpen !== 'undefined') carePlanOpen.add(planId);
      if (typeof renderCarePlans === 'function') renderCarePlans();
      setTimeout(() => { [...document.querySelectorAll('.cp-card[data-care-plan-id]')].find(el => el.dataset.carePlanId === planId)?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 60);
    };
    window.openFocusForNeed = function(needId) { focusNeedId = Number(needId); switchView('focus'); };
    window.openFocusForProblem = function(label) {
      const cp = getCurrentPatient();
      const plan = (typeof carePlanList === 'function' ? carePlanList(cp) : []).find(p => focusProbKey(p.problem) === focusProbKey(label));
      const need = plan && (plan.relatedNeeds || [])[0];
      focusNeedId = need || focusNeedId;
      switchView('focus');
    };
    // 指定した日の記録のうち、判定（充足／未充足）の根拠になった一文を拾う
    function focusDayClause(cp, needId, day, v) {
      const rows = (cp.items || []).filter(i => i && !i.deleted && i.type !== 'unnecessary' && (i.hendersonIds || []).includes(needId) && typeof suffDayOf === 'function' && suffDayOf(i) === day);
      for (const i of rows) {
        let r = null; try { r = sufficiencyCardVerdict(i, needId, 'post'); } catch (e) { r = null; }
        if (r && r.v === v && r.clause) return { text: String(r.clause).replace(/^[「『]|[」』]$/g, ''), id: i.id };
      }
      return null;
    }
    // v.289: 段落の一本化。各部（関連図の因果・知識表の推論・定型文・日ごとの経過）が足した文を「文のまとまり」に分け、
    // 種類を判定して「入院前→今回の経緯→現在→変化→原因→強み→予測→判断→援助」の順に並べ直し、同じ内容の重複を除く。
    // 「その背景には」「この要因として」「これは」など前の文を受ける文は、前の文と一つのまとまりとして動かす。
    const FOCUS_REASON_MARK = '\u2063';
    // v.312: 記録どうしの関係の文（relation）と、核の一文（summary）
    const FOCUS_MARKS = { '\u2063': 'reason', '\u2064': 'relation', '\u2062': 'summary' };
    const FOCUS_ORDER = ['pre', 'event', 'now', 'change', 'relation', 'nurse', 'reason', 'cause', 'strength', 'person', 'predict', 'summary', 'judge', 'care'];
    function focusKindOf(t) {
      if (/^生活の背景として/.test(t)) return 'person';
      if (/^医療者の関わりとして/.test(t)) return 'nurse';
      if (/^入院前は|^入院前の(?!.*判断)/.test(t)) return 'pre';
      if (/^今回は/.test(t)) return 'event';
      if (/と判断する。|判断を保留する|判断できない|が現在の問題である/.test(t)) return 'judge';
      if (/へ変わり|と推移している|改善に向かっている/.test(t)) return 'change';
      if (/強みである|は保たれている/.test(t)) return 'strength';
      if (/^(?:今後は|この状態が続くと|退院後は)|おそれがある。$/.test(t)) return 'predict';
      if (/関連因子として|危険因子として|が関係していると考えられる|の項で述べた|記録からはわからない/.test(t)) return 'cause';
      if (/必要である。$|援助を行う。$|観察を続ける。$|確認して判断を確かにする。$|確認が必要である。$|の記録がないため、確認する。$/.test(t)) return 'care';
      return 'now';
    }
    // 文に分ける（「」や（）の中の。では分けない）
    // 「〜が挙げられる」の前に置く要因を名詞の形にする（「放置した」→「放置したこと」、「〜ことがある」→「〜こと」）
    function focusAsNoun(t) {
      const x = String(t || '').trim();
      if (/ことがある$/.test(x)) return x.replace(/ことがある$/, 'こと');
      if (/(?:る|た|い|ない|だ)$/.test(x) && !/(?:状態|低下|不足|障害|可能性|こと|もの)$/.test(x)) return x + 'こと';
      return x;
    }
    // v.292: 文章にした部分の表記を整える（記録そのもの＝S・Oの一覧は変えない）
    // 「36、5°C」→「36.5°C」、「周1回」→「週1回」、「20 本」→「20本」、「万μ/L」→「万/μL」、「●」を除く、【項目】→「項目：」、閉じていない括弧を閉じる
    // v.297: 欄の名前が「〜か」で終わるもの（「自分でトイレに行けるか」）は、「は保たれている」の前で「こと」にする
    // v.303: 記録を引いた一節が語の途中で切れているとき（「中心静脈カテーテル」→「中心静」）は、区切りまで戻す。戻せないときは、その文の終わりまで延ばす
    // v.310: 患者の記録ではないカード（学生・看護師の解釈の文だけ、計画の行）は、経過や根拠の文に入れない
    function focusNotRecord(i) {
      const t = String(i && i.text || '').normalize('NFKC').trim();
      // 記録者の解釈・計画の欄（「アセスメント：」「計画：」）と、番号付きの計画の行（「3. 転倒予防、起立性低血圧への対応」）
      if (/^\s*【?(?:アセスメント|考察|(?:看護)?計画|目標|方針|評価)】?\s*[:：]/.test(t)) return true;
      if (/^\s*\d+[.．)）]\s*[^。]{0,60}$/.test(t) && /(?:予防|対応|援助|指導|支援|管理|観察|傾聴|調整)(?:[、。]|$)/.test(t) && !/(?:あり|なし|みられ|認め|訴え|話す|\d+\s*(?:%|回|mmHg|℃))/.test(t)) return true;
      return false;
    }
    function focusWholeClause(clause, itemText) {
      const cn = String(clause || '').normalize('NFKC').replace(/[。、\s]+$/, '');
      const t = String(itemText || '').normalize('NFKC');
      const k = cn ? t.indexOf(cn) : -1;
      if (k < 0) return clause;
      if (!/[一-龥ァ-ヶーA-Za-z]/.test(t.charAt(k + cn.length)) || !/[一-龥ァ-ヶーA-Za-z]$/.test(cn)) return clause;
      const back = Math.max(cn.lastIndexOf('。'), cn.lastIndexOf('、'));
      if (back >= 4) return cn.slice(0, back);
      const end = t.slice(k).search(/[。\n]/);
      const whole = end < 0 ? t.slice(k) : t.slice(k, k + end);
      return whole.length <= 50 ? whole : clause;
    }
    // v.303: 時期の語を記録の本文から読んだときは、その時期の文にある内容だけを、その日の経過として語る
    // （「…自宅の廊下で転倒し…。現在術後5日目である。」の転倒は、術後5日目のことではない）
    function focusClauseInDaySentence(clause, item) {
      // v.304: カードを事実に分けて読む（js/24）。入院前の出来事や、別の文から日付を借りる事実には日付を付けない
      if (typeof afDatable === 'function' && !afDatable(item, clause)) return false;
      const DAY = /(?:術後|産褥|入院|病日|治療)\s*(?:第)?\s*\d+\s*日|POD\s*\d/;
      const fromHead = x => (typeof suffDayIn === 'function' ? suffDayIn(String(x || '')) : null) !== null || DAY.test(String(x || '').normalize('NFKC'));
      if (fromHead(item && item.timestamp) || fromHead(item && item.fieldLabel)) return true;
      const ss = String(item && item.text || '').normalize('NFKC').split(/[。\n]/).map(x => x.trim()).filter(Boolean);
      if (ss.length < 2 || !ss.some(x => DAY.test(x))) return true;
      const key = String(clause || '').normalize('NFKC').replace(/[「」『』\s]/g, '').slice(0, 8);
      const own = key ? ss.find(x => x.replace(/\s/g, '').includes(key)) : null;
      return !own || DAY.test(own);
    }
    const FOCUS_PROG_VERB = { assist: ['上がった', '下がった'], mobility: ['広がった', '狭まった'], NRS: ['上がった', '下がった'], SpO2: ['上がった', '下がった'], 体温: ['上がった', '下がった'], 摂取: ['増えた', '減った'], O2: ['増えた', '減った'] };
    function focusProgressText(prog, labels) {
      const ds = ((prog && prog.dims) || []).filter(d => d.dir !== 'same').slice(0, 2);
      if (!ds.length) return '';
      const day = (d, e) => `${d.kind}${e.day}日目`;
      const one = d => {
        const l = typeof focusLabelsOf === 'function' ? focusLabelsOf([d.from.itemId, d.to.itemId].filter((x, k, a) => a.indexOf(x) === k), labels || {}) : '';
        if (d.key === 'restriction') return `${day(d, d.from)}は動作が${d.from.val ? '許可されていた' : '制限・中止されていた'}が、${day(d, d.to)}は${d.to.val ? '許可されている' : '制限・中止されている'}${l}`;
        const v = FOCUS_PROG_VERB[d.key] || ['変わった', '変わった'];
        return `${d.name}は${day(d, d.from)}の${d.from.show}から${day(d, d.to)}の${d.to.show}へ${d.to.val > d.from.val ? v[0] : v[1]}${l}`;
      };
      return `経過をみると、${ds.map(one).join('。また、')}。`;
    }
    function focusDimNoun(l) { return String(l || '').replace(/か$/, 'こと'); }
    function focusTidy(t) {
      let x = String(t || '');
      // v.297: 文の自然さ。全事例の評価で見つかった言い回しを直す（記録そのものは変えない）
      x = x.replace(/必要があると(?:推察され|考えられ|判断でき|アセスメントでき|考え)る/g, '必要がある')
        .replace(/(し|され|れ)であった/g, '$1た')
        .replace(/((?:[ぁ-ん](?:た|る))|ない)（([SO]-\d+(?:・[SO]-\d+)*)）より、/g, '$1こと（$2）から、')
        .replace(/「([^「」]{2,60}?)（([SO]-\d+)）と/g, '「$1」（$2）と')
        .replace(/(入院前|入院後)は、[^、。]{1,10}(?:さん|氏)、\s*\d+歳、\s*(?:男性|女性)。\s*/g, '$1は、')
        .replace(/(ある|ない)が（([SO]-\d+(?:・[SO]-\d+)*)）より、/g, '$1こと（$2）から、').replace(/は(ある|ない)こと（([SO]-)/g, 'が$1こと（$2')
        // 述語のない短い断片が続くとき（「一人暮らし。IT関連会社勤務。」）は、読点でつなぐ
        .replace(/([^。「」（）]{2,20})。([^。「」（）\s]{2,14})。/g, (m, a, b) => (/(?:る|た|い|だ|す|ない|ある|です|ます|れる|った|いる)$/.test(a) || /(?:る|た|い|だ|す|ない|ある|です|ます|れる|った|いる)$/.test(b) || /[（(][SO]-/.test(b) ? m : `${a}、${b}。`));
      x = x.replace(/(\d)\s*[、，,]\s*(\d)(?=\s*(?:°C|℃|度))/g, '$1.$2').replace(/周\s*(\d+)\s*回/g, '週$1回')
        .replace(/(\d)\s+(?=(?:本|歳|回|時間|分|日|週|か月|ヶ月|年|mm|cm|ml|mL|kg|g|%|割|錠|単位|万)(?![a-zA-Z]))/g, '$1')
        .replace(/万\s*μ\s*\/\s*L/g, '万/μL').replace(/[●◎○]\s*/g, '').replace(/\s*【([^】]{1,10})】\s*/g, (m, l, off, all) => (off && !/[、。（(「：:\s]$/.test(all.slice(0, off)) ? '、' : '') + l + '：');
      return focusSplitSentences(x).map(sn => {
        const open = (sn.match(/[（(]/g) || []).length - (sn.match(/[）)]/g) || []).length;
        return open > 0 ? sn.replace(/。$/, '') + '）'.repeat(open) + '。' : sn;
      }).join('');
    }
    function focusSplitSentences(t) {
      const out = []; let cur = '', depth = 0;
      for (const ch of String(t || '')) {
        cur += ch;
        if ('「『（('.includes(ch)) depth++;
        else if ('」』）)'.includes(ch)) depth = Math.max(0, depth - 1);
        else if (ch === '。' && depth === 0) { out.push(cur.trim()); cur = ''; }
      }
      if (cur.trim()) out.push(cur.trim());
      return out.filter(Boolean);
    }
    // v.308 教科書の表4-5の見出しの順（①なら呼吸の状態→循環の状態）。どの見出しの視点にも当たらない文は後ろ
    function focusViewpointRank(needId, text) {
      const vp = typeof NEED_VIEWPOINTS !== 'undefined' ? NEED_VIEWPOINTS[needId] : null;
      if (!vp) return 0;
      const t = String(text || '').normalize('NFKC').replace(/（[SO]-\d+(?:・[SO]-\d+)*）/g, '');
      const i = vp.findIndex(g => g.items.some(it => it.re.test(t)));
      return i < 0 ? vp.length : i;
    }
    // v.334: a card that mixes the nurse's routine actions (訪室・測定・配膳・説明) with the patient's response is told through
    // the patient's part only (「やっぱりやらなくちゃいけないの?」と聞いてくる), not as a list of what the nurse did
    function focusPatientText(i) {
      if (typeof afFactsOfItem !== 'function' || typeof afIsNurseAct !== 'function') return i.text;
      const all = afFactsOfItem(i);
      const fs = all.filter(f => !afIsNurseAct(String(f.text).replace(/^●?\s*\d{1,2}[:：]\d{2}\s*/, '')));
      if (!fs.length || fs.length === all.length) return i.text; // nothing to leave out: the record as written
      return fs.map(f => String(f.text).replace(/[。\s]+$/, '')).join('。') + '。';
    }
    const FOCUS_BUDGET = 20;
    function focusBudget(units) {
      const sentN = u => String(u.text).split(/(?<=。)/).filter(x => x.trim()).length;
      const total = () => units.reduce((n, u) => n + sentN(u), 0);
      if (total() <= FOCUS_BUDGET) return units;
      const labs = t => String(t).match(/[SO]-\d+/g) || [];
      const citedElsewhere = u => labs(u.text).every(l => units.some(v => v !== u && labs(v.text).includes(l)));
      const counter = u => /ただし|一方で|一方、|言い切れない/.test(u.text);
      const pair = u => /これらを合わせると|がそろっていることから/.test(u.text);
      const tiers = [
        list => list.filter(u => u.kind === 'nurse'),
        list => list.filter(u => u.kind === 'predict').slice(1),
        list => list.filter(u => pair(u)).slice(2),
        list => list.filter(u => u.kind === 'care').slice(2)
      ];
      tiers.forEach(pick => {
        pick(units).slice().reverse().forEach(u => {
          if (total() <= FOCUS_BUDGET || counter(u) || !citedElsewhere(u)) return;
          units = units.filter(v => v !== u);
        });
      });
      // Still long: the general mechanism after the definition is dropped (the definition — the theory step of the reasoning — and
      // the patient's own record and factors stay)
      [u => { const m = String(u.text).match(/(一般に、[^。]*とは[^。]*。)([^。]*。)/); return m && !/[SO]-\d|この患者/.test(m[2]) ? String(u.text).replace(m[2], '') : null; }].forEach(cut => {
        units = units.slice(); for (let k = 0; k < units.length && total() > FOCUS_BUDGET; k++) { const t = cut(units[k]); if (t) units[k] = { ...units[k], text: t }; }
      });
      return units;
    }
    function focusUnify(para, needId = null, usedLabels = null, shaper = null) {
      const units = [];
      // v.311: 推論の型の段落（先頭に FOCUS_REASON_MARK）は分けずに1つのまとまりとして扱う
      (para || []).forEach(block => FOCUS_MARKS[String(block)[0]] ? units.push({ text: String(block).slice(1), kind: FOCUS_MARKS[String(block)[0]] }) : focusSplitSentences(block).forEach(sent => {
        const last = units[units.length - 1];
        // 主語や述部のない短い断片（「抜去、閉塞なし（S-1）。」）は、前の文の続きとして扱う
        if (last && sent.replace(/（[^）]*）/g, '').length < 16 && !/は|が|より|から|ため|ので|と判断|である|ている/.test(sent)) { last.text += sent; return; }
        if (last && /^(?:その背景には|この要因として|これには|これは|それは|一方、|また、(?=.*痛み)|予防と早期発見のため)/.test(sent)) { last.text += sent; if (/^これは強み/.test(sent)) last.kind = 'strength'; return; }
        units.push({ text: sent, kind: focusKindOf(sent) });
      }));
      const dice = (a, b) => { const g = t => { const s2 = String(t).replace(/[\s、。（）()「」・]/g, ''); const o = new Set(); for (let i = 0; i < s2.length - 1; i++) o.add(s2.slice(i, i + 2)); return o; }; const A = g(a), B = g(b); let n = 0; A.forEach(x => { if (B.has(x)) n++; }); return A.size + B.size ? (2 * n) / (A.size + B.size) : 0; };
      const conc = t => (typeof ctxFact === 'function' ? ctxFact(t).concepts : new Set());
      const kept = [];
      units.forEach(u => {
        const same = kept.filter(k => k.kind === u.kind);
        if (same.some(k => dice(k.text, u.text) >= 0.5)) return;
        // 予測は、同じ概念について二度言わない（先に出た、問題に即した予測を残す）
        if (u.kind === 'predict') {
          const c = conc(u.text);
          const hit = same.find(k => { const d = conc(k.text); return [...c].some(x => d.has(x) && x !== 'surgery' && x !== 'age'); });
          // 問題に即した予測（「今後は〜」）を、定型文の予測（「この状態が続くと〜」）より優先する
          if (hit) { if (/^今後は/.test(u.text) && /^この状態が続くと/.test(hit.text)) kept[kept.indexOf(hit)] = u; return; }
        }
        if (u.kind === 'care' && same.length >= 3) return;
        kept.push(u);
      });
      // 数値の変化（注意機構）が改善を示しているのに、記録の判定から作った「経過とともに悪化している」が残る食い違いは、数値の変化を優先する
      if (kept.some(u => u.kind === 'change' && /軽くなっている|下がってきている|改善している|延びている|増えている|改善に向かっている/.test(u.text)) && !kept.some(u => u.kind === 'change' && /強くなっている|上がってきている|低下している|短くなっている|減っている|悪化/.test(u.text))) {
        for (let k = kept.length - 1; k >= 0; k--) if (/^経過とともに悪化している。$/.test(kept[k].text)) kept.splice(k, 1);
      }
      // v.299: 並べた文を、文章の自然さの規則（js/23：接続語・語尾・二度目の引用・長い文・言い換え・学んだ文体）で整える
      // v.308: 記録の事実と解釈（入院前・いま・変化）は、それぞれの中で教科書の表の見出しの順に並べる
      // 日ごとの経過の文（「入院2日目は…」）の並びは崩さず、記録から解釈した文（「〜より、…と考えられる」）だけを、その位置の中で並べ替える
      const isInterp = u => /(?:より|から)、[^。]*(?:考え|判断|アセスメント|推察|みられ|状態にある|可能性)/.test(u.text);
      const byView = (k, list) => {
        if (!needId || !['pre', 'now', 'change'].includes(k)) return list;
        const pos = list.map((u, i) => (isInterp(u) ? i : -1)).filter(i => i >= 0);
        const sorted = pos.map(i => ({ u: list[i], i, r: focusViewpointRank(needId, list[i].text) })).sort((a, b) => a.r - b.r || a.i - b.i).map(x => x.u);
        const out = list.slice(); pos.forEach((p, n) => { out[p] = sorted[n]; });
        return out;
      };
      // v.312: 関係の文で使った記録は、解釈のない記録の羅列（入院前・いま・変化）には重ねて出さない
      if (usedLabels && usedLabels.size) {
        const INT = /考え|判断|可能性|おそれ|推察|アセスメント|必要/;
        for (let k = kept.length - 1; k >= 0; k--) {
          const u = kept[k]; if (!['pre', 'now', 'change'].includes(u.kind) || INT.test(u.text)) continue;
          const ls = (u.text.match(/[SO]-\d+/g) || []);
          if (ls.length && ls.every(l => usedLabels.has(l))) kept.splice(k, 1);
        }
      }
      const ordered = FOCUS_ORDER.flatMap(k => byView(k, kept.filter(u => u.kind === k)).map(u => ({ text: focusTidy(u.text), kind: u.kind })));
      // v.314: 判断設計書があるときは、設計書に沿って段の順に並べ直し、選ばなかった記録の羅列を外す
      let shaped = shaper ? shaper(ordered) : ordered;
      // v.331: a need is read as one argument, not every engine's output. Over the sentence budget, the least essential units go
      // first — staff actions, a second forecast, extra "two records together" readings, a third care point — and only when
      // the records they cite are cited elsewhere and they carry no counter-evidence.
      shaped = focusBudget(shaped);
      // v.334: the need's own scope. A course, strength, background or "two records together" sentence that is about none of
      // this need's concepts (歩行距離 in 呼吸) belongs to the other need, where it is told; here it is left out.
      if (needId && typeof AP_NEED_CONCEPTS !== 'undefined' && typeof edConcepts === 'function' && AP_NEED_CONCEPTS[needId]) {
        const want = new Set(AP_NEED_CONCEPTS[needId]);
        const away = u => u.kind === 'change' && !/^(?:入院前|今回|術前)/.test(u.text) && !/「/.test(u.text)
          && (() => { const c = [...edConcepts(u.text, true)].filter(k => !['surgery', 'age', 'med', 'drain'].includes(k)); return c.length > 0 && !c.some(k => want.has(k)); })();
        shaped = shaped.filter(u => !away(u));
      }
      return typeof natPolish === 'function' ? natPolish(shaped).map(focusTidy) : shaped.map(u => u.text);
    }
    // v.296: 欲求ごとに、その人の生活の背景（記録から取り出した項目）を一文にして、これからの看護との関係を述べる。
    // 前の文ですでに引いた記録は番号（O-5など）だけで指し、同じ内容を繰り返さない。
    function focusPersonSentences(cp, needId, para, labels) {
      if (typeof ctxPersonProfile !== 'function') return [];
      const P = ctxPersonProfile(cp.items || []);
      const said = (para || []).join('');
      const tidy = t => String(t || '').replace(/^[^:：「]{1,8}[:：]\s*/, '').replace(/周\s*(\d+)\s*回/g, '週$1回');
      const ref = (x, noun) => { const l = focusLabelsOf([x.id], labels || {}); return l && said.includes(l) ? `${noun}${l}` : `${noun}（${focusClip(tidy(x.text), 40)}）${l}`; };
      const ctx = (cp.items || []).map(i => i.text).join(' ');
      const gastric = /胃切除|胃全摘|幽門側|噴門側/.test(ctx);
      const surgical = typeof isSurgicalPatient === 'function' && isSurgicalPatient(cp);
      const out = [];
      // v.317 (owner, 2026-12-09): a past smoking history is mentioned only when the lungs are actually affected in the record
      // (sputum, wheeze, COPD, pneumonia, atelectasis, lung-function results); a current smoker is always mentioned.
      const lungOnly = /痰|喘鳴|COPD|肺気腫|慢性気管支炎|呼吸機能検査|%VC|FEV|肺炎|無気肺|間質性|気管支拡張/.test(ctx);
      const circImpact = /心不全|心筋梗塞|狭心症|虚血性心|高血圧|動脈硬化|閉塞性動脈|ASO|脳梗塞|PCI|冠動脈|不整脈|心房細動|大動脈瘤/.test(ctx);
      const lungImpact = lungOnly || circImpact;
      // 呼吸 includes circulation: name the organ the record shows is affected
      const smokeOrgan = lungOnly && circImpact ? '呼吸機能や心臓・血管' : circImpact ? '心臓・血管' : '呼吸機能';
      const smokeCheck = circImpact && !lungOnly ? '血圧・脈拍や胸部の症状を確かめる' : '呼吸の状態を確かめる';
      if (needId === 1 && P.smoke && (!P.smoke.past || lungImpact)) out.push(P.smoke.past
        // v.307: 禁煙した人に「分泌物が多い」とは記録なしに言わない。影響が残っている可能性として述べる
        ? `生活の背景として、${ref(P.smoke, '喫煙歴')}があり、禁煙後も${smokeOrgan}への影響が残っている可能性がある${surgical && lungOnly ? 'ため、術後は痰の出しやすさと肺の合併症に注意する' : `ため、${smokeCheck}`}必要がある。`
        : `生活の背景として、${ref(P.smoke, '喫煙')}が続いており、${smokeOrgan}や回復への影響があるため、禁煙について本人の考えを確かめる必要がある。`);
      if (needId === 2 && P.diet) out.push(`生活の背景として、${ref(P.diet, '普段の食生活')}${P.busy ? `や${ref(P.busy, '仕事中の食事の取り方')}` : ''}があり、${gastric ? '胃切除後は1回に食べられる量が減るため、この食べ方のままでは摂取量が不足しやすく' : 'この食べ方のままでは退院後の食事の調整を続けにくく'}、本人の生活に合った食べ方を一緒に考える必要がある。`);
      if (needId === 2 && P.alcohol) out.push(`生活の背景として、${ref(P.alcohol, '飲酒の習慣')}があり、退院後の飲酒の仕方も本人と確かめる必要がある。`);
      if (needId === 4 && P.exercise) out.push(`生活の背景として、${ref(P.exercise, '運動の習慣')}があり、体を動かすことへの意欲や体力は、離床と回復を進める強みになると考える。`);
      if (needId === 10 && P.family) out.push(P.family.alone ? `生活の背景として、${String(P.family.text).replace(/:/g, '：').slice(0, 30)}${focusLabelsOf([P.family.id], labels || {})}であり、退院後に困ったときに相談できる人や使えるサービスを確かめる必要がある。` : `生活の背景として、家族（${String(P.family.text).replace(/:/g, '：').slice(0, 30)}）${focusLabelsOf([P.family.id], labels || {})}がおり、退院後の生活を支える存在として、説明や相談に加わることができると考える。`);
      if (needId === 12 && P.work) out.push(P.work.retired ? `生活の背景として、${ref(P.work, 'これまでの役割と今の暮らし方')}があり、退院後もその人らしい役割を続けられるよう、過ごし方を本人と調整する必要がある。` : `生活の背景として、${ref(P.work, '仕事・役割')}があり、復帰を見すえて、退院後の過ごし方を本人と調整する必要がある。`);
      if (needId === 13 && (P.hobby || P.exercise)) { const h = P.hobby || P.exercise; out.push(`生活の背景として、${ref(h, '楽しみ')}があり、それを再び楽しめることが本人にとっての回復の目標になると考える。`); }
      if (needId === 14 && (P.checkup || P.famhx)) { const c = P.checkup || P.famhx; out.push(`生活の背景として、${P.famhx && P.checkup && P.famhx.id === P.checkup.id ? ref(P.famhx, '家族歴をふまえた健康管理') : ref(c, P.checkup ? '検診を欠かさない習慣' : '家族歴')}があり、健康管理への意識の高さは、退院後の自己管理を身につけていく強みになると考える。`); }
      return out;
    }
    // v.326: what the care team did (an evaluation, a treatment started) is an intervention, not a symptom of the problem
    const FOCUS_ACT_RE = /(?:を|の)?(?:開始|導入|施行|実施|投与|装着|挿入|処方|依頼|指導|評価|測定|検査|撮影|相談|説明)(?:した|する|中|済)?$|による(?:嚥下)?評価|を開始/;
    const FOCUS_FINDING_RE = /低下|上昇|困難|不良|あり(?:[、。]|$)|息切れ|みられ|認め|(?<!鎮)痛(?!み止め|薬)|むせ|浮腫|発赤|膨満|なし|なく|怖|不安|中断|不規則|[?？]/;
    const FOCUS_DEVICE_RE = /薬|PCA|ストッキング|酸素|投与|着用|装着|ドレーン|点滴|カテーテル|絶食|安静/;
    // v.327: a card tagged to several needs is told in each need only through the sentence that belongs to it
    // (「痰は…自力での排出が困難」 is breathing, not eating, although the same card also records the mouth and oxygen).
    function focusClauseFitsNeed(clause, item, needId) {
      if (!item || (item.hendersonIds || []).length < 2 || typeof edConcepts !== 'function' || typeof AP_NEED_CONCEPTS === 'undefined') return true;
      const want = AP_NEED_CONCEPTS[needId];
      if (!want || !want.length) return true;
      const key = String(clause || '').replace(/[「」\s]/g, '').slice(0, 6);
      const sent = String(item.text || '').normalize('NFKC').split(/[。\n]/).find(x => key && x.replace(/[「」\s]/g, '').includes(key)) || String(clause || '');
      const has = edConcepts(sent, true);
      return !has.size || want.some(k => has.has(k));
    }
    function buildFocusDraft(cp, needId) {
      let focusGenMeta = [];
      if (typeof cpEnsureBuilt === 'function') cpEnsureBuilt(cp);
      const data = focusItemsByColumn(cp, needId);
      // v.317 (owner, 2026-12-09): in 呼吸, a smoking-only record (history, quit, none) is left out unless the lungs are affected in the record
      // 呼吸 covers circulation too, so heart and vessel disease also counts as an effect of smoking
      const lungImpactAll = /痰|喘鳴|COPD|肺気腫|慢性気管支炎|呼吸機能検査|%VC|FEV|肺炎|無気肺|間質性|気管支拡張|心不全|心筋梗塞|狭心症|虚血性心|高血圧|動脈硬化|閉塞性動脈|ASO|脳梗塞|PCI|冠動脈|不整脈|心房細動|大動脈瘤/.test((cp.items || []).map(i => i && i.text).join(' '));
      const smokeNone = t => /(?:喫煙|タバコ|たばこ|煙草)(?:歴)?\s*(?:は)?\s*(?:なし|無し|ない)|吸わない|非喫煙/.test(t);
      const smokeOnly = i => needId === 1 && (!lungImpactAll || smokeNone(String(i.text))) && /喫煙|タバコ|たばこ|煙草|禁煙|嗜好品/.test(String(i.text)) && !/痰|呼吸|SpO2|息|咳/.test(String(i.text));
      const all = [...data.cols.preadmission, ...data.cols.postadmission, ...data.cols.unclassified].filter(i => !smokeOnly(i));
      const name = focusNeedName(needId);
      const itemIds = new Set(all.map(i => i.id));
      const res = (typeof ruleSufficiencyFor === 'function' ? ruleSufficiencyFor(cp)[needId] : null) || {};
      // The judgment describes the latest state: after surgery the post-operative phase, otherwise the in-hospital phase;
      // the whole-stay result is used only when those phases cannot be judged (progress is computed on the whole stay).
      const surgicalNow = typeof isSurgicalPatient === 'function' && isSurgicalPatient(cp);
      const phKey = surgicalNow && res.postop && res.postop.verdict && res.postop.verdict !== 'unknown' ? 'postop' : res.post && res.post.verdict && res.post.verdict !== 'unknown' ? 'post' : 'all';
      const a = phKey === 'all' ? (res.all || {}) : { ...(res[phKey] || {}), progress: (res.all || {}).progress, dimensions: (res[phKey] || {}).dimensions || (res.all || {}).dimensions };
      const verdict = a.verdict === 'met' ? 'met' : a.verdict === 'unmet' ? 'unmet' : a.verdict === 'conflict' ? 'hold' : 'unknown';
      const prog = a.progress || { value: 'unknown' };
      const dims = a.dimensions || null;
      const plans = focusPlansForNeed(cp, needId, itemIds);
      const stat = p => (typeof cvProblemStatus === 'function' ? cvProblemStatus(cp, p) : { kind: 'actual', label: '' });
      // A problem belongs to its main need (the first related need). In the other related needs it is only referred to, so the
      // same problem is not judged, summarised and listed again under every need.
      const isHomeP = p => { const h = focusHomeNeed(p, cp); return h === null || h === needId; };
      const establishedAll = plans.filter(p => stat(p).kind !== 'candidate').slice(0, 6);
      const established = establishedAll.filter(isHomeP).slice(0, 4);
      const awayP = establishedAll.filter(p => !isHomeP(p)).slice(0, 3);
      const candidates = plans.filter(p => stat(p).kind === 'candidate').slice(0, 3);
      const subj = /^[A-ZＡ-Ｚ][氏さん]|氏$|さん$/.test(String(cp.title || '').trim()) ? String(cp.title).trim() : '患者';
      const first = (list, type) => list.filter(i => i.type === type).slice(0, 2);
      const phrase = list => list.map(i => `${focusClip(i.text, 36)}${focusLabelsOf([i.id], data.labels)}`).join('、');
      const nonBg = list => list.filter(i => !(typeof isAssessmentBackgroundItem === 'function' && isAssessmentBackgroundItem(i)));
      const pre = [...first(nonBg(data.cols.preadmission), 'o'), ...first(nonBg(data.cols.preadmission), 's')].slice(0, 3);
      const phaseOf = i => { const c = i.assessmentCols && i.assessmentCols[needId]; if (c === 'preadmission' || c === 'postadmission') return c; const ts = String(i.timestamp || ''); if (/入院前|術前の/.test(ts)) return 'preadmission'; if (ts || (typeof suffDayOf === 'function' && suffDayOf(i) !== null)) return 'postadmission'; return 'preadmission'; };
      const preSet = all.filter(i => phaseOf(i) === 'preadmission');
      const postAll = all.filter(i => phaseOf(i) === 'postadmission');
      const days = postAll.map(i => (typeof suffDayOf === 'function' ? suffDayOf(i) : null));
      const lastDay = days.length && days.every(d => d !== null) ? Math.max(...days) : null;
      const postLatest = lastDay === null ? postAll : postAll.filter(i => suffDayOf(i) === lastDay);
      const post = [...first(nonBg(postLatest), 'o'), ...first(nonBg(postLatest), 's')].slice(0, 3);
      const postIds = new Set(postLatest.map(i => i.id));
      const vWord = { met: '概ね満たされている', unmet: '満たされていない', hold: '判定保留の段階にある', unknown: '判断できる情報が足りない' }[verdict];
      const quoteOf = list => focusQuoteList(list, all, data.labels);
      const reasons = typeof crTopicsForNeed === 'function' ? crTopicsForNeed(cp, needId) : [];
      const para = [];
      const lab = i => focusLabelsOf([i.id], data.labels);
      const cl = (t, n) => focusClip(t, n);
      const sMeaning = t => needId === 14 && /わから|教えて|知りたい|気を付け/.test(t) ? '退院後の生活で何に気を付ければよいかを知りたいという関心があり、指導の手がかりになる'
        : needId === 14 && /頭に入らない|覚えられな|覚えきれ|難しい/.test(t) ? '覚えることの多さに負担を感じており、学習の量や進め方を調整する必要がある'
        : needId === 14 && /[?？]|かしら|のかな|ですか/.test(t) ? `${surgicalNow ? '術後の動き方' : '治療や退院後の生活'}について確かな情報を求めており、不安の背景に知識の不足がある`
        : /ずれ|脱臼/.test(t) || (/不安|怖|こわ/.test(t) && /動|歩|立つ|立ち|離床|起き上|転倒/.test(t)) ? `動くことへの不安が、動作${/荷重|脱臼/.test(t) ? 'や荷重' : ''}を控えさせている可能性がある`
        // v.325: 「心配しないで」「大丈夫」は相手を気づかう言葉で、本人の不安の訴えとは読まない
        : /心配(?:しないで|せんで|いらない|ない)|大丈夫/.test(t) && !/怖|こわ|不安/.test(t) ? ''
        : /不安|怖|こわ|心配/.test(t) ? '不安の訴えがあり、何が不安かを確かめて対応する手がかりになる'
        // v.290: 「会社に迷惑がかかる」は仕事上の役割への心配であり、一つの発言から自尊心の低下までは推測しない
        : /迷惑|休む|休ん/.test(t) && /仕事|会社|職場|休む|休ん/.test(t) ? '入院により仕事上の役割を果たせないことを心配している'
        : /面倒|続けられ|自信がない/.test(t) ? '継続的な自己管理に負担感を抱いており、そのことを言葉で表出できている'
        // v.311: 「情けない」は自分の今の状態への否定的な受け止めであり、遠慮とは読まない（一つの言葉から気持ちを決めない）
        : /情けな|悔し|みじめ/.test(t) && !/遠慮|頼れ|申し訳/.test(t) ? '今の自分の状態を否定的に受け止めている可能性があり、その思いを本人に確かめる必要がある'
        : /遠慮|頼れ|申し訳/.test(t) ? '他者に頼ることへの遠慮があり、援助を求めにくい可能性がある'
        : /早く|したい|行きたい|会いたい|帰りたい|頑張/.test(t) ? '回復や自立への意欲があり、これが関わりの手がかりになる'
        : /眠れた|楽になっ|ひどくなく|軽くなっ|和らい/.test(t) ? (/痛/.test(t) ? '痛みが和らぐとともに休息がとれるようになってきている' : '休息がとれるようになってきている')
        : /痛く(?:な|も)|痛みは?(?:な|無)|痛みの訴えはな/.test(t) ? ''
        // v.300: 「少し痛いけど大丈夫」は、痛みを耐えられる程度と受け止めている言葉（苦痛が行動を妨げているとは読まない）
        : /痛|つら|苦し/.test(t) && /大丈夫|我慢できる|平気|耐えられ|気にならな/.test(t) ? '痛みはあるが、本人は耐えられる程度と受け止めており、痛みの変化を続けて確かめる必要がある'
        : /痛|つら|苦し/.test(t) ? '苦痛が本人の行動や休息に影響している'
        : /眠れ(?:な|ず)/.test(t) ? '十分な休息がとれていない' : '';
      if (!all.length) {
        // v.317: faith/values with no record and nothing conflicting with treatment is judged met (owner rule); say why instead of asking to check
        if (a.noRecord && verdict === 'met') { para.push(`${name}に分類された記録はない。治療や療養生活と食い違う信仰・価値観（輸血・食事の戒律・治療や延命についての考えなど）の記録もないことから、現時点で治療や療養生活への影響はないと考える。`); para.push(`以上から、${name}は${vWord}と判断する。`); }
        else para.push(`この欲求に分類された情報がまだない。${name}について、入院前の生活と入院後の状態を確認する必要がある。`);
      } else {
        const EVENT_RE = /骨折|救急車|搬送|受傷|診断|術式|手術|人工|置換/;
        // Admission-day records (主訴・受傷の経緯・診断) describe why the patient came in, not the life before admission.
        const atAdmission = i => /入院時|入院日|入院当日/.test(String(i.timestamp || '')) || i.fieldLabel === '主訴' || i.fieldLabel === '診断名';
        const events = preSet.filter(i => (EVENT_RE.test(i.text) || atAdmission(i)) && !/既往|通院|^氏名[:：]/.test(String(i.text).normalize('NFKC')) && !/既往/.test(String(i.fieldLabel || '')) && !focusIsHeadingCard(i)).sort((x, y) => (x.fieldLabel === '診断名') - (y.fieldLabel === '診断名')).slice(0, 3);
        const preAll = preSet.filter(i => (i.type === 'o' || i.type === 's') && !focusNotRecord(i) && !events.includes(i) && !focusIsHeadingCard(i) && !/^氏名[:：]/.test(String(i.text).normalize('NFKC')) && !/^\s*(?:常用薬|内服薬|持参薬|服用薬|内服中の薬)/.test(String(i.text).normalize('NFKC')) && !/^(?:常用薬|内服薬|持参薬)$/.test(String(i.fieldLabel || '')) && !(typeof cvOffTopic === 'function' && cvOffTopic(needId, i.text)) && !(EVENT_RE.test(i.text) && !/既往|通院/.test(i.text))).slice(0, 5);
        const dayOf = i => (typeof suffDayOf === 'function' ? suffDayOf(i) : null);
        const postRows = postAll.filter(i => !focusNotRecord(i) && !/[〜~]\s*術後\d+日目まで/.test(i.text) && !(typeof isAssessmentBackgroundItem === 'function' && isAssessmentBackgroundItem(i)) && !(typeof cvHeadingOnly === 'function' && cvHeadingOnly(i)) && !(typeof cvOffTopic === 'function' && cvOffTopic(needId, i.text)));
        // 1. 入院前の生活
        if (preAll.length) {
          // v.286: 入院前の事実が多いときは、一文が長くなりすぎないよう、約100字ごとに文を分ける
          const parts = preAll.map(i => `${focusFact(i.text, 50, i)}${lab(i)}`), chunks = [[]];
          parts.forEach(x => { const cur = chunks[chunks.length - 1]; if (cur.length && (cur.join('、').length + x.length > 100)) chunks.push([x]); else cur.push(x); });
          para.push(chunks.map((c, k) => `${k ? 'また、' : '入院前は、'}${c.join('、')}。`).join(''));
        }
        // No pre-admission record: say nothing here; the judgment sentence names what is missing when it matters.

        if (events.length) para.push(`今回は、${events.map(i => `${focusFact(i.text, 50)}${i.fieldLabel === '診断名' ? 'と診断された' : ''}${lab(i)}`).join('。')}。`);
        // 2. 疾患・治療と身体への影響（患者の記録に根拠があるものだけ）
        // A problem is explained once, in its main need (the first related need); other needs refer to it instead of repeating it.
        const isHome = p => !(p.relatedNeeds || []).length || p.relatedNeeds[0] === needId;
        // When the reasoning step below already explains the same problem from the record, the map chain is not repeated.
        const byTopic = p => reasons.slice(0, 2).some(r => r.topic.plan.test(p.problem));
        const chains = established.filter(p => isHome(p) && !byTopic(p)).slice(0, 2).map(p => ({ p, ch: focusMapChainRoles(cp, focusMapNodeOf(cp, p)).causes.filter(c => !/エリクソン|ロイ[：:]|マズロー|\s対\s/.test(String(c))) })).filter(x => x.ch.length);
        if (chains.length) para.push(chains.map(x => `${cl(x.p.problem, 30).replace(/リスク状態.*$/, '').replace(/の$/, '')}の${stat(x.p).kind === 'actual' || !/リスク/.test(x.p.problem) ? '関連因子' : '危険因子'}として、${x.ch.slice().reverse().map(focusAsNoun).join('、')}が挙げられる`).join('。また、') + '。');
        const away = awayP;
        if (away.length) para.push(`${away.map(p => `「${focusNeedName(focusHomeNeed(p, cp))}」の項で述べた${cl(p.problem, 30)}`).join('、')}が、この欲求にも関わっている。`);
        // v.311: 推論の型（推論→定義・病態→この患者の要因→反証→不足情報）は、ひとまとまりの段落として順番を保つ
        // v.331: when the problem is set as an actual problem, the reasoning does not say it is only possible (one certainty per problem)
        const setActual = r => established.some(p => r.topic.plan.test(String(p.problem)) && !/リスク|おそれ/.test(String(p.problem)));
        // v.335: a recorded age under 70 is known: 「高齢」 is then not listed as unknown
        const ageRec = (() => { for (const i of (cp.items || [])) { const m = String(i && i.text || '').normalize('NFKC').match(/(?<!(?:夫|妻|息子|娘|長女|長男|次女|次男|母|父|孫|兄|姉|弟|妹|家族)[^。、\n]{0,3})(\d{1,3})\s*歳/); if (m) return Number(m[1]); } return null; })();
        const fixAge = r => (ageRec !== null && ageRec < 70 ? { ...r, possible: (r.possible || []).filter(l => l !== '高齢') } : r);
        reasons.slice(0, 2).forEach(r0 => { const r = fixAge(r0.status === 'suspected' && setActual(r0) ? { ...r0, status: 'supported' } : r0); const blk = crNarrative(r, data.labels, { surgical: typeof isSurgicalPatient === 'function' && isSurgicalPatient(cp) }); if (blk.length) para.push(FOCUS_REASON_MARK + blk.join('')); });
        // v.284: 変化（注意機構の時間方向）：この欲求の記録の中で、同じ測定の最初と最後を比べて改善・悪化を一文にする。
        // 悪化しているときは、その測定の概念を起こす側の記録（注意で選んだもの）を原因の候補として添える。
        if (typeof ctxTrends === 'function') {
          try {
            ctxTrends(all).slice(0, 2).forEach(t => {
              let cause = '';
              if (!t.good && typeof ctxFactorsFor === 'function') {
                const f = ctxFactorsFor(t.name === 'NRS' ? '疼痛' : t.name, all, 1)[0];
                if (f) cause = `。背景に${f.label}（${focusClip(f.fact, 24)}${focusLabelsOf([f.id], data.labels)}）が関わっている可能性がある`;
              }
              para.push(`${t.sentence}${focusLabelsOf(t.ids, data.labels)}${cause}。`);
            });
          } catch (e) { /* 変化の文は補助 */ }
        }
        // v.288: 定型文による解釈・原因・強み・予測（語の組み合わせ。事実は注意機構が記録から選ぶ）
        if (typeof apComposeNeed === 'function') {
          try {
            const recordText = [cp.sourceText, ...(cp.items || []).filter(i => !i.deleted).map(i => i.text)].join('\n');
            const ap = apComposeNeed(all, needId, id => focusLabelsOf([id], data.labels), { record: recordText, allItems: (cp.items || []).filter(i => i.type !== 'unnecessary') });
            ap.forEach(x => para.push(x));
            focusGenMeta = ap.meta || [];
          } catch (e) { /* 定型文は補助 */ }
        }
        // Pain is read in the need whose function it disturbs (owner rule): outside 姿勢, where the pain itself is reasoned out,
        // one sentence says how pain affects this need, citing the records.
        let painHits = [];
        if (needId !== 4 && typeof detectMultipleHendersonTags === 'function') {
          const PAIN_WORD = /疼痛|痛み(?!止め|どめ)|痛い|痛く|痛かった|創痛|ペインスケール|NRS/;
          const NO_PAIN = /(?:痛み|疼痛|創痛)(?:は|も)?(?:なし|ない|なく|ひどくな|みられず|見られず|落ち着)|疼痛増強(?:なし|なく|見られず)/;
          const hits = [];
          postAll.forEach(i => String(i.text || '').normalize('NFKC').split(/[。\n]/).forEach(cl => {
            if (!PAIN_WORD.test(cl) || NO_PAIN.test(cl)) return;
            // v.300: 食事の欲求では、食べる・口・飲み込みに関わる痛みだけを挙げる（授乳時の乳頭痛などを食事への影響にしない）
            const ok = (needId !== 2 || /食|口|噛|飲み込|嚥下|咀嚼|味|喉|のど/.test(cl)) && ([2, 5, 6, 8].includes(needId) ? Array.from(detectMultipleHendersonTags(cl)).includes(needId) : (typeof painEffectNeeds === 'function' && painEffectNeeds(cl).includes(needId)));
            if (ok) hits.push({ i, cl: cl.replace(/^[^「]*?[:：]\s*/, '').trim() });
          }));
          painHits = hits;
        }
        // 3. 入院後の変化（日ごと。新しい所見ほど後ろ）
        // Rows used in the day-by-day narrative: drop lab lines with reference ranges and, when the need has a domain vocabulary,
        // prefer the records that speak about this need (an antibiotic order is not part of the cleanliness course).
        const DOM = typeof SUF_MET_DOMAIN !== 'undefined' ? SUF_MET_DOMAIN[needId] : null;
        const narr0 = postRows.filter(i => !/[(（]基準値[:：]/.test(String(i.text).normalize('NFKC')) && !focusIsHeadingCard(i));
        const narrRows = DOM && narr0.some(i => DOM.test(String(i.text))) ? narr0.filter(i => DOM.test(String(i.text)) || i.type === 's') : narr0;
        const dated = narrRows.filter(i => dayOf(i) !== null).sort((x, y) => dayOf(x) - dayOf(y));
        const byDay = new Map(); dated.forEach(i => { if (!byDay.has(dayOf(i))) byDay.set(dayOf(i), []); byDay.get(dayOf(i)).push(i); });
        const dayKeys = [...byDay.keys()].slice(-3);
        // The day is named the way the record names it (術後2日目・産褥2日目・入院3日目); a bare number only when nothing says.
        const dayWord = d => { const ts = (byDay.get(d) || []).map(i => String(i.timestamp || '').normalize('NFKC').match(/(術後|産褥|入院|病日|治療)\s*(?:第)?\s*\d+\s*日目?/)).find(Boolean); return ts ? `${ts[1]}${d}日目` : (typeof isSurgicalPatient === 'function' && isSurgicalPatient(cp) ? `術後${d}日目` : `${d}日目`); };
        // The course is told through the findings the judgment rests on (one or two per day, oldest first), joined by how
        // they changed, instead of listing every record of the day.
        const byId = new Map(all.map(i => [String(i.id), i]));
        const STAGE_NAME = { '-3': '入院時', '-2': '術前', '-1': '手術当日' };
        const stageOf = i => { const d = dayOf(i); if (d !== null) return d; const ts = String(i.timestamp || '').normalize('NFKC'); return /入院時|入院日|入院当日/.test(ts) ? -3 : /術前|手術前/.test(ts) ? -2 : /手術当日|術中/.test(ts) ? -1 : null; };
        // Every dated in-hospital record that shows the need met or unmet (the same card-level reading the judgment uses), so an
        // earlier unmet day stays visible next to a later improvement.
        const cardVerdict = i => { try { return typeof sufficiencyCardVerdict === 'function' ? sufficiencyCardVerdict(i, needId, 'post') : null; } catch (e) { return null; } };
        const fromCards = postAll.map(i => ({ i, r: cardVerdict(i) })).filter(x => x.r && (x.r.v === 'met' || x.r.v === 'unmet') && x.r.clause).map(x => ({ id: x.i.id, text: x.r.clause, pol: x.r.v === 'unmet' ? 'ng' : 'ok' }));
        const fromFacts = [...((a.facts && a.facts.against) || []).map(f => ({ ...f, pol: 'ng' })), ...((a.facts && a.facts.for) || []).map(f => ({ ...f, pol: 'ok' }))];
        // v.300: 看護師の説明・指導の内容（「〜したら受診すること」「〜するよう説明した」）は、患者の状態の経過として語らない
        // 学生・看護師の解釈（「〜が課題である」「〜のリスクがある」）も、記録された経過として語らない
        const NURSE_ACT = /(?:する|しない|受診する|連絡する|伝える|控える)こと$|よう(?:に)?(?:説明|指導|促し)|(?:説明|指導)(?:した|を行った|実施)?$|伝えた|促した|課題である$|課題$|リスクが(?:ある|高い)$|と考え(?:る|られる)$|と思われる$/;
        const evList = [...fromCards, ...fromFacts]
          .map(f => ({ ...f, item: byId.get(String(f.id)) })).filter(f => f.item && stageOf(f.item) !== null && f.text && !NURSE_ACT.test(String(f.text).replace(/[。\s]+$/, '')) && focusClauseInDaySentence(f.text, f.item) && !focusNotRecord(f.item) && !(typeof afFromNurseAct === 'function' && afFromNurseAct(f.item, f.text)))
          .filter(f => focusClauseFitsNeed(f.text, f.item, needId))
          .filter((f, k, arr) => arr.findIndex(g => String(g.id) === String(f.id)) === k);
        const evDays = [...new Set(evList.map(f => stageOf(f.item)))].sort((x, y) => x - y).slice(-3);
        const citedIds = new Set();
        const dayName = d => { if (STAGE_NAME[String(d)]) return STAGE_NAME[String(d)]; const ts = evList.filter(f => stageOf(f.item) === d).map(f => String(f.item.timestamp || '').normalize('NFKC').match(/(術後|産褥|入院|病日|治療)\s*(?:第)?\s*\d+\s*日目?/)).find(Boolean); return ts ? `${ts[1]}${d}日目` : (typeof isSurgicalPatient === 'function' && isSurgicalPatient(cp) ? `術後${d}日目` : `${d}日目`); };
        // Present tense only for the latest day on record; earlier days are told in the past.
        const latestStage = Math.max(-9, ...postAll.map(i => stageOf(i)).filter(v => v !== null));
        let evNarr = '';
        // A series of one vital sign is told as its trend (体温は術後1日目37.0度・36.8度、術後2日目36.7度と推移している).
        // v.307: 略語（BT・KT・P・BP・RR）で書かれた検温も、同じ値として読む
        const VITAL_ALIAS = { 体温: '(?:体温|BT|KT)', 脈拍: '(?:脈拍|P|HR|PR)', SpO2: 'SpO2', 呼吸数: '(?:呼吸数|RR|R)', 血圧: '(?:血圧|BP)' };
        const VITAL = /^(?:検温[:：]\s*)?(体温|脈拍|SpO2|呼吸数|血圧)/;
        const VITAL_NEED = { 体温: [7], 脈拍: [1], 血圧: [1], SpO2: [1], 呼吸数: [1] };
        let vName = evList.length && evList.every(f => VITAL.test(String(f.text))) ? String(evList[0].text).match(VITAL)[1] : '';
        if (vName && !(VITAL_NEED[vName] || []).includes(needId)) vName = '';
        if (vName && evList.every(f => String(f.text).match(VITAL)[1] === vName)) {
          const valOf = f => ((String(f.item.text).normalize('NFKC').match(new RegExp('(?<![A-Za-z])' + (VITAL_ALIAS[vName] || vName) + '(?![A-Za-z])[^\\d]{0,3}([\\d.\\/]+\\s*(?:度|℃|°C|%|回\\/分|mmHg)?)')) || [])[1] || '').replace(/°C/, '℃');
          evNarr = `${vName}は${evDays.map(d => `${dayName(d)}${evList.filter(f => stageOf(f.item) === d).map(f => { citedIds.add(String(f.id)); return `${valOf(f)}${lab(f.item)}`; }).join('・')}`).join('、')}${evList.length > 1 ? 'と推移している' : `であった`}。`;
        } else if (evDays.length) {
          const polOf = d => evList.some(f => stageOf(f.item) === d && f.pol === 'ng') ? 'ng' : 'ok';
          const frag = (f, last) => {
            citedIds.add(String(f.id)); const l = lab(f.item);
            // v.303: 経過の記録の片側（「→ 術後5日目 車椅子(全介助)」）は、矢印と、前に言った時期の語を外す
            let clause = String(f.text).replace(/^[「『]|[」』]$/g, '').replace(/^\s*[→⇒]\s*/, '').replace(/^(?:術後|産褥|入院|病日)\s*\d+\s*日目?\s*/, '');
            // v.290: 部位などを落とした断片（「に直径2cmの潰瘍がある」）は、記録の一文から主語を補う
            if (/^[にをがはでへ]/.test(clause.trim())) { const whole = focusFact(f.item.text, 30, f.item); const head = whole.split(/[、。]/)[0]; if (head && head.length < 40) clause = head; }
            // v.300: 語だけの断片（「喘鳴」）は、その語を含む記録の一節に広げる（「喘鳴は軽度となった」）
            if (clause.replace(/[「」\s]/g, '').length <= 4) { const key0 = clause.replace(/[「」\s]/g, ''); const seg = String(f.item.text).normalize('NFKC').split(/[。\n]/).map(x => x.trim()).find(x => key0 && x.includes(key0) && x.length > key0.length); if (seg && seg.length <= 40) clause = seg; }
            // A patient's words are quoted as spoken: the quotation in the card that contains the evidence clause.
            const quotes = String(f.item.text || '').normalize('NFKC').match(/「[^」]{2,60}」/g) || [];
            const key = clause.replace(/[「」『』]/g, '').slice(0, 6);
            const quote = quotes.find(q => q.includes(key)) || (f.item.type === 's' && quotes.length === 1 ? quotes[0] : '');
            if (quote) return `${quote}${l}と${last ? '話している' : '話していた'}`;
            // v.300: 本人の言葉（S）で「」のない記録は、言葉として引く（地の文に「〜である」を付けない）
            if (f.item.type === 's' && !/(?:と話す|と話した|と訴え|と発言|と言う|と言った)/.test(clause)) return `「${clause.replace(/[「」。]/g, '')}」${l}と${last ? '話している' : '話していた'}`;
            return `${focusPredicate(focusWholeClause(clause.replace(/[「」]/g, ''), f.item.text), last, l)}`;
          };
          const sentences = evDays.map((d, k) => { const fs = evList.filter(f => stageOf(f.item) === d).sort((x, y) => (x.pol === polOf(d) ? 0 : 1) - (y.pol === polOf(d) ? 0 : 1)).slice(0, 2); const last = k === evDays.length - 1 && d === latestStage; return `${dayName(d)}は${fs.map((f, n) => frag(f, last && n === fs.length - 1)).join('。また、').replace(/。また、([^。]*)$/, '。また、$1')}`; });
          let turns = 0;
          evNarr = sentences.reduce((acc, cur, k) => !k ? cur : acc + (polOf(evDays[k - 1]) !== polOf(evDays[k]) ? (turns++ ? '。しかし、' : '。一方、') : '。') + cur, '') + '。';
          // v.325: 「改善」「悪化」 compare the same thing (a shared concept between the first and the last day), not two unrelated records
          const sameThing = (() => { if (typeof edConcepts !== 'function') return true; const cs = d => new Set(evList.filter(f => stageOf(f.item) === d).flatMap(f => [...edConcepts(f.item.text, true)])); const a0 = cs(evDays[0]), a1 = cs(evDays[evDays.length - 1]); return [...a0].some(k => a1.has(k)); })();
          if (!sameThing) { /* different things on different days: no overall direction */ }
          else if (evDays.length > 1 && polOf(evDays[0]) === 'ng' && polOf(evDays[evDays.length - 1]) === 'ok') evNarr += '経過とともに改善している。';
          // 「悪化」 is said of body functions; for understanding, communication, roles and the like a new issue has appeared instead.
          else if (evDays.length > 1 && polOf(evDays[0]) === 'ok' && polOf(evDays[evDays.length - 1]) === 'ng') evNarr += (evDays[0] <= -2 && evDays[evDays.length - 1] >= -1 && typeof isSurgicalPatient === 'function' && isSurgicalPatient(cp)) ? '術前の状態と比べて、術後に新たな課題が出てきている（手術の侵襲や術後の治療による変化で、術前からの悪化とは区別する）。' : [1, 2, 3, 4, 5, 6, 7, 8, 9].includes(needId) ? '経過とともに悪化している。' : (typeof isSurgicalPatient === 'function' && isSurgicalPatient(cp) ? '術後になって新たな課題が出てきている。' : '入院後に新たな課題が出てきている。');
        }
        // 計画の行（「計画：1. …」）も患者の記録ではないので入れない
        const dayCards = d => byDay.get(d).filter(i => !focusIsHeadingCard(i) && !focusNotRecord(i) && !(typeof afNurseFacts === 'function' && afNurseFacts(i).length && afNurseFacts(i).length === afFactsOfItem(i).length) && !(typeof afFromNurseAct === 'function' && afFromNurseAct(i, focusFact(i.text, 45))));
        if (evNarr) para.push(evNarr);
        // v.309: 医療者の関わりだけの記録（説明・指導）は、日ごとの経過に入れない（別の文で述べる）
        else if (dayKeys.length && dayKeys.some(d => dayCards(d).length)) para.push(dayKeys.filter(d => dayCards(d).length).map(d => `${dayWord(d)}は、${dayCards(d).slice(0, 2).map((i, k, arr) => (k === arr.length - 1 && !/[「」]/.test(i.text) && !/[うくすつぬむぶぐて]$/.test(focusFact(i.text, 45).replace(/[。.、\s]+$/, '')) ? focusPredicate(focusFact(i.text, 45), d === dayKeys[dayKeys.length - 1], lab(i)) : `${focusFact(i.text, 45)}${lab(i)}`)).join('、')}`).join('。') + `。${(prog.dims && prog.dims.some(d => d.dir !== 'same')) ? '' : prog.value === 'improving' ? '前の日と比べて改善がみられる。' : prog.value === 'worsening' ? '前の日と比べて悪化がみられる。' : ''}`);
        else if (narrRows.some(i => !(typeof afFromNurseAct === 'function' && afFromNurseAct(i, focusFact(i.text, 45))))) para.push(`入院後は、${narrRows.filter(i => !(typeof afFromNurseAct === 'function' && afFromNurseAct(i, focusFact(i.text, 45)))).slice(0, 3).map(i => `${focusFact(focusPatientText(i), 45)}${lab(i)}`).join('、')}。`);
        // Pain that disturbs this need and is not already part of the course above.
        const painPick = painHits.filter(h => !citedIds.has(String(h.i.id))).slice(-2);
        if (painPick.length) para.push(`${evNarr ? 'また、' : ''}${painPick.map(h => `${focusFact(h.cl, 40)}${lab(h.i)}`).join('、')}と、痛みが${name}にも影響している。`);
        // 4. 個別的な解釈（患者の言葉の意味・強み）
        const words = postAll.concat(preSet).filter(i => i.type === 's').map(i => { const q = String(i.text).match(/「([^」]{3,60})」/); return q ? { i, q: q[1], m: sMeaning(q[1]) } : null; }).filter(x => x && x.m).slice(0, 3);
        // One sentence per meaning: several quotes with the same meaning are cited together instead of repeating the interpretation.
        const byMeaning = [];
        words.forEach(x => { const g = byMeaning.find(b => b.m === x.m); if (g) g.list.push(x); else byMeaning.push({ m: x.m, list: [x] }); });
        byMeaning.forEach((g, k) => { const fresh = g.list.filter(x => !citedIds.has(String(x.i.id))); const ref = g.list.filter(x => citedIds.has(String(x.i.id))); const shown = x => para.some(p => p.includes(x.q.slice(0, 10))); const toQuote = g.list.filter(x => !shown(x)), toPoint = g.list.filter(shown); const parts = [...(toQuote.length ? [`${toQuote.map(x => `「${cl(x.q, 40)}」${lab(x.i)}`).join('、')}という言葉`] : []), ...(toPoint.length ? [`${toPoint.length > 1 ? 'これらの言葉' : 'この言葉'}${toPoint.map(x => lab(x.i)).join('')}`] : [])]; void fresh; void ref; para.push(`${k === 0 ? '' : 'また、'}${parts.join('や')}から、${g.m}と考える。`); });
        const okDims = (dims || []).filter(d => d.state === 'ok').map(d => d.label);
        const strengths = (a.facts && a.facts.for || []).filter(f => postIds.has(f.id) && /自立|可能|できて|できた|自力|保たれ|良好|問題な|不具合はない/.test(f.text)).slice(0, 2);
        if (okDims.length) para.push(`${okDims.map(focusDimNoun).join('・')}は保たれている。`);
        else if (strengths.length) para.push(`${strengths.map(f => `「${cl(f.text, 40)}」${focusLabelsOf([f.id], data.labels)}`).join('、')}は保たれている。`);
        // v.296: その人らしさ（個別性）。生活習慣・家族・仕事・楽しみ・健康管理の記録を、この欲求のこれからの看護に結びつけて解釈する
        try { focusPersonSentences(cp, needId, para, data.labels).forEach(t => para.push(t)); } catch (e) { /* 個別の解釈は補助 */ }
        // v.309: 看護師の関わり（説明・指導など）は、患者の状態とは分けて述べる。同じ記録に本人の言葉があれば、その反応として添える
        if (typeof afNurseFacts === 'function') {
          const acts = [];
          // 同じ関わりをいくつもの欲求で繰り返さない：その記録の主な欲求（先頭のタグ）と、学び（14）でだけ述べる
          all.forEach(i => { if (needId !== 14 && (i.hendersonIds || [])[0] !== needId) return; const nf = afNurseFacts(i).filter(f => !/(?:訪室|配膳|下膳|検温|巡視|環境整備|測定)(?:した|する|を行う|を行った)?$/.test(String(f.text).replace(/[。\s]+$/, ''))); if (!nf.length) return; const q = (String(i.text).normalize('NFKC').match(/「[^」]{2,50}」/) || [])[0] || ''; acts.push({ i, nf, q, d: stageOf(i) }); });
          acts.sort((x, y) => (x.d === null ? 999 : x.d) - (y.d === null ? 999 : y.d));
          acts.slice(-2).forEach(({ i, nf, q, d }) => {
            const what = cl(nf.map(f => f.text).join('、').replace(/^\s*【?(?:退院指導|服薬指導|栄養指導|生活指導|指導内容|説明内容)】?\s*[:：]\s*/, '').replace(/^(?:看護師|管理栄養士|栄養士|薬剤師|医師|主治医)(?:より|から|が)\s*/, ''), 60);
            const dm = String(i.timestamp || '').normalize('NFKC').match(/(?:入院|術後|産褥|手術後)\s*\d+\s*日目|入院時|入院当日|手術当日|術前/);
            const day = dm ? `${dm[0]}に、` : '';
            const w = what.replace(/^[、\s]+/, '').replace(/[。\s]+$/, '');
            para.push(`医療者の関わりとして、${day}${w}${/(?:説明|指導|教育)$/.test(w) ? 'した' : ''}${lab(i)}。${q ? `これに対して本人は${q}と話している。` : ''}`);
          });
        }
        // 5. 判断と根拠
        // v.292: 判断の根拠に引く記録は、語だけ（「出血」）で、元の記録ではその語が否定されている（「出血なし」）ものを除く
        const evFacts = ((verdict === 'met' ? a.facts && a.facts.for : a.facts && a.facts.against) || []).filter(f => {
          const t = String(f.text || '').replace(/[「」\s]/g, '');
          if (verdict === 'met' || t.length > 6 || typeof ctxFact !== 'function') return true;
          const it = all.find(i => String(i.id) === String(f.id));
          if (!it) return true;
          const c = [...ctxFact(t).concepts], F = ctxFact(it.text);
          return !(c.length && c.every(k => F.negated.has(k)));
        }).filter(f => focusClauseFitsNeed(f.text, all.find(i => String(i.id) === String(f.id)), needId));
        // v.309: 看護師の関わり（説明・指導）の記録は、判断の根拠に引かない（別の文で述べる）
        const ev = quoteOf((evFacts || []).filter(f => { const it = all.find(i => String(i.id) === String(f.id)); return !(it && focusNotRecord(it)) && !(typeof afFromNurseAct === 'function' && it && afFromNurseAct(it, f.text)); }));
        if (verdict === 'unknown') { const why = [...new Set([res.pre && res.pre.need, res.post && res.post.need].filter(Boolean))]; para.push(why.length ? `${name}は、${why.join('うえ、')}ため、現時点では判断できない。` : `${name}の充足を判断するには情報が足りない。`); }
        else if (a.dimensionConflict) para.push(`${a.reason}ため、${name}は${vWord}と判断する。`);
        else if (verdict === 'hold') para.push(`${evNarr ? '' : (ev ? ev + 'という記録があり、' : '')}${name}が満たされているかは、現時点では判断を保留する。`);
        // When every piece of evidence is a pre-admission record already cited above, say so instead of quoting it again.
        else if (evFacts && evFacts.length && evFacts.every(f => preAll.some(i => i.id === f.id)) && phKey === 'all') para.push(`入院前の${name}は${vWord}と判断する。入院後の${name}の状態は記録からは確認できないため、入院による変化を確かめる。`);
        else if (evNarr && (evFacts || []).some(f => citedIds.has(String(f.id)))) para.push(`以上から、${name}は${vWord}と判断する。`);
        else para.push(`${ev ? ev + 'という記録から、' : '以上から、'}${name}は${vWord}と判断する。`);
        // v.334: the verdict (frozen sufficiency reading) and an actual problem set in this need must not read as a contradiction:
        // when the need is on hold or mostly met but a current problem is set here, say that care starts for that problem
        { const act = established.filter(p => stat(p).kind !== 'risk' && (focusHomeNeed(p, cp) === null || focusHomeNeed(p, cp) === needId));
          if ((verdict === 'hold' || verdict === 'met') && act.length) para.push(`\u2062ただし、${act.map(p => focusClip(String(p.problem).replace(/（[^）]*）$/, ''), 20)).join('・')}が今ある問題として挙がっているため、${verdict === 'hold' ? '判定を待たずに' : ''}その援助を始める。`); }
        // 6. 回復を妨げる要因と将来のリスク
        established.filter(p => stat(p).kind !== 'risk').slice(0, 3).forEach((p, k) => { if (p.note) para.push(`${verdict === 'met' && k === 0 ? 'ただし、' : ''}${cl(p.note, 60)}${focusLabelsOf(p.evidenceIds, data.labels)}ため、${cl(p.problem, 30)}が現在の問題である。`); });
        const riskP = established.filter(p => stat(p).kind === 'risk').slice(0, 3);
        // v.300: 手術をしていない患者には、術後の合併症を予測に挙げない
        const surgicalPt = typeof isSurgicalPatient === 'function' && isSurgicalPatient(cp);
        const comp = typeof complicationCandidates === 'function' && verdict !== 'met' ? complicationCandidates(cp, needId, all.map(i => i.text).join(' ')).filter(c => surgicalPt || !/術後|術中|手術/.test(c)).slice(0, 2) : [];
        if (riskP.length || comp.length) para.push(`今後は${(() => { const rs = riskP.map(p => focusRiskOutcome(cp, p) || cl(String(p.problem).replace(/[（(][^）)]*[）)]/g, '').replace(/(?:の)?リスク(?:状態)?$/, ''), 30)); const root = t => String(t).replace(/リスク状態.*$|（.*$/, '').replace(/^.*の/, '').replace(/[・･]/g, '').slice(0, 4); const extra = comp.map(c => String(c).replace(/（.*$/, '')).filter(c => !rs.some(r => root(r) && c.replace(/[・･]/g, '').includes(root(r).replace(/[・･]/g, '')))); const dom = t => /無気肺|肺炎|呼吸|肺/.test(t) ? 'r' : /イレウス|腸閉塞|消化管|縫合不全/.test(t) ? 'g' : /出血/.test(t) ? 'b' : /血栓|塞栓/.test(t) ? 'v' : /感染|創/.test(t) ? 'i' : ''; const all = [...rs, ...extra].filter((v, k, arr) => arr.indexOf(v) === k); return all.filter(t => !(/合併症$/.test(t) && dom(t) && all.some(o => o !== t && !/合併症$/.test(o) && dom(o) === dom(t)))); })().join('、')}を起こすおそれがある。予防と早期発見のため、観察を続ける。`);
        // v.307: 「階段は息が切れる」は症状の記録であって生活環境ではない
        const life = preSet.concat(postAll).find(i => /階段|2階|二階|一人暮らし|独居|段差|エレベーター|布団をひ/.test(i.text) && !/痛|息|苦し|切れ|疲れ|動悸|ふらつ/.test(i.text));
        if (life && verdict !== 'met') para.push(`退院後は「${cl(life.text, 40)}」${lab(life)}という生活環境に合わせて、安全な動作と移動の方法を身につける必要がある。`);
        // 7. 必要な看護
        const ops = [...new Set(established.flatMap(p => (p.op || []).slice(0, 2)).map(t => cl(t, 40).replace(/(?:を|について)?(?:観察|確認|測定|把握)(?:する)?$/, '').replace(/を?、?まず[、]?.*$/, '')))].filter(t => t && !/(?:する|して|にする|記録して|て)$|基準にする|記録して/.test(t)).slice(0, 3);
        if (ops.length && verdict !== 'met') para.push(`優先して${ops.join('、')}を観察し、患者の自立度を確認したうえで、必要な部分に援助を行う。`);
        const lack = (dims || []).filter(d => d.state === 'none').map(d => d.label);
        if (lack.length && verdict !== 'unknown') para.push(`${lack.join('・')}の記録がないため、確認して判断を確かにする。`);
        // v.308 教科書の表4-5の視点のうち、記録にないもの（表の順に3つまで）
        const vpMiss = typeof needViewpointsMissing === 'function' ? needViewpointsMissing(needId, all.map(i => i.text).join('\n'), 3) : [];
        // v.311: 不足情報の重要度：概ね満たされていて問題もない欲求では、視点の不足は参考程度（低）なので書かない。推論の型で不足情報を書いた欲求では2つまで
        const vpShow = verdict === 'met' && !established.length ? [] : vpMiss.slice(0, para.some(x => /記録にない情報として/.test(x)) ? 2 : 3);
        if (vpShow.length) para.push(`アセスメントの視点のうち、${vpShow.map(v => `「${v.label.replace(/（[^）]*）/g, '')}」`).join('')}の記録がないため、確認する。`);
        if (candidates.length) para.push(`${candidates.map(p => cl(p.problem, 24)).join('、')}は、根拠となる記録がそろっておらず、確認が必要である。`);
      }
      // v.312: 記録どうしの関係（関連づけ）と核の一文
      const rel = typeof afRelations === 'function' ? afRelations(cp, needId, data.labels) : null;
      if (rel) { rel.relations.forEach(r => para.push('\u2064' + r.text)); if (rel.core) para.push('\u2062' + rel.core); }
      // v.319: calculated values (BMI, energy intake vs requirement, urine per kg, fluid balance, oxygen-carrying capacity)
      // v.324: one reasoning structure (what each engine found) for the self-check and the care plan
      const core = { calc: [], chain: [], counters: {}, treat: [], restrict: [], voice: [], home: '', problems: established, missing: false };
      if (typeof calcSentences === 'function') { try { calcSentences(cp, needId, data.labels).forEach(t => { core.calc.push(t); para.push('\u2064' + t); }); } catch (e) { /* calculation is optional */ } }
      // v.320: multi-step causal chain (cause of the cause) for the problems whose home is this need; counter-evidence from the reasoning step limits the claim
      if (typeof chainSentences === 'function') {
        try {
          const counters = {};
          reasons.forEach(r => { const k = chConceptOf(r.topic.label) || chConceptOf(r.topic.plan.source); if (k && r.counter.length && !counters[k]) counters[k] = `${crNoun(r.counter[0].label)}${focusLabelsOf(r.counter[0].ids, data.labels)}`; });
          core.counters = counters;
          chainSentences(cp, needId, established, data.labels, counters).forEach(c => { core.chain.push(c); para.push('\u2063' + c.text); });
        } catch (e) { /* chains are optional */ }
      }
      // v.321: drugs (purpose, action, what to watch, observed side effect) and general anaesthesia (effect within its period, recovery findings)
      if (typeof txDrugSentences === 'function') {
        try { txDrugSentences(cp, needId, data.labels).forEach(t => { core.treat.push(t); para.push('\u2063' + t); }); const ga = txAnesthesiaSentence(cp, needId, data.labels); if (ga) { core.treat.push(ga); para.push('\u2063' + ga); } } catch (e) { /* optional */ }
      }
      // v.322: why a treatment restriction is set and what it affects; ADL broken into component actions
      if (typeof restrictionSentences === 'function') {
        try { restrictionSentences(cp, needId, data.labels).forEach(t => { core.restrict.push(t); para.push('\u2063' + t); }); const adl = adlBreakdown(cp, needId, data.labels); if (adl) para.push('\u2064' + adl); } catch (e) { /* optional */ }
      }
      // v.323: the background of the patient's words; life before admission compared with the body now (home dangers)
      if (typeof lifeQuoteSentences === 'function') {
        try { lifeQuoteSentences(cp, needId, data.labels).forEach(t => { core.voice.push(t); para.push('\u2064' + t); }); const lc = lifeCompare(cp, needId, data.labels); if (lc) { core.home = lc; para.push('\u2064' + lc); } } catch (e) { /* optional */ }
      }
      // v.335: one state with all its recorded causes; eating broken into its actions; the patient's and the family's wishes
      if (typeof rcMultiCause === 'function') {
        try { const ck = typeof ckCauseSentences === 'function' && (verdict !== 'met' || established.length) ? ckCauseSentences(cp, needId, data.labels, 2, established) : []; const mc = ck.length ? '' : rcMultiCause(cp, needId, data.labels); if (ck.length) ck.forEach(t => para.push('\u2064' + t)); else if (mc) para.push('\u2064' + mc); else rcMultiCauseGeneral(cp, needId, established, data.labels).forEach(t => para.push('\u2064' + t)); if (needId === 2) { const ep = rcEatingParts(cp, data.labels); if (ep) para.push('\u2064' + ep); } else { const fp = rcFuncParts(cp, needId, data.labels); if (fp) para.push('\u2064' + fp); }
          // v.337: Henderson's three sources (strength, will, knowledge) when the need is not met or has a present problem here
          if (verdict === 'unmet' || established.some(p => stat(p).kind !== 'risk')) rcThreeSources(cp, needId, data.labels, verdict === 'unmet').forEach(t => para.push('\u2064' + t)); } catch (e) { /* optional */ }
      }
      if (typeof lifeWishGap === 'function') { try { const wg = lifeWishGap(cp, needId, data.labels); if (wg) para.push('\u2064' + wg); } catch (e) { /* optional */ } }
      core.missing = para.some(x => /記録にない情報として|の記録がないため/.test(x));
      const usedLabels = rel ? new Set([...rel.usedIds].map(id => data.labels[id]).filter(Boolean)) : null;
      const bp = typeof jdBuild === 'function' ? jdBuild(cp, needId, { labels: data.labels, verdict, established, stat, reasons, rel, all }) : null;
      const analysis = focusUnify(para, needId, usedLabels, bp && typeof jdShape === 'function' ? (u => jdShape(u, bp, data.labels)) : null);
      const integration = [];
      if (!all.length && a.noRecord && verdict === 'met') integration.push(`${name}は${vWord}。現時点で看護問題は挙がらない。`);
      if (all.length) {
        // v.305: 判断できる情報が足りないときは、経過の向きを添えない
        const prgW = prog.label && prog.value !== 'unknown' && verdict !== 'unknown' ? `（${prog.label}）` : '';
        const ngDims = (dims || []).filter(d => d.state === 'ng').map(d => d.label);
        // v.305: 経過で悪くなった側面（摂取量が8割→2割）は「保たれている」と言わない
        const worseL = new Set(((prog && prog.dims) || []).filter(d => d.dir === 'worse').map(d => ({ 摂取: '実際の摂取量', assist: '自分で食べられるか' })[d.key]).filter(Boolean));
        const okD = (dims || []).filter(d => d.state === 'ok' && !worseL.has(d.label)).map(d => d.label);
        const actualP = established.filter(p => stat(p).kind !== 'risk'), riskP2 = established.filter(p => stat(p).kind === 'risk');
        let t = `${name}は${vWord}${prgW}。`;
        // v.305: 経過の判定の根拠（事実の変化）を一文で示す。比べられる記録が2つの日にある側面だけ
        const pText = focusProgressText(prog, data.labels);
        if (pText && !/経過とともに改善している|前の日と比べて/.test(analysis)) t += pText;
        if (verdict !== 'unknown') {
          // v.303: 概ね満たされているときに「未充足の要因」とは書かない（判定と本文を食い違わせない）
          if (ngDims.length) t += verdict === 'met' ? `ただし、${ngDims.map(l => l.replace(/か$/, 'かどうか')).join('・')}の点では、まだ課題が残る。` : `主な未充足の要因は${ngDims.join('・')}である。`;
          if (okD.length) t += `一方、${okD.map(focusDimNoun).join('・')}は保たれている。`;
          if (actualP.length) t += `今ある問題は${actualP.map(p => focusClip(p.problem, 24)).join('、')}で、`;
          if (riskP2.length) t += `${actualP.length ? '加えて' : ''}${riskP2.map(p => focusClip(String(p.problem).replace(/（[^）]*）$/, ''), 24).replace(/(?:の)?リスク(?:状態)?$/, '')).join('、')}の発生を予防する必要がある。`;
          else if (actualP.length) t += '解消に向けた援助が要る。';
          if (established.length && [2, 3, 4, 6, 8].includes(needId) && actualP.length) t += `行える動作は本人に任せ、できない部分を補う援助を${established.length > 1 ? '優先順位をつけて' : ''}進める。`;
          // v.307: 問題が挙がっているときに「挙がらない」と書かない
          else if (verdict === 'met' && !established.length) t += '現時点で看護問題は挙がらない。';
        }
        integration.push(t);
      }
      // v.286: 同じ欲求の中で、前の問題と同じ内容の欄は「#nと同じ」と書く（同じ文を繰り返さない）
      const prevF = {};
      const sameF = (field, val, i) => { const arr = prevF[field] = prevF[field] || []; const k = val ? arr.indexOf(val) : -1; arr[i] = val; return k >= 0 && k < i ? `#${k + 1}と同じ` : val; };
      let problem = established.length
        ? `${focusConclusion(cp, established, reasons, needId, stat)}\n` + established.map((p, i) => { if (focusHomeNeed(p, cp) !== null && focusHomeNeed(p, cp) !== needId) return `#${i + 1} ${p.problem}（${stat(p).label}・詳しくは「${focusNeedName(focusHomeNeed(p, cp))}」の項）`; const rl = focusMapChainRoles(cp, focusMapNodeOf(cp, p)); const ch = rl.causes; const own = ((p.design && p.design.patientFactors) || []).filter(x => !ch.some(c => c.includes(x.label))).slice(0, 3).map(x => `${x.label}（${focusClip(String(x.fact).replace(/[●◎]\s*/g, '').split('。')[0], 22)}${focusLabelsOf([x.id], data.labels)}）`); const evl = [...new Set((p.evidenceIds || []).map(id => data.labels[id]).filter(Boolean))]; const isAct = t => (FOCUS_ACT_RE.test(String(t)) || FOCUS_DEVICE_RE.test(String(t))) && !FOCUS_FINDING_RE.test(String(t)) && !/「/.test(String(t)); const both = [...new Set([...rl.symptoms, ...rl.interventions])]; const syms = both.filter(t => !isAct(t)); const ints = both.filter(isAct); const ownNames = ((p.design && p.design.patientFactors) || []).filter(x => !ch.some(c => c.includes(x.label))).slice(0, 3).map(x => x.label).join('・'); const oth = (p.relatedNeeds || []).filter(n => n !== needId).map(n => focusNeedName(n)); return `#${i + 1} ${p.problem}（${stat(p).label}）${ch.length ? `\n　関連要因：${sameF('ch', ch.slice().reverse().join('、'), i)}` : ''}${own.length ? `\n　この患者の要因：${sameF('own', own.join('、'), i).replace(/^(#\d+と同じ)$/, `$1（${ownNames}）`)}` : ''}${syms.length ? `\n　症状・状態：${sameF('sym', syms.join('、'), i)}` : ''}${ints.length ? `\n　実施中の介入：${ints.join('、')}` : ''}${p.note ? `\n　状態：${focusClip(p.note, 70)}` : ''}${evl.length ? `\n　根拠：${evl.join('・')}` : ''}${oth.length ? `\n　関連する欲求：${oth.join('・')}` : ''}`; }).join('\n') + (candidates.length ? `\n（根拠を確かめる候補：${candidates.map(p => focusClip(p.problem, 24)).join('、')}）` : '')
        : (all.length && !/現時点で看護問題は挙がらない/.test(integration.join('')) ? (verdict === 'unmet' && awayP.length ? `この欲求の未充足は、ほかの項の看護問題（${awayP.map(p => focusClip(String(p.problem).replace(/（[^）]*）$/, ''), 20)).join('、')}）と合わせて援助する。` : 'この欲求から明確になる看護問題は、現時点ではない。') : '');
      const cand2 = reasons.filter(r => r.status !== 'confirmed' && !r.topic.needsPlan && !established.some(p => r.topic.plan.test(p.problem)));
      const sup2 = cand2.filter(r => r.status === 'supported'), weak2 = cand2.filter(r => r.status !== 'supported');
      if (cand2.length && !established.length) problem = sup2.length ? '' : '現時点で確定できる看護問題はないが、次の候補を追加のアセスメントで確かめる。';
      if (cand2.length) problem += (problem ? '\n' : '') + sup2.map(r => `（候補）${crProblemLine(r)}（記録から原因と症状が確認できる）`).concat(weak2.map(r => crProblemLine(r))).join('\n');
      if (awayP.length) problem += (problem ? '\n' : '') + awayP.map(p => `関連する問題：${p.problem}（詳しくは「${focusNeedName(focusHomeNeed(p, cp))}」の項）`).join('\n');
      // v.289: 定型文で作った文の部品（○×の評価用）。最終の文に残ったものだけ
      // v.325: edit the finished lines once (repeated claims, event clauses without a finding)
      const tidy = typeof edTidy === 'function' ? edTidy(analysis) : null;
      let finalLines = tidy ? tidy.lines.slice() : analysis.slice();
      // v.339: a cited record with no reading gets its meaning (reference values and definitions, js/33)
      if (typeof inInterpretLines === 'function') { try { finalLines = inInterpretLines(finalLines, cp, needId); if (typeof inDropListing === 'function') finalLines = inDropListing(finalLines); if (typeof ckLinkSentences === 'function') { const add = ckLinkSentences(cp, needId, data.labels, finalLines, established, verdict !== 'met'); if (add.length) { const at = finalLines.findIndex(l => /と判断する。$|判断を保留する。$|判断できない。$/.test(l)); finalLines.splice(at < 0 ? finalLines.length : at, 0, ...add); } } } catch (e) { /* optional */ } }
      // v.335: the patient's own words recorded in this need are not left unread. A remark not cited anywhere is read once
      // (its meaning), placed before the judgment.
      {
        const cited = new Set((finalLines.join('\n').match(/[SO]-\d+/g) || []));
        const unread = all.filter(i => i.type === 's' && data.labels[i.id] && !cited.has(data.labels[i.id]) && /「[^」]{3,}」/.test(String(i.text)) && !(typeof isFamilySpeech === 'function' && isFamilySpeech(i.text)));
        const add = unread.slice(0, 2).map(i => { const q = String(i.text).match(/「([^」]{3,})」/)[1]; const m = sMeaning(q); return m ? `「${cl(q, 40)}」${lab(i)}と話しており、${m}と考える。` : ''; }).filter(Boolean);
        if (add.length) { const at = finalLines.findIndex(l => /と判断する。$|判断を保留する。$|判断できない。$/.test(l)); finalLines.splice(at < 0 ? finalLines.length : at, 0, ...add); }
      }
      const finalText = finalLines.join('\n');
      const focusMeta = focusGenMeta.filter(m => finalText.includes(m.text.replace(/。$/, '')));
      // v.307: 記録にない器具（ドレーン）の名前を、ライン類の言い方から外す
      const devRec = all.concat(cp.items || []).map(i => i && i.text).join('\n');
      const dev = t => (typeof kwHasDrain === 'function' && !kwHasDrain(devRec) ? String(t || '').replace(/点滴やドレーンなどの/g, '点滴などの').replace(/ドレーン・ライン/g, 'ライン（点滴・管）').replace(/ラインやドレーン/g, '点滴などのライン') : t);
      const focusSelfCheck = typeof rcSelfCheck === 'function' ? rcSelfCheck(dev(finalText) + '\n' + dev(problem), core, cp, needId) : null;
      return { focusAnalysis: dev(finalText), focusIntegration: dev(integration.join('')), focusProblem: dev(problem), focusMeta, focusBlueprint: bp, focusReasoning: core, focusSelfCheck };
    }

    // 空欄、または前回の自動作成のまま（自分で手を入れていない）の欄だけ、最新の下書きに更新する。手で直した欄は変えない。
    function applyFocusDraft(cp, needId, force = false) {
      if (!(cp.items || []).some(i => i.type !== 'unnecessary')) return false;
      const draft = buildFocusDraft(cp, needId);
      if (!cp.myAssessments || typeof cp.myAssessments !== 'object' || Array.isArray(cp.myAssessments)) cp.myAssessments = {};
      const e = cp.myAssessments[needId] || (cp.myAssessments[needId] = {});
      const auto = e.focusAuto && typeof e.focusAuto === 'object' ? e.focusAuto : (e.focusAuto = {});
      let changed = false;
      FOCUS_FIELDS.forEach(f => {
        const cur = String(e[f.key] || '');
        if (force || !cur.trim() || cur === auto[f.key]) {
          if (cur !== draft[f.key]) { e[f.key] = draft[f.key]; changed = true; }
          auto[f.key] = draft[f.key];
        }
      });
      if (changed) { e.updatedAt = new Date().toISOString(); saveMyAssessmentsSoon(cp.id); }
      return changed;
    }
    window.regenerateFocusAssessment = function() {
      const cp = getCurrentPatient();
      applyFocusDraft(cp, focusSelectedNeed(cp), true);
      renderFocusAssessment();
      showToast('記録から作り直しました', 'info');
    };

    function renderFocusAssessment() {
      const root = document.getElementById('focus-assessment-body');
      const pillBox = document.getElementById('focus-pills');
      if (!root) return;
      const cp = getCurrentPatient();
      const needId = focusSelectedNeed(cp);
      focusNeedId = needId;
      const need = HENDERSON_NEEDS.find(n => n.id === needId);
      applyFocusDraft(cp, needId);
      const data = focusItemsByColumn(cp, needId);
      const e = focusEntry(cp, needId) || {};
      const pills = HENDERSON_NEEDS.map(n => {
        const cnt = myNeedRecordItems(cp, n.id).length;
        return `<button type="button" class="fa-pill${n.id === needId ? ' active' : ''}${cnt ? '' : ' fa-none'}" onclick="focusSelectNeed(${n.id})">${n.id}. ${escapeHtml(n.name)}${focusHasText(cp, n.id) ? '<span class="fa-dot" title="書き込みあり"></span>' : ''}<small>${cnt}</small></button>`;
      }).join('');
      const fields = FOCUS_FIELDS.map(f => `<div class="fa-col fa-edit"><div class="fa-head">${f.label}</div><textarea class="field fa-text" data-fa-need="${needId}" data-fa-field="${f.key}" placeholder="${escapeHtml(f.ph)}" oninput="onFocusInput(${needId}, '${f.key}', this)">${escapeHtml(e[f.key] || '')}</textarea>${f.key === 'focusProblem' ? focusLinksHtml(cp, focusPlansForNeed(cp, needId, new Set([...data.cols.preadmission, ...data.cols.postadmission, ...data.cols.unclassified].map(i => i.id)))) : ''}</div>`).join('');
      if (pillBox) pillBox.innerHTML = pills;
      root.innerHTML = `
        <div class="fa-title">項目：${needId}. ${escapeHtml(need.name)}</div>
        <div class="fa-grid">
          <div class="fa-col fa-s-col"><div class="fa-head">主観的情報（S）</div><div class="fa-cell">${focusCellHtml(needId, 's', data)}</div></div>
          <div class="fa-col fa-o-col"><div class="fa-head">客観的情報（O）</div><div class="fa-cell">${focusCellHtml(needId, 'o', data)}</div></div>
          ${fields}
        </div>${focusFeedbackHtml(cp, needId)}`;
    }
    // v.289: 定型文で作った文ごとの○×。×の付いた言い方・因果・観点・要因は、以後どの患者でも使わない。
    let focusFeedbackMeta = [];
    function focusFeedbackHtml(cp, needId) {
      let meta = [];
      try { meta = buildFocusDraft(cp, needId).focusMeta || []; } catch (e) { meta = []; }
      focusFeedbackMeta = meta;
      if (!meta.length) return '';
      const val = m => m.keys.reduce((a, k) => a || (typeof ctxFeedbackOf === 'function' ? ctxFeedbackOf(k) : 0), 0);
      const rows = meta.map((m, i) => `<li class="fa-fb-row"><span class="fa-fb-text">${escapeHtml(m.text)}</span><span class="fa-fb-btns"><button type="button" class="btn btn-ghost text-[11px] py-0${val(m) > 0 ? ' active' : ''}" title="合っている" onclick="focusFeedback(${i}, 1)">○</button><button type="button" class="btn btn-ghost text-[11px] py-0${val(m) < 0 ? ' active' : ''}" title="違う（以後この言い方・因果・観点を使わない）" onclick="focusFeedback(${i}, -1)">×</button><button type="button" class="btn btn-ghost text-[11px] py-0" title="言い回しが不自然（直した文を入れると、同じ言い方を全患者で直す）" onclick="focusUnnatural(${i})">不自然</button></span></li>`).join('');
      return `<details class="fa-feedback mt-2"><summary class="text-[12px] text-[var(--ink-muted)] cursor-pointer">自動で作った文の評価（○×）　${meta.length}文</summary><p class="text-[11px] text-[var(--ink-muted)] my-1">×を押すと、その言い方・因果・観点・要因は、以後どの患者のアセスメントにも使いません（学習データ管理のバックアップに含まれます）。</p><ul class="flex flex-col gap-1">${rows}</ul></details>`;
    }
    window.focusFeedback = function(i, v) {
      const m = focusFeedbackMeta[i];
      if (!m || typeof ctxSetFeedback !== 'function') return;
      const cur = m.keys.reduce((a, k) => a || ctxFeedbackOf(k), 0);
      ctxSetFeedback(m.keys, cur === v ? 0 : v);
      const cp = getCurrentPatient();
      applyFocusDraft(cp, focusSelectedNeed(cp));
      renderFocusAssessment();
      showToast(cur === v ? '評価を取り消しました' : v < 0 ? '×を記録しました。以後この文の作り方は使いません' : '○を記録しました', 'info');
    };

    // v.299: 「不自然」ボタン。直した文を入れると、変わった所を言い換えの規則にして全患者の文に使う（規則にできないときは修正依頼に添える）
    window.focusUnnatural = async function(i) {
      const m = focusFeedbackMeta[i];
      if (!m || typeof openDialog !== 'function') return;
      const v = await openDialog({ title: 'この文の言い回しを直す', message: '自然な言い方に直してください。変わった所が、どの患者にも当てはまる短い言い方なら、言い換えの規則として全患者の文に使います。直さずにOKを押すと、不自然な文として修正依頼に添えます。', inputValue: m.text, confirmLabel: '記録する' });
      if (v === false || v === null || v === undefined) return;
      const fixed = typeof v === 'string' ? v.trim() : m.text;
      const rule = typeof natDiffRule === 'function' ? natDiffRule(m.text, fixed) : null;
      if (typeof natAddFlag === 'function') { natAddFlag(m.text, fixed !== m.text ? fixed : ''); }
      if (rule && typeof ctxStoreProposals === 'function') {
        ctxStoreProposals([rule]);
        try { const fl = natFlags(); const f = fl.find(x => x.sentence === String(m.text).slice(0, 200)); if (f) { f.rule = `${rule.from} → ${rule.to}`; localStorage.setItem('nursing_nat_flags', JSON.stringify(fl)); } } catch (e) { /* なし */ }
        if (typeof ctxRenderProposalCount === 'function') ctxRenderProposalCount();
      }
      const cp = getCurrentPatient();
      applyFocusDraft(cp, focusSelectedNeed(cp));
      renderFocusAssessment();
      showToast(rule ? `言い換えを記録しました（「${rule.from}」→「${rule.to}」）。全患者の文に使います` : '不自然な文として記録しました。修正依頼に添えます', 'info');
    };

    window.focusSelectNeed = function(id) { focusNeedId = Number(id); renderFocusAssessment(); };
    const focusSaveTimers = {};
    window.onFocusInput = function(needId, field, el) {
      const cp = getCurrentPatient();
      if (!cp.myAssessments || typeof cp.myAssessments !== 'object' || Array.isArray(cp.myAssessments)) cp.myAssessments = {};
      const e = cp.myAssessments[needId] || (cp.myAssessments[needId] = {});
      e[field] = el.value;
      e.updatedAt = new Date().toISOString();
      if (focusSaveTimers[cp.id]) clearTimeout(focusSaveTimers[cp.id]);
      focusSaveTimers[cp.id] = setTimeout(() => { delete focusSaveTimers[cp.id]; saveMyAssessmentsNow(cp.id); }, 700);
    };
    window.copyFocusAssessment = function() {
      const cp = getCurrentPatient();
      const needId = focusSelectedNeed(cp);
      const need = HENDERSON_NEEDS.find(n => n.id === needId);
      const data = focusItemsByColumn(cp, needId);
      const e = focusEntry(cp, needId) || {};
      const lines = [`重点アセスメント　項目：${needId}. ${need.name}`];
      [['s', '主観的情報（S）'], ['o', '客観的情報（O）']].forEach(([t, title]) => {
        lines.push('', `■${title}`);
        ['preadmission', 'postadmission', 'unclassified'].forEach(col => {
          const list = data.cols[col].filter(i => i.type === t);
          if (list.length) { lines.push(`［${{ preadmission: '入院前', postadmission: '入院後', unclassified: '未分類' }[col]}］`); list.forEach(i => lines.push(`${data.labels[i.id] || ''} ${i.text}`)); }
        });
      });
      FOCUS_FIELDS.forEach(f => lines.push('', `■${f.label}`, String(e[f.key] || '')));
      const text = lines.join('\n');
      const done = () => showToast('重点アセスメントをコピーしました', 'info');
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(done, () => showToast('コピーできませんでした', 'warn')); else showToast('コピーできませんでした', 'warn');
    };

    // ---- 書き出し（印刷／PDF・テキスト） ----
    function focusExportNeeds(cp) {
      if (typeof cpEnsureBuilt === 'function') cpEnsureBuilt(cp);
      return HENDERSON_NEEDS.map(n => {
        const data = focusItemsByColumn(cp, n.id);
        const has = [...data.cols.preadmission, ...data.cols.postadmission, ...data.cols.unclassified].length > 0;
        const e = focusEntry(cp, n.id) || {};
        const draft = has ? buildFocusDraft(cp, n.id) : {};
        const vals = {}; FOCUS_FIELDS.forEach(f => { vals[f.key] = String(e[f.key] || '').trim() || draft[f.key] || ''; });
        return { need: n, data, has, vals };
      }).filter(r => r.has || FOCUS_FIELDS.some(f => r.vals[f.key]));
    }
    function focusPrintSection(cp, n) {
      const rows = focusExportNeeds(cp);
      if (!rows.length) return '';
      const cell = (type, r) => focusCellHtml(r.need.id, type, r.data).replace(/class="fa-/g, 'class="pfa-');
      const nl = t => escapeHtml(t).replace(/\n/g, '<br>');
      return `<h2>${n}. 重点アセスメント</h2>` + rows.map(r => `<h3>項目：${r.need.id}. ${escapeHtml(focusNeedName(r.need.id))}</h3><table class="pfa-table"><thead><tr><th>主観的情報（S）</th><th>客観的情報（O）</th><th>情報の分析・解釈</th><th>統合</th><th>看護問題の明確化</th></tr></thead><tbody><tr><td>${cell('s', r)}</td><td>${cell('o', r)}</td><td>${nl(r.vals.focusAnalysis)}</td><td>${nl(r.vals.focusIntegration)}</td><td>${nl(r.vals.focusProblem)}</td></tr></tbody></table>`).join('');
    }
    function focusAssessmentText(cp) {
      const rows = focusExportNeeds(cp);
      return rows.map(r => {
        const lines = [`【${r.need.id}. ${focusNeedName(r.need.id)}】`];
        [['s', '主観的情報（S）'], ['o', '客観的情報（O）']].forEach(([t, title]) => {
          lines.push(`■${title}`);
          ['preadmission', 'postadmission', 'unclassified'].forEach(col => {
            const list = r.data.cols[col].filter(i => i.type === t);
            if (list.length) { lines.push(`［${{ preadmission: '入院前', postadmission: '入院後', unclassified: '未分類' }[col]}］`); list.forEach(i => lines.push(`${r.data.labels[i.id] || ''} ${i.text}`)); }
          });
        });
        FOCUS_FIELDS.forEach(f => lines.push(`■${f.label}`, r.vals[f.key]));
        return lines.join('\n');
      }).join('\n\n');
    }

if (typeof module !== 'undefined' && module.exports) {
  Object.assign(module.exports, { focusProgressText, focusNotRecord, focusWholeClause, focusClauseInDaySentence, focusTidy, focusUnify, focusSplitSentences, focusPrintSection, focusAssessmentText, focusHomeNeed, focusFact, focusPredicate, buildFocusDraft, applyFocusDraft, renderFocusAssessment, focusItemsByColumn, focusCellHtml, FOCUS_FIELDS });
}
