// Evidence-based local assessment and laboratory trends. Evaluate admission periods separately.
// Exclude inactive/AI-proposed evidence; retain units, source uncertainty and chronological ordering.

    (window.APP_FILE_VERSIONS = window.APP_FILE_VERSIONS || {})['08'] = 'v.292'; // Version stamp (scripts/stamp-version.js)
    // ==========================================================================

    // ------------------------------------------------------------------------

    // ==========================================================================
    function pushCalculatedMetricCard(hendersonId, text) {
      const cp = getCurrentPatient();
      cp.items.push({
        id: 'item_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
        text, timestamp: "自動算出", type: 'o',
        hendersonIds: [hendersonId],
        assessmentCols: { [hendersonId]: 'unclassified' },
        aiSuggested: true,
        _touchedAt: new Date().toISOString()
      });
    }

    function safeDomId(id) {
      const s = String(id == null ? '' : id);
      return /^[\w.:-]{1,160}$/.test(s) ? s : '';
    }

    const SMOKING_WORD_REGEX = /喫煙|タバコ|たばこ|煙草|シガレット/;
    const NON_SMOKER_REGEX = /(?:喫煙(?:歴)?|タバコ|たばこ|煙草)\s*[:：]?\s*(?:なし|無し|無|ない|吸わない)|非喫煙|吸わない|喫煙しない/;

    function calculateAndAddDerivedMetricCards() {
      const cp = getCurrentPatient();
      const allText = cp.items.map(i => i.text).join('\n');
      let added = 0;

      if (!/BMI/i.test(allText)) {
        const heightMatch = allText.match(/身長[:：]?\s*(\d+(?:\.\d+)?)\s*cm/);
        const weightMatch = allText.match(/体重[:：]?\s*(\d+(?:\.\d+)?)\s*kg/);
        if (heightMatch && weightMatch) {
          const heightM = parseFloat(heightMatch[1]) / 100;
          const weightKg = parseFloat(weightMatch[1]);
          if (heightM > 0) {
            const bmi = Math.round((weightKg / (heightM * heightM)) * 10) / 10;
            pushCalculatedMetricCard(2, `BMI ${bmi} (身長${heightMatch[1]}cm・体重${weightMatch[1]}kgより自動算出)`);
            added++;
          }
        }
      }

      if (!/ブリンクマン/.test(allText) && !NON_SMOKER_REGEX.test(allText.normalize('NFKC'))) {
        const smokingText = cp.items.map(i => String(i.text || '')).filter(t => SMOKING_WORD_REGEX.test(t)).join('\n');
        const smoking = smokingText ? extractSmoking(smokingText, extractClinicalBasics(allText).age) : null;
        const perDay = smoking && !smoking.partial ? smoking.perDay : null;
        const years = smoking && !smoking.partial ? smoking.years : null;
        if (perDay && years) {
          const index = perDay * years;
          pushCalculatedMetricCard(1, `ブリンクマン指数 ${index} (喫煙${perDay}本/日×${years}年より自動算出)`);
          added++;
        }
      }

      if (added > 0) saveDataAndSync();
      return added;
    }

    // ==========================================================================

    // ------------------------------------------------------------------------


    const LAB_ALIAS_FALLBACK_TESTS = [
      { names: ['WBC', '白血球'], display: 'WBC(白血球)', unit: '/μL', isAbnormal: v => v > 9000, direction: 'high', comment: '基準値上限を超えており、体内で細菌感染や炎症反応が生じている可能性が示唆されます。' },
      { names: ['CRP'], display: 'CRP', unit: 'mg/dL', isAbnormal: v => v > 0.3, direction: 'high', comment: '高値を示しており、急性炎症反応の存在を強く裏付ける所見です。' },
      { names: ['Hb', 'ヘモグロビン'], display: 'Hb(ヘモグロビン)', unit: 'g/dL', isAbnormal: v => v < 12.0, direction: 'low', comment: '軽度貧血状態であり、組織への酸素運搬能低下に留意した観察が必要です。' }
    ];

    function expandCombinedLabItems(items) {
      return (items || []).flatMap(item => {
        if (!Array.isArray(item.labRows) || !item.labRows.length) return [item];
        return item.labRows.flatMap(row => (row.values || []).map(v => ({ ...item, labRows: undefined, timestamp: v.phase || item.timestamp,
          text: `${row.key} ${v.value}${row.ref ? ` (基準値: ${row.ref})` : ''}` })));
      });
    }

    const LAB_JAPANESE_ALIASES = { '白血球': 'WBC', '赤血球': 'RBC', 'ヘモグロビン': 'Hb', 'Hg': 'Hb', '血色素': 'Hb', '血小板': 'Plt', 'PLT': 'Plt',
      'クレアチニン': 'Cre', '尿素窒素': 'BUN', 'ナトリウム': 'Na', 'カリウム': 'K', 'クロール': 'Cl', '総蛋白': 'TP', 'アルブミン': 'Alb', 'ALB': 'Alb',
      'D-ダイマー': 'Dダイマー', 'Dダイマ': 'Dダイマー', '血糖値': '血糖', 'BS': '血糖', 'GOT': 'AST', 'GPT': 'ALT', 'γ-GTP': 'γGTP' };
    const LAB_FIND_KEYS = Array.from(new Set([...Object.keys(LAB_STANDARDS), ...Object.keys(LAB_JAPANESE_ALIASES)])).sort((a, b) => b.length - a.length);

    const LAB_FIND_REGEX = new RegExp(`(?<![A-Za-zＡ-Ｚａ-ｚァ-ヶー])(${LAB_FIND_KEYS.map(escapeRegExp).join('|')})(?![A-Za-z])\\s*(?:[(（][^)）]{0,12}[)）])?\\s*[:：=]?\\s*(${LAB_NUMBER_SOURCE})\\s*((?:${LAB_UNIT_SOURCE}))?\\s*([↑↓])?`, 'gi');
    const LAB_REF_CARD_REGEX = /^(.*?)(\d(?:[\d,]*\d)?(?:\.\d+)?)\s*([^\s(（↑↓]*)\s*([↑↓])?\s*((?:[(（](?!基準値)[^)）]*[)）]\s*)*)[(（]基準値[:：]?\s*([^)）]*)[)）]\s*$/;
    const LAB_FALLBACK_COMMENTS = Object.fromEntries(LAB_ALIAS_FALLBACK_TESTS.map(t => [t.names[0], t]));
    const toNumber = v => Number(String(v).replace(/,/g, ''));
    function labDirection(value, range, arrow) {
      if (arrow === '↑') return 'high';
      if (arrow === '↓') return 'low';
      if (!range) return null;
      if (range.high !== null && range.high !== undefined && (range.highExclusive ? value >= range.high : value > range.high)) return 'high';
      if (range.low !== null && range.low !== undefined && (range.lowExclusive ? value <= range.low : value < range.low)) return 'low';
      return '';
    }

    function refUnitOf(refText) {
      return normalizeLabUnit(String(refText || '').replace(/^\s*(?:[<＜≦≤>＞≧≥]=?)?\s*[\d.,]+\s*(?:[〜～~\-－]\s*[\d.,]+)?/, '').replace(/以下|未満|以上|超/g, '').trim());
    }

    const LAB_UNIT_SCALE = {
      '/μL': ['count', 1], '/mm3': ['count', 1], '千/μL': ['count', 1e3], '×10^3/μL': ['count', 1e3], '×10^4/μL': ['count', 1e4], '万/μL': ['count', 1e4], '万/mm3': ['count', 1e4], '×10^6/μL': ['count', 1e6],
      'g/dL': ['mass', 10], 'g/L': ['mass', 1], 'mg/dL': ['mass', 1e-2], 'mg/L': ['mass', 1e-3], 'μg/mL': ['mass', 1e-3], 'μg/dL': ['mass', 1e-5], 'ng/mL': ['mass', 1e-6], 'pg/mL': ['mass', 1e-9]
    };
    function labUnitRatio(fromUnit, toUnit) {
      const a = LAB_UNIT_SCALE[normalizeLabUnit(fromUnit)], b = LAB_UNIT_SCALE[normalizeLabUnit(toUnit)];
      return a && b && a[0] === b[0] ? a[1] / b[1] : null;
    }

    function sameLabUnit(a, b) {
      const canon = u => normalizeLabUnit(u).replace(/^万\/μL$|^万\/mm3$/, '×10^4/μL').replace(/^IU\/L$/, 'U/L').replace(/^\/mm3$/, '/μL');
      return canon(a) === canon(b);
    }

    function isActiveLabEvidence(item) {
      return !!item && !item.deleted && !item.aiSuggested && item.type !== 'unnecessary' &&
        !/^(?:児|新生児)\s*[:：]/.test(String(item.text || '').normalize('NFKC'));
    }
    function evaluateLabFindings(oItems) {
      const findings = [];
      const undetermined = [];
      let checked = 0;
      expandCombinedLabItems((oItems || []).filter(isActiveLabEvidence)).forEach(item => {
        const text = String(item.text || '').normalize('NFKC');
        if (/基準値/.test(text)) {
          const m = LAB_REF_CARD_REGEX.exec(text);
          const name = m ? (m[1].replace(/^.*[:：]\s*/, '').trim() || '検査値') : (text.split(/\s/)[0] || '検査値');
          if (!m) { undetermined.push({ label: name, text, reason: '値や基準値の書き方を読み取れませんでした', timestamp: item.timestamp }); return; }
          const value = toNumber(m[2]);
          const unit = (m[3] || '').trim();
          const range = parseLabReferenceRange(m[6]);
          const refUnit = refUnitOf(m[6]);
          if (!Number.isFinite(value) || (!range && !m[4])) { undetermined.push({ label: name, text, reason: '基準値の書き方を読み取れませんでした', timestamp: item.timestamp }); return; }
          let compared = value;
          if (!m[4] && unit && refUnit && !sameLabUnit(unit, refUnit)) {
            const ratio = labUnitRatio(unit, refUnit);
            if (!ratio) { undetermined.push({ label: name, text, reason: `値の単位（${unit}）と基準値の単位（${refUnit}）が違い、換算できません`, timestamp: item.timestamp }); return; }
            compared = value * ratio;
          }
          checked++;
          const direction = labDirection(compared, range, m[4]);
          if (direction) findings.push({ label: name, value, unit, refLow: range ? range.low ?? NaN : NaN, refHigh: range ? range.high ?? NaN : NaN, refText: m[6].trim(), direction, timestamp: item.timestamp, sourceText: text });
          return;
        }

        LAB_FIND_REGEX.lastIndex = 0;
        let mm;
        while ((mm = LAB_FIND_REGEX.exec(text)) !== null) {
          const written = mm[1];
          const key = LAB_STANDARDS[written] ? written : (LAB_JAPANESE_ALIASES[written] || Object.keys(LAB_STANDARDS).find(k => k.toLowerCase() === written.toLowerCase()));
          const std = key && LAB_STANDARDS[key];
          if (!std) continue;

          if (/^\s*(?:以下|未満|以上|超)/.test(text.slice(mm.index + mm[0].length))) { undetermined.push({ label: written, text, reason: '「以下」「未満」などの範囲の表記で、実測値ではないため評価していません', timestamp: item.timestamp }); continue; }
          const resolved = resolveLabUnit(key, mm[2], mm[3] || '');
          if (!resolved) { undetermined.push({ label: written, text, reason: mm[3] ? `単位（${mm[3]}）を基準値の単位（${std.unit}）に換算できません` : '単位が書かれておらず、値の大きさから単位を決められません', timestamp: item.timestamp }); continue; }
          const value = toNumber(resolved.value);
          const range = parseLabReferenceRange(std.ref);
          if (!Number.isFinite(value) || !range) { undetermined.push({ label: written, text, reason: '値を読み取れませんでした', timestamp: item.timestamp }); continue; }
          checked++;
          const direction = labDirection(value, range, mm[4]);
          if (!direction) continue;
          const fb = LAB_FALLBACK_COMMENTS[key] || LAB_FALLBACK_COMMENTS[written];
          findings.push({ label: written, value, unit: resolved.unit || std.unit, refLow: range.low ?? NaN, refHigh: range.high ?? NaN, refText: `${std.ref} ${std.unit}`.trim(), direction,
            comment: fb && fb.direction === direction ? fb.comment : undefined, converted: resolved.note || '', timestamp: item.timestamp, sourceText: text });
        }
      });
      return { findings, undetermined, checked };
    }
    function extractAbnormalLabFindings(oItems) {
      return evaluateLabFindings(oItems).findings;
    }

    window.evaluateLabValuesAI = guardAiStep('lab', async function() {

      const cp = getCurrentPatient();
      const prevResult = cp.labEvaluationResult;
      const addedMetrics = calculateAndAddDerivedMetricCards();
      if (addedMetrics > 0) showToast(`${addedMetrics}件の指標（BMI・ブリンクマン指数等）を自動算出してカードに追加しました`, 'info');
      const oItems = cp.items.filter(i => i.type === 'o');
      if (oItems.length === 0) return showToast('Oデータ（検査値やバイタル）がありません。先に分類してください', 'warn');

      const labTexts = oItems.map(i => `[${i.timestamp}] ${i.text}`).join('\n');
      document.getElementById('lab-evaluation-panel')?.classList.remove('hidden');
      DOM.labEvalContent.innerHTML = `<div class="flex items-center text-[var(--accent-dark)]"><i class="fa-solid fa-spinner fa-spin mr-2"></i> 登録された基準で検査値を確認しています...</div>`;

      if (true) {

        const rule = buildLabAssessment(cp);
        if (rule.has) {
          DOM.labEvalContent.innerHTML = rule.html;

          showToast('検査値の評価を表示しました。要確認の値は原本で確かめてください', 'success');
          return;
        }
        setTimeout(() => {
          let evaluation = `【検査値の簡易チェック（登録された基準値との比較）】\n`;
          const { findings, undetermined, checked } = evaluateLabFindings(oItems);
          if (findings.length > 0) {
            findings.forEach(f => {
              const rangeText = f.refText ? `基準値 ${f.refText} に対し` : '';
              const levelLabel = f.direction === 'high' ? '高値' : '低値';
              const comment = f.comment || (f.direction === 'high'
                ? '基準値を上回っており、何らかの異常所見や炎症・臓器への負荷等の可能性が示唆されます。'
                : '基準値を下回っており、機能低下や消耗状態等の可能性が示唆されます。');
              evaluation += `・${f.label} (${f.value}${f.unit || ''}${f.timestamp ? '／' + f.timestamp : ''}): ${rangeText}${levelLabel}を示しており、${comment}\n`;
            });
          } else if (checked > 0) {
            evaluation += `簡易チェックでは異常値を検出できませんでした（基準値と比べられた検査値 ${checked}件）。すべての項目を判定できるわけではありません。`;
          } else {
            evaluation += `基準値と比べて判定できる検査値が見つかりませんでした（「異常なし」という意味ではありません）。すべての項目を判定できるわけではありません。`;
          }
          if (undetermined.length > 0) {
            evaluation += `\n【判定できません】次の値は、単位や基準値を読み取れなかったため、異常かどうかを判定していません。記録を確認してください。\n`;
            undetermined.forEach(u => { evaluation += `・${u.label}${u.timestamp ? '（' + u.timestamp + '）' : ''}：${u.reason}（記録：${u.text.slice(0, 60)}）\n`; });
          }

          cp.labEvaluationResult = escapeHtml(evaluation).replace(/\n/g, '<br>');
          if (finishAiResult(cp, () => { DOM.labEvalContent.innerHTML = cp.labEvaluationResult; }, '検査値の評価')) showToast('検査値の評価を表示しました', 'success');
        }, 800);
        return;
      }

    });

    // ==========================================================================

    // ------------------------------------------------------------------------

    const GASTRIC_POSTOP_EXPECTED_CHECKS = [
      { hendersonId: 9, keywords: ['ドレーン', '排液', '吻合部ドレーン', '腹腔ドレーン'],
        reason: 'ドレーン排液の性状（血性→淡血性→淡黄色）・量の観察は縫合不全・膵液漏・腹腔内出血の早期発見に重要だが、その記録が見当たらない → ドレーン排液の性状・量の経時的な観察記録が必要と考えられる' },
      { hendersonId: 3, keywords: ['尿道カテーテル', '膀胱留置カテーテル', '尿量', '自尿'],
        reason: '膀胱留置カテーテルによる尿量・尿性状のモニタリングは循環動態・腎機能評価に重要だが、その記録が見当たらない → 尿量（目安30mL/h以上）・尿性状、抜去後は自尿の有無の観察記録が必要と考えられる' },
      { hendersonId: 1, keywords: ['弾性ストッキング', 'DVT', 'PTE', '深部静脈血栓', '間歇的空気圧迫', 'IPC', 'フットポンプ'],
        reason: '早期離床・弾性ストッキング等によるDVT/PTE予防は周術期の重要な介入だが、その実施・観察記録が見当たらない → 弾性ストッキングの装着状況、下肢の皮膚障害・循環障害（冷感・チアノーゼ）の観察記録が必要と考えられる' },
      { hendersonId: 10, keywords: ['せん妄', '不穏', '見当識', 'リアリティ・オリエンテーション'],
        reason: '全身麻酔下の消化器手術は術後せん妄の誘発・促進要因（疼痛・ライン類による拘束感・環境変化等）が多いが、せん妄の有無に関する観察記録が見当たらない → 意識レベル・見当識、過活動型（興奮・不穏）／低活動型（活気低下・傾眠）の有無の観察記録が必要と考えられる' },
      { hendersonId: 1, keywords: ['疼痛', 'NRS', 'PCA', '鎮痛'],
        reason: '十分な鎮痛は離床・排痰・咳嗽を促す前提として重要だが、術後の疼痛評価に関する記録が見当たらない → NRS等の疼痛スケールでの評価、鎮痛薬（PCA等）の効果の観察記録が必要と考えられる' }
    ];
    function detectGastricPostopMissingChecks(activeItems) {
      const allText = activeItems.map(i => i.text).join('\n');

      if (!/胃がん|胃癌|胃切除|胃全摘|幽門側胃切除/.test(allText)) return [];
      return GASTRIC_POSTOP_EXPECTED_CHECKS.filter(check => !check.keywords.some(kw => allText.includes(kw)));
    }

    // ------------------------------------------------------------------------

    const HIP_FRACTURE_POSTOP_EXPECTED_CHECKS = [
      { hendersonId: 9, keywords: ['ドレーン', '排液', '関節腔ドレーン'],
        reason: '関節腔内ドレーンの排液の性状（血性→淡血性→漿液性）・量の観察は血腫形成・創部感染の早期発見に重要だが、その記録が見当たらない → ドレーン排液の性状・量の経時的な観察記録が必要と考えられる' },
      { hendersonId: 3, keywords: ['尿道カテーテル', '膀胱留置カテーテル', '尿量', '自尿'],
        reason: '尿道カテーテル留置中の尿量・尿性状の観察、早期抜去の評価は尿路感染（CAUTI）予防に重要だが、その記録が見当たらない → 尿量・尿性状、抜去後は自尿の有無の観察記録が必要と考えられる' },
      { hendersonId: 1, keywords: ['弾性ストッキング', 'DVT', 'PTE', '深部静脈血栓', '肺塞栓症', '間欠的空気圧迫', '間歇的空気圧迫', 'IPC', 'フットポンプ'],
        reason: '受傷後の不動化・手術侵襲によるDVT/PTEリスクが高いが、弾性ストッキング・間欠的空気圧迫装置（フットポンプ）等の予防的介入や下肢の観察記録が見当たらない → 弾性ストッキングの装着状況、下肢の腫脹・把握痛（Homans徴候）の観察記録が必要と考えられる' },
      { hendersonId: 1, keywords: ['疼痛', 'NRS', '鎮痛', '神経ブロック'],
        reason: '骨折部・術創部の疼痛は離床・リハビリの妨げやせん妄の誘発因子となるが、術後の疼痛評価に関する記録が見当たらない → NRS等の疼痛スケールでの評価、鎮痛薬・神経ブロックの効果の観察記録が必要と考えられる' },
      { hendersonId: 4, keywords: ['脱臼', '禁忌肢位', '外転枕', '良肢位'],
        reason: '人工骨頭置換術（BHA）・人工股関節全置換術（THA）後は禁忌肢位（屈曲・内転・内旋等）逸脱による脱臼のリスクがあるが、良肢位保持・禁忌肢位に関する観察・指導の記録が見当たらない → 外転枕による良肢位保持の状況、体位変換・移乗時の禁忌肢位逸脱の有無の観察記録が必要と考えられる' },
      { hendersonId: 10, keywords: ['せん妄', '不穏', '見当識', 'リアリティ・オリエンテーション'],
        reason: '高齢の骨折患者は術後せん妄の準備・誘発要因（高齢・侵襲・疼痛・環境変化・身体拘束等）が多いが、せん妄の有無に関する観察記録が見当たらない → 意識レベル・見当識、過活動型（興奮・不穏）／低活動型（活気低下・傾眠）の有無の観察記録が必要と考えられる' }
    ];
    function detectHipFracturePostopMissingChecks(activeItems) {
      const allText = activeItems.map(i => i.text).join('\n');

      if (!/大腿骨(?:近位部|頸部|転子部|転子下)?骨折|人工骨頭置換術|人工股関節全置換術|\bBHA\b|\bTHA\b/.test(allText)) return [];
      return HIP_FRACTURE_POSTOP_EXPECTED_CHECKS.filter(check => !check.keywords.some(kw => allText.includes(kw)));
    }

    // ------------------------------------------------------------------------

    const PNEUMONIA_EXPECTED_CHECKS = [
      { hendersonId: 1, keywords: ['SpO2', '酸素', '鼻カニューレ', '酸素マスク', 'ベンチュリマスク', 'HFNC', 'NPPV'],
        reason: '酸素療法デバイスの選択・流量管理とSpO2の推移観察（労作時含む）は低酸素血症・CO2ナルコーシスの早期発見に重要だが、その記録が見当たらない → 使用デバイス・流量・安静時/労作時のSpO2推移の観察記録が必要と考えられる' },
      { hendersonId: 1, keywords: ['排痰', '体位ドレナージ', 'スクイージング', 'ハフィング', '気道吸引', 'ネブライザー'],
        reason: '気道クリアランス（排痰援助）は無気肺・低酸素血症の予防に重要だが、体位ドレナージ・スクイージング・気道吸引等の実施・観察記録が見当たらない → 痰の性状・量、排痰援助の実施状況の観察記録が必要と考えられる' },
      { hendersonId: 2, keywords: ['誤嚥', 'むせ', '嚥下機能', 'RSST', 'VF', 'VE', '嚥下調整食', 'とろみ'],
        reason: '高齢者の肺炎（特に誤嚥性肺炎）では嚥下機能の評価と誤嚥予防が再発防止に不可欠だが、その記録が見当たらない → 嚥下機能評価（RSST等）の結果、食事中のむせ・湿性嗄声の有無、食形態・とろみの調整状況の観察記録が必要と考えられる' },
      { hendersonId: 8, keywords: ['口腔ケア', 'バイオフィルム', '義歯ブラシ', '粘膜ブラシ', '舌苔'],
        reason: '口腔内常在菌の減少は誤嚥性肺炎の初回発症・重症化予防の最重要策だが、口腔ケアの実施状況に関する記録が見当たらない → 口腔ケアの実施頻度・方法（歯ブラシ・義歯ブラシ・粘膜ブラシ等）、口腔内の汚染状況の観察記録が必要と考えられる' },
      { hendersonId: 7, keywords: ['体温', '発熱', '解熱', 'KT', 'BT'],
        reason: '発熱の程度・解熱傾向は治療効果判定や全身状態評価に重要だが、体温に関する記録が見当たらない → 体温の経時的な推移、解熱薬使用時の効果の観察記録が必要と考えられる' },
      { hendersonId: 14, keywords: ['肺炎球菌ワクチン', 'PPSV23', 'インフルエンザワクチン', 'ワクチン接種'],
        reason: '再発予防にはワクチン接種歴の確認・啓発が重要だが、ワクチン接種に関する記録が見当たらない → 肺炎球菌ワクチン・インフルエンザワクチンの接種歴の確認、退院指導での啓発の記録が必要と考えられる' }
    ];
    function detectPneumoniaMissingChecks(activeItems) {
      const allText = activeItems.map(i => i.text).join('\n');

      if (!/肺炎|\bCAP\b|\bHAP\b|\bNHCAP\b|\bVAP\b/.test(allText)) return [];
      return PNEUMONIA_EXPECTED_CHECKS.filter(check => !check.keywords.some(kw => allText.includes(kw)));
    }

    function missingInfoKey(hIds, text) {
      return `${hIds}|${String(text || '').replace(/\s+/g, '').slice(0, 24)}`;
    }

    function parseAiJsonArray(text, keys = []) {
      const raw = String(text || '').replace(/```(?:json)?/gi, '').trim();
      const pick = v => {
        if (Array.isArray(v)) return v;
        if (v && typeof v === 'object') {
          for (const k of keys) if (Array.isArray(v[k])) return v[k];
          const arr = Object.values(v).find(Array.isArray);
          if (arr) return arr;
        }
        return null;
      };
      try { const v = pick(JSON.parse(raw)); if (v) return v; } catch (e) {   }

      for (let i = 0; i < raw.length; i++) {
        const ch = raw[i];
        if (ch !== '[' && ch !== '{') continue;
        let depth = 0, inStr = false, esc = false, end = -1;
        for (let j = i; j < raw.length; j++) {
          const c = raw[j];
          if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
          if (c === '"') inStr = true;
          else if (c === '[' || c === '{') depth++;
          else if (c === ']' || c === '}') { depth--; if (depth === 0) { end = j; break; } }
        }
        if (end < 0) continue;
        try { const v = pick(JSON.parse(raw.slice(i, end + 1))); if (v) return v; } catch (e) {   }
      }

      return typeof parseAiJsonLoose === 'function' ? pick(parseAiJsonLoose(raw)) : null;
    }

    const aiToolsToggle = document.getElementById('btn-ai-tools-toggle');
    if (aiToolsToggle) {
      aiToolsToggle.addEventListener('click', e => {
        e.stopPropagation();
        document.getElementById('ai-tools-menu').classList.toggle('hidden');
      });
      document.addEventListener('click', e => {
        const menu = document.getElementById('ai-tools-menu');
        if (menu && !menu.classList.contains('hidden') && !e.target.closest('#ai-tools-menu') && !e.target.closest('#btn-ai-tools-toggle')) menu.classList.add('hidden');
      });
    }
    window.closeAiToolsMenu = () => document.getElementById('ai-tools-menu')?.classList.add('hidden');

    // ==========================================================================

    // ------------------------------------------------------------------------

    // ==========================================================================
    function buildEvidenceIndex(items) {
      const byCode = new Map(), byId = new Map();
      items.forEach((i, k) => {
        const code = `C${k + 1}`;
        byCode.set(code, { id: i.id, type: i.type, text: i.text, timestamp: i.timestamp });
        byId.set(i.id, code);
      });
      return { byCode, byId };
    }
    function evidenceLine(ev, i) {
      const time = i.timestamp && i.timestamp !== '日時不明' ? `[${i.timestamp}]` : '';
      return `〔${ev.byId.get(i.id)}〕[${(i.type || '').toUpperCase()}]${time} ${i.text}`;
    }
    const EVIDENCE_CODE_REGEX = /[〔【\[]\s*(C\s*\d{1,4}(?:\s*[、,，・\/]?\s*C?\s*\d{1,4})*)\s*[〕】\]]/g;

    function linkEvidenceCodes(html, ev) {
      return html.replace(EVIDENCE_CODE_REGEX, (m, inner) => {
        const nums = inner.match(/\d{1,4}/g) || [];
        if (!nums.some(n => ev.byCode.has(`C${n}`))) return m;
        return nums.map(n => {
          const c = ev.byCode.get(`C${n}`);
          if (!c) return '';
          const label = c.type === 's' ? 'S' : (c.type === 'o' ? 'O' : '・');
          const snippet = c.text.length > 12 ? `${c.text.slice(0, 12)}…` : c.text;
          const title = `${label}データ${c.timestamp && c.timestamp !== '日時不明' ? `（${c.timestamp}）` : ''}：${c.text}\n（クリックで分類ボードのこのカードへ移動）`;

          return `<span role="button" tabindex="0" class="ai-evidence-chip ai-ev-${escapeHtml(c.type || 'x')}" data-evidence-id="${escapeHtml(safeDomId(c.id))}" title="${escapeHtml(title)}">〔${label} ${escapeHtml(snippet)}〕</span>`;
        }).join('');
      });
    }
    window.jumpToEvidenceCard = function(itemId) {
      const cp = getCurrentPatient();
      if (!(cp.items || []).some(i => i.id === itemId)) {
        return showToast('このカードは見つかりません（削除されたか、分類し直された可能性があります。AIの結果を作り直してください）', 'info');
      }
      jumpToBoardCard(itemId);
    };

    function ownAssessmentPromptSection(cp) {
      const t = typeof buildMyAssessmentsText === 'function' ? buildMyAssessmentsText(cp) : '';
      return t ? `【利用者（学生）自身が書いたアセスメント】\n${t}\n\n利用者自身のアセスメントを尊重し、それと食い違う判断をするときは理由を短く添えてください。\n\n` : '';
    }

    function isUntouchedAiMissing(cp, i) {
      return !!i.aiSuggested && isMissingInfoOnlyItem(i) && !(i.editLog && i.editLog.length) && (typeof missingCheckStatus !== 'function' || missingCheckStatus(cp, i.id) === 'unchecked');
    }
    function isMissingInfoOnlyItem(i) {
      const ids = i.hendersonIds || [];
      return ids.length > 0 && ids.every(h => (i.assessmentCols?.[h] || 'unclassified') === 'missing');
    }
    function buildMissingInfoText(cp) {

      return (cp.items || []).filter(i => i.type !== 'unnecessary' && isMissingInfoOnlyItem(i) && (typeof missingCheckStatus !== 'function' || missingCheckStatus(cp, i.id) === 'unchecked'))
        .map(i => `- ${(i.hendersonIds || []).map(h => hendersonNameOf(h).replace(/^\d+\.\s*/, '')).join('・')}：${i.text.replace(/^原因:\s*/, '')}`).join('\n');
    }
    function buildPerNeedEvidenceText(items, ev) {
      return HENDERSON_NEEDS.map(need => {
        const matching = items.filter(i => i.hendersonIds?.includes(need.id));
        if (matching.length === 0) return null;
        return `${need.id}. ${need.name}\n` + matching.map(i => `- ${evidenceLine(ev, i)}`).join('\n');
      }).filter(Boolean).join('\n\n');
    }
    function markAiRun(cp, step) {
      cp.aiRunAt = { ...(cp.aiRunAt || {}), [step]: new Date().toISOString() };
    }

    const aiStepRunning = new Set();
    const AI_STEP_LABELS = { lab: '検査値の評価', missing: '不足情報の推定', contradiction: 'S/O矛盾チェック', diagnosis: '看護診断候補', timeline: '経時変化サマリー', careplan: '看護計画', review: '分類の評価' };
    function isAiStepRunning(cp, step) { return !!cp && aiStepRunning.has(`${cp.id}|${step}`); }
    function guardAiStep(step, fn) {
      return async function(...args) {
        const cp = getCurrentPatient();
        const key = `${cp.id}|${step}`;
        if (aiStepRunning.has(key)) { showToast(`「${AI_STEP_LABELS[step] || 'AI'}」は実行中です。終わるまでお待ちください`, 'info'); return; }
        aiStepRunning.add(key);
        if (typeof renderAiSteps === 'function') renderAiSteps(cp);
        try {
          return await fn.apply(this, args);
        } finally {
          aiStepRunning.delete(key);
          if (getCurrentPatient().id === cp.id && typeof renderAiSteps === 'function') renderAiSteps(getCurrentPatient());
        }
      };
    }

    function showAiErrorKeepingPrevious(el, cp, message, prevHtml) {
      if (!el || getCurrentPatient().id !== cp.id) return;
      message = String(message || '').replace(/。）/g, '）');
      el.innerHTML = `<span class="text-[var(--brick)]">${escapeHtml(message)}${prevHtml && !/前の結果/.test(message) ? '（前の結果をそのまま残しています）' : ''}</span>` + (prevHtml ? storedAiHtml(prevHtml) : '');
    }

    // ==========================================================================

    // ------------------------------------------------------------------------

    // ==========================================================================
    function formatAiStepTime(iso) {
      if (!iso) return '';
      const d = new Date(iso);
      return isNaN(d) ? '' : `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
    function computeAiStepStatus(cp) {
      const run = cp.aiRunAt || {};
      const missingCount = (cp.items || []).filter(i => i.type !== 'unnecessary' && isMissingInfoOnlyItem(i)).length;
      const cands = cp.diagnosisCandidates || [];
      const selectedCount = cands.filter(c => (cp.selectedDiagnosisIds || []).includes(c.id)).length;
      const steps = [
        { key: 'missing', label: '① 不足情報を推定', done: !!run.missing, detail: run.missing ? `済・${missingCount}件（${formatAiStepTime(run.missing)}）` : '未' },
        { key: 'diagnosis', label: '② 看護診断候補', done: !!run.diagnosis || !!activeGeneratedResult(cp, 'diagnosisResult'), detail: cands.length ? `済・${cands.length}件中 ${selectedCount}件を選択` : (cp.diagnosisResult ? '済' : '未') },

        { key: 'careplan', label: '③ 看護計画を評価', done: typeof carePlanSetState !== 'undefined' && !!(carePlanSetState.ai && carePlanSetState.ai[cp.id]), detail: (() => { const n = typeof carePlanList === 'function' ? carePlanList(cp).length : 0; const ev = typeof carePlanSetState !== 'undefined' && carePlanSetState.ai && carePlanSetState.ai[cp.id]; return ev ? `済・計画${n}件を評価` : (n ? `計画${n}件（自動作成）・未評価` : '計画は「看護計画」タブで自動作成'); })() }
      ];
      const next = steps.find(s => !s.done);
      if (next) next.next = true;
      return steps;
    }

    const AI_EXTRA_TOOLS = [
      { key: 'lab', label: '検査値の評価', icon: 'fa-flask-vial', action: 'evaluateLabValuesAI()', panel: 'lab-evaluation-panel', title: '検査値を登録された基準で確認し、臨床的な意味をまとめます' },
    ];
    function aiPanelRunning(panelId) {
      const body = panelId && document.getElementById(panelId)?.querySelector?.('.ai-panel-body');
      return !!(body && body.querySelector && body.querySelector('.fa-spinner'));
    }
    function renderAiSteps(cp) {

      const el = document.getElementById('ai-steps');
      if (!el) return;
      const t = AI_EXTRA_TOOLS.find(x => x.key === 'lab');
      const running = aiPanelRunning(t.panel) || isAiStepRunning(cp, t.key);
      const done = !!cp.labEvaluationResult;
      el.innerHTML = `<div class="ai-bar-group ai-bar-tools" aria-label="確認"><button type="button" class="ai-tool${done ? ' done' : ''}" onclick="${t.action}" title="${escapeHtml(t.title)}"><i class="fa-solid ${running ? 'fa-spinner fa-spin' : done ? 'fa-check' : t.icon}"></i>${t.label}</button></div>`;
    }
    function renderDiagnosisPanel(cp) {
      const panel = document.getElementById('diagnosis-panel');
      const content = document.getElementById('diagnosis-content');
      if (!panel || !content) return;
      const cands = activeDiagnosisCandidates(cp);
      if (!activeGeneratedResult(cp, 'diagnosisResult') && cands.length === 0) { panel.classList.add('hidden'); content.innerHTML = ''; return; }
      panel.classList.remove('hidden');

      if (cands.length === 0) { content.innerHTML = storedAiHtml(activeGeneratedResult(cp, 'diagnosisResult')); return; }
      const sel = new Set(cp.selectedDiagnosisIds || []);
      content.innerHTML = '<p class="dx-hint">看護計画は記録から自動で作られます（「看護計画」タブ）。ここでは、計画の根拠にしたい診断にチェックを入れておくと、AIの評価で参考にします。</p>' +
        cands.map(c => `<div class="dx-candidate${sel.has(c.id) ? ' dx-selected' : ''}">
          <label class="dx-name"><input type="checkbox" ${sel.has(c.id) ? 'checked' : ''} onchange="toggleDiagnosisSelection('${safeDomId(c.id)}', this.checked)"> ${escapeHtml(c.name)}</label>
          ${c.bodyHtml ? `<div class="dx-body">${storedAiHtml(c.bodyHtml)}</div>` : ''}
        </div>`).join('') +
        `<div class="dx-actions"><span>${sel.size}件を選択中</span><button type="button" class="btn btn-primary text-[11px] py-1" onclick="switchView('careplan')"><i class="fa-solid fa-notes-medical"></i> 看護計画を見る（自動作成）</button></div>`;
    }
    window.toggleDiagnosisSelection = function(id, on) {
      const cp = getCurrentPatient();
      const set = new Set(cp.selectedDiagnosisIds || []);
      if (on) set.add(id); else set.delete(id);
      cp.selectedDiagnosisIds = (cp.diagnosisCandidates || []).map(c => c.id).filter(x => set.has(x));
      persistData();
      renderDiagnosisPanel(cp);
      renderAiSteps(cp);
    };

    function parseDiagnosisCandidates(text) {
      const blocks = [];
      let cur = null;
      (text || '').split('\n').forEach(line => {

        const m = line.match(/^\s*(?:#{1,6}\s*)?(?:\d{1,2}\s*[.．)）、]\s*)?(?:[-*・]\s*)?(?:\*\*)?\s*■\s*(.+?)\s*$/);
        if (m) {
          const name = m[1].replace(/\*\*/g, '').replace(EVIDENCE_CODE_REGEX, '').replace(/^(?:看護診断名?|診断名)\s*\d*\s*[:：]\s*/, '').trim();
          cur = { name, lines: [] }; blocks.push(cur);
        }
        else if (cur) cur.lines.push(line);
      });

      if (!blocks.length) {
        const lines = (text || '').split('\n');
        const nextText = k => { for (let j = k + 1; j < lines.length; j++) if (lines[j].trim()) return lines[j].trim(); return ''; };
        lines.forEach((line, k) => {
          const t = line.trim();
          if (t && /^(?:\*\*)?根拠(?:\*\*)?\s*[:：]/.test(nextText(k)) && !/^(?:\*\*)?(?:根拠|理由|不足情報)/.test(t)) {
            const name = t.replace(/^#{1,6}\s*/, '').replace(/\*\*/g, '').replace(/^(?:\d{1,2}\s*[.．)）、]\s*)/, '').replace(/^[-*・]\s*/, '')
              .replace(EVIDENCE_CODE_REGEX, '').replace(/^(?:看護診断名?|診断名)\s*\d*\s*[:：]\s*/, '').trim();
            if (name && name.length <= 40) { cur = { name, lines: [] }; blocks.push(cur); return; }
          }
          if (cur) cur.lines.push(line);
        });
      }
      return blocks.filter(b => b.name).map(b => ({ name: b.name, body: b.lines.join('\n').trim() }));
    }

    function finishAiResult(cp, applyToScreen, label) {
      const same = getCurrentPatient().id === cp.id;
      if (same) {
        if (applyToScreen) applyToScreen();
        saveDataAndSync();
      } else {
        cp.updatedAt = new Date().toISOString();
        savePatientsLocally();
        schedulePatientSync(cp.id);
        showToast(`「${cp.title || ''}」の${label || 'AIの結果'}が届きました（その患者に保存しました。今の画面には出していません）`, 'info', 6000);
      }
      return same;
    }

    function pushMissingInfoCard(hendersonId, text, target = null) {
      const cp = target || getCurrentPatient();
      cp.items.push({
        id: 'item_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
        text, timestamp: "自動推定", type: 'o',
        hendersonIds: [hendersonId],
        assessmentCols: { [hendersonId]: 'missing' },
        aiSuggested: true,
        _touchedAt: new Date().toISOString()
      });
    }

    // Classification health gate: a run that leaves a large share of cards without a tag is reported instead of silently flooding the review lists.
    const HEALTH_MAX_UNTAGGED_RATIO = 0.3, HEALTH_MIN_CARDS = 10;
    function classificationHealth(items) {
      const live = (items || []).filter(i => i && !i.deleted && i.type !== 'unnecessary' && !i.diseaseGeneral);
      const untagged = live.filter(i => isUntaggedItem(i));
      const ratio = live.length ? untagged.length / live.length : 0;
      return { total: live.length, untagged: untagged.length, ratio, degraded: live.length >= HEALTH_MIN_CARDS && ratio > HEALTH_MAX_UNTAGGED_RATIO };
    }
    function isUntaggedItem(item) {
      return item.type !== 'unnecessary' && !item.diseaseGeneral && (!item.hendersonIds || item.hendersonIds.length === 0) && !item.tagNotNeeded && !isOtherBasicInfoItem(item) && !isBasicInfoItem(item);
    }

    // Basic patient information (identity, history, blood type) is not a Henderson need;
    // it gets the 基礎情報 tag instead of the missing-tag warning.
    const BASIC_INFO_FIELD_LABELS = new Set(['氏名', '性別', '年齢', '身長・体重', '保険', '診断', '診断名', '病名', '既往歴', '家族歴', 'ファミリーヒストリー', '家族構成', '学歴', '職業', '入院日', '血液型']);
    const BASIC_INFO_TEXT_REGEX = /^[【\[]?血液型[】\]]?\s*[A-ZＡ-Ｚ]{1,2}\s*型?$/;
    // History-only line (age-stamped past event, or a 'no notable history' statement): background, not a current need.
    const HISTORY_ONLY_TEXT_REGEX = /^(?:\d{1,3}歳(?:時|のとき|頃|ごろ)?に[^。]{2,40}。?|その他、?特記(?:すべき)?[^。]{0,12}(?:歴|なし)[^。]{0,10}なし。?)$/;
    function isBasicInfoItem(item) {
      if (!item || item.type === 'unnecessary' || (item.hendersonIds && item.hendersonIds.length)) return false;
      if (item.fieldLabel && BASIC_INFO_FIELD_LABELS.has(item.fieldLabel)) return true;
      const text = String(item.text || '').normalize('NFKC').trim();
      return BASIC_INFO_TEXT_REGEX.test(text) || HISTORY_ONLY_TEXT_REGEX.test(text) || (typeof isPatientIdentityLine === 'function' && isPatientIdentityLine(text));
    }

    function isOtherBasicInfoItem(item) {
      return !!item && item.type !== 'unnecessary' && (!item.hendersonIds || item.hendersonIds.length === 0) && OUTSIDE_14_NEEDS_REGEX.test(item.text || '');
    }

    const OUTSIDE_14_NEEDS_REGEX = /生殖|出産歴|閉経|月経|妊娠|性生活|性機能/;
    function untaggedReasonOf(item) {
      const text = (item && item.text) || '';
      if (typeof isLabTextUnreliable === 'function' && isLabTextUnreliable(text)) return '検査値の項目名・数値・単位がOCRで崩れている可能性があるため、原本を確認するまで分類していません（原文はそのまま残しています。検査値の評価の欄に「要確認」「原文不明瞭」として出しています）。';
      if (OUTSIDE_14_NEEDS_REGEX.test(text)) {
        const word = text.match(OUTSIDE_14_NEEDS_REGEX)[0];
        return `「${word}」はヘンダーソンの14項目に直接の項目が無いため、自動ではタグを付けていません。学習データ管理の「追加キーワード」で「${word}」を入れる項目を決めると、次から自動で付きます（このカードは下の「＋タグ追加」で選べます）。`;
      }
      if (!/[ぁ-んァ-ヶ]/.test(text.replace(/[:：].*$/, '')) && text.length < 30) return '文字の読み取り（OCR）が乱れているか、短すぎて内容が読み取れないため、どの項目のキーワードにも当たりませんでした。元の文章を確認し、不要なら「不要判定」にしてください。';
      return 'どの項目のキーワードにも当たりませんでした。「＋タグ追加」で項目を選んでください（選んだ結果は学習され、次から同じ文章に付きます）。';
    }

    const CARD_OVERVIEW_GROUPS = [['s', 'Sデータ', 'var(--gold)'], ['o', 'Oデータ', 'var(--slate)'], ['unclassified', '未分類', 'var(--ink-muted)'], ['unnecessary', '不必要な情報', 'var(--ink-muted)']];
    const CARD_OVERVIEW_FONT_MAX = 13;
    const CARD_OVERVIEW_FONT_MIN = 8.5;

    let cardOverviewUntaggedOnly = false;

    const CARD_OVERVIEW_PAGED_FONT = 11;
    let cardOverviewPage = 0;
    let cardOverviewPageRanges = null;

    const OVERVIEW_MODE_KEY = 'nursing_overview_mode';
    function getCardOverviewMode() {
      try { return localStorage.getItem(OVERVIEW_MODE_KEY) === 'type' ? 'type' : 'day'; } catch (e) { return 'day'; }
    }
    window.toggleCardOverviewMode = function() {
      try { localStorage.setItem(OVERVIEW_MODE_KEY, getCardOverviewMode() === 'day' ? 'type' : 'day'); } catch (e) {   }
      cardOverviewPage = 0;
      cardOverviewPageRanges = null;
      refreshCardOverview();
    };

    function overviewSections(cp) {
      const items = (cp.items || []).filter(i => !cardOverviewUntaggedOnly || isUntaggedItem(i));
      if (getCardOverviewMode() === 'type') {
        return CARD_OVERVIEW_GROUPS.map(([type, label, color]) => ({ key: type, label, color, day: '', items: items.filter(i => (i.type || 'unclassified') === type) }))
          .filter(sec => sec.items.length);
      }
      const active = items.filter(i => i.type !== 'unnecessary');
      const sections = groupItemsByDay(active).map(g => ({ key: `day:${g.day}`, label: g.day || '日時不明', color: 'var(--accent-dark, var(--accent))', day: g.day, isDay: true, items: g.items }));
      const unnecessary = items.filter(i => i.type === 'unnecessary');
      if (unnecessary.length) sections.push({ key: 'unnecessary', label: '不必要な情報', color: 'var(--ink-muted)', day: '', items: unnecessary });
      return sections;
    }
    function overviewOrderedItems(cp) {
      return overviewSections(cp).flatMap(sec => sec.items);
    }

    function buildCardOverviewHtml(cp, range) {
      const sections = overviewSections(cp);
      const ordered = sections.flatMap(sec => sec.items);
      const onPage = new Set(range ? ordered.slice(range[0], range[1]) : ordered);
      return sections.map(sec => {
        const group = sec.items.filter(i => onPage.has(i));
        if (group.length === 0) return '';
        const continued = group[0] !== sec.items[0] ? '（続き）' : '';
        const cardsHtml = group.map(i => {
          const type = i.type || 'unclassified';
          const typeColor = (CARD_OVERVIEW_GROUPS.find(g => g[0] === type) || [])[2];
          const badge = type === 's' ? `<span class="ov-badge" style="background:${typeColor}">S</span>` : (type === 'o' ? `<span class="ov-badge" style="background:${typeColor}">O</span>` : '');

          const shownTime = sec.isDay && sec.day && timestampDayPart(i.timestamp) === sec.day ? timestampClockPart(i.timestamp) : i.timestamp;
          const time = shownTime && shownTime !== '日時不明' ? `<span class="ov-meta">${escapeHtml(shownTime)}</span>` : '';
          const field = (i.fieldLabel ? `<span class="ov-meta">[${escapeHtml(i.fieldLabel)}]</span>` : '') + (isFamilySpeech(i.text) ? '<span class="ov-meta">[家族]</span>' : '');
          const tags = (i.hendersonIds || []).map(h => hendersonNameOf(h).replace(/^\d+\.\s*/, '')).join('・');
          const untagged = isUntaggedItem(i);
          const selected = selectedCardIds.has(i.id);

          const placed = untagged && typeof cardPlacementOf === 'function' ? cardPlacementOf(i) : null;
          const untaggedBadge = placed ? `<span class="ov-untagged-badge" style="background:var(--slate-soft);color:var(--slate);" title="${escapeHtml(placed.title)}"><i class="fa-solid fa-box-archive"></i> ${escapeHtml(placed.label)}</span>` : untagged ? `<span class="ov-untagged-badge" title="${escapeHtml(untaggedReasonOf(i))}"><i class="fa-solid fa-triangle-exclamation"></i> タグ未設定</span>` : '';
          const tagsHtml = (type === 'unnecessary' || untagged || !tags) ? '' : ` <span class="ov-tags">〔${escapeHtml(tags)}〕</span>`;

          const check = `<input type="checkbox" class="ov-check" ${selected ? 'checked' : ''} onclick="event.stopPropagation()" onchange="selectCardFromOverview('${safeDomId(i.id)}', this.checked)" title="選択して元の文章の該当箇所を表示（選択は保持されます）">`;
          return `<div class="ov-card ov-${type}${untagged ? ' ov-untagged' : ''}${selected ? ' ov-selected' : ''}" onclick="selectCardFromOverview('${safeDomId(i.id)}', true)" title="クリックで選択し、一覧を閉じて元の文章の該当箇所を表示（選択は保持されます）">${check}${untaggedBadge}${badge}${time}${field}${escapeHtml(i.text)}${tagsHtml}</div>`;
        }).join('');

        const counts = sec.isDay ? `S ${sec.items.filter(i => i.type === 's').length}・O ${sec.items.filter(i => i.type === 'o').length}${sec.items.some(i => i.type === 'unclassified') ? `・未分類 ${sec.items.filter(i => i.type === 'unclassified').length}` : ''}` : `${sec.items.length}`;
        return `<div class="ov-heading${sec.isDay ? ' ov-day-heading' : ''}" style="color:${sec.color}">${sec.isDay ? '<i class="fa-regular fa-calendar"></i> ' : ''}${escapeHtml(sec.label)}（${counts}）${continued}</div>${cardsHtml}`;
      }).join('');
    }
    const CARD_OVERVIEW_EMPTY_HTML = '<p class="text-xs text-[var(--ink-muted)] p-4">カードがありません。</p>';

    function cardOverviewOverflows(body) {
      return body.scrollHeight > body.clientHeight + 1 || body.scrollWidth > body.clientWidth + 1;
    }
    function fitCardOverview() {
      const body = document.getElementById('card-overview-body');
      if (!body || body.offsetParent === null) return;
      const cp = getCurrentPatient();
      const ordered = overviewOrderedItems(cp);

      body.innerHTML = buildCardOverviewHtml(cp) || CARD_OVERVIEW_EMPTY_HTML;
      let size = CARD_OVERVIEW_FONT_MAX;
      body.style.setProperty('--ov-font', `${size}px`);
      while (size > CARD_OVERVIEW_FONT_MIN && cardOverviewOverflows(body)) {
        size = Math.round((size - 0.5) * 10) / 10;
        body.style.setProperty('--ov-font', `${size}px`);
      }
      if (!cardOverviewOverflows(body) || ordered.length <= 1) {
        cardOverviewPageRanges = null;
        cardOverviewPage = 0;
        updateCardOverviewPager(ordered.length);
        return;
      }

      body.style.setProperty('--ov-font', `${CARD_OVERVIEW_PAGED_FONT}px`);
      const pager = document.getElementById('card-overview-pager');
      if (pager && pager.classList.contains('hidden')) {
        pager.classList.remove('hidden');
        document.getElementById('card-overview-page-label').textContent = `1 / 1ページ（1〜${ordered.length}枚目／全${ordered.length}枚）`;
      }
      const fits = (s, e) => { body.innerHTML = buildCardOverviewHtml(cp, [s, e]); return !cardOverviewOverflows(body); };
      const ranges = [];
      let start = 0;
      while (start < ordered.length) {

        let lo = start + 1, hi = ordered.length;
        while (lo < hi) {
          const mid = Math.floor((lo + hi + 1) / 2);
          if (fits(start, mid)) lo = mid; else hi = mid - 1;
        }
        ranges.push([start, lo]);
        start = lo;
      }
      cardOverviewPageRanges = ranges;
      cardOverviewPage = Math.min(Math.max(0, cardOverviewPage), ranges.length - 1);
      renderCardOverviewPage();
    }
    function renderCardOverviewPage() {
      const body = document.getElementById('card-overview-body');
      const cp = getCurrentPatient();
      const total = overviewOrderedItems(cp).length;
      if (!cardOverviewPageRanges) { updateCardOverviewPager(total); return; }
      body.innerHTML = buildCardOverviewHtml(cp, cardOverviewPageRanges[cardOverviewPage]) || CARD_OVERVIEW_EMPTY_HTML;
      body.scrollTop = 0;
      updateCardOverviewPager(total);
    }

    function updateCardOverviewPager(total) {
      const pager = document.getElementById('card-overview-pager');
      if (!pager) return;
      const ranges = cardOverviewPageRanges;
      pager.classList.toggle('hidden', !ranges);
      if (!ranges) return;
      const [s, e] = ranges[cardOverviewPage];
      document.getElementById('card-overview-page-label').textContent = `${cardOverviewPage + 1} / ${ranges.length}ページ（${s + 1}〜${e}枚目／全${total}枚）`;
      document.getElementById('btn-ov-prev').disabled = cardOverviewPage === 0;
      document.getElementById('btn-ov-next').disabled = cardOverviewPage >= ranges.length - 1;
    }
    window.changeCardOverviewPage = function(delta) {
      if (!cardOverviewPageRanges) return;
      const next = Math.min(Math.max(0, cardOverviewPage + delta), cardOverviewPageRanges.length - 1);
      if (next === cardOverviewPage) return;
      cardOverviewPage = next;
      renderCardOverviewPage();
    };
    function isCardOverviewOpen() {
      const modal = document.getElementById('modal-card-overview');
      return !!modal && !modal.classList.contains('hidden');
    }

    function refreshCardOverview() {
      const cp = getCurrentPatient();
      const body = document.getElementById('card-overview-body');
      const untaggedCount = (cp.items || []).filter(isUntaggedItem).length;
      if (untaggedCount === 0) cardOverviewUntaggedOnly = false;

      body.innerHTML = buildCardOverviewHtml(cp, cardOverviewPageRanges ? cardOverviewPageRanges[cardOverviewPage] : null) || CARD_OVERVIEW_EMPTY_HTML;
      const count = t => (cp.items || []).filter(i => (i.type || 'unclassified') === t).length;
      document.getElementById('card-overview-counts').textContent = `全${(cp.items || []).length}枚（S ${count('s')}・O ${count('o')}・未分類 ${count('unclassified')}・不必要 ${count('unnecessary')}）`;
      const modeBtn = document.getElementById('btn-overview-mode');
      if (modeBtn) modeBtn.innerHTML = getCardOverviewMode() === 'day'
        ? '<i class="fa-regular fa-calendar"></i> 日時ごと <span class="ov-mode-sub">→ S・Oごとに切替</span>'
        : '<i class="fa-solid fa-layer-group"></i> S・Oごと <span class="ov-mode-sub">→ 日時ごとに切替</span>';
      const filterBtn = document.getElementById('btn-overview-untagged');
      filterBtn.innerHTML = untaggedCount === 0
        ? '<i class="fa-solid fa-check"></i> タグ未設定なし'
        : (cardOverviewUntaggedOnly ? `<i class="fa-solid fa-xmark"></i> タグ未設定 ${untaggedCount}枚だけ表示中（すべて表示に戻す）` : `<i class="fa-solid fa-triangle-exclamation"></i> タグ未設定 ${untaggedCount}枚`);
      filterBtn.className = `ov-untagged-filter${untaggedCount === 0 ? ' none' : ''}${cardOverviewUntaggedOnly ? ' active' : ''}`;
      filterBtn.disabled = untaggedCount === 0;

      body.style.paddingBottom = selectedCardIds.size > 0 ? '64px' : '';
      requestAnimationFrame(fitCardOverview);
    }
    window.toggleCardOverviewUntaggedOnly = function() {
      cardOverviewUntaggedOnly = !cardOverviewUntaggedOnly;
      cardOverviewPage = 0;
      cardOverviewPageRanges = null;
      refreshCardOverview();
    };

    let cardOverviewReturnState = null;
    window.openCardOverview = function(restore) {
      const state = restore ? cardOverviewReturnState : null;
      cardOverviewUntaggedOnly = state ? state.untaggedOnly : false;
      cardOverviewPage = state ? (state.page || 0) : 0;
      cardOverviewPageRanges = null;
      cardOverviewReturnState = null;
      document.getElementById('modal-card-overview').classList.remove('hidden');
      refreshCardOverview();
      updateCardOverviewReturnButtons();
      if (state) requestAnimationFrame(() => { document.getElementById('card-overview-body').scrollTop = state.scrollTop; });
    };
    window.closeCardOverview = function() {
      document.getElementById('modal-card-overview').classList.add('hidden');
      updateCardOverviewReturnButtons();
    };

    function updateCardOverviewReturnButtons() {
      const show = !!cardOverviewReturnState && !isCardOverviewOpen();
      ['btn-source-back-to-overview', 'btn-bulk-back-to-overview'].forEach(id => {
        const btn = document.getElementById(id);
        if (btn) btn.classList.toggle('hidden', !show);
      });
    }

    window.selectCardFromOverview = function(id, selected) {
      const cp = getCurrentPatient();
      const item = (cp.items || []).find(i => i.id === id);
      if (!item) return;
      if (!selected) {
        selectedCardIds.delete(id);
        if (highlightedSourceItemId === id) clearSourceHighlight(false);
        renderSoBoard();
        return;
      }
      selectedCardIds.add(id);
      const body = document.getElementById('card-overview-body');
      cardOverviewReturnState = { untaggedOnly: cardOverviewUntaggedOnly, scrollTop: body ? body.scrollTop : 0, page: cardOverviewPage };
      document.getElementById('modal-card-overview').classList.add('hidden');
      switchView('so');
      renderSoBoard();
      showSourceHighlight(item);
      updateCardOverviewReturnButtons();

      requestAnimationFrame(() => {
        const view = document.getElementById('source-highlight-view');
        const target = view && !view.classList.contains('hidden') ? view : DOM.sourceText;
        const bar = document.getElementById('source-highlight-bar');
        const rect = (bar && !bar.classList.contains('hidden') ? bar : target).getBoundingClientRect();
        if (rect.top < 0 || rect.top > (window.innerHeight || 0) * 0.5) window.scrollBy({ top: rect.top - 80, behavior: 'smooth' });
        const el = document.getElementById(id);
        if (el) { el.classList.add('card-flash'); setTimeout(() => el.classList.remove('card-flash'), 1600); }
      });
    };
    window.addEventListener('resize', () => {
      const modal = document.getElementById('modal-card-overview');
      if (modal && !modal.classList.contains('hidden')) fitCardOverview();
    });
    document.addEventListener('keydown', e => {

      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'PageUp' || e.key === 'PageDown') && isCardOverviewOpen() && cardOverviewPageRanges &&
        !(/^(?:INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '') && e.target.type !== 'checkbox')) {
        e.preventDefault();
        changeCardOverviewPage(e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1);
        return;
      }
      if (e.key !== 'Escape') return;
      const modal = document.getElementById('modal-card-overview');
      if (modal && !modal.classList.contains('hidden')) {

        e.stopImmediatePropagation();
        closeCardOverview();
      }
    });

    let boardAuxClosedByUser = false;
    window.rememberBoardAuxToggle = function(el) {
      const cp = getCurrentPatient();
      if (!el.open && cp.items.some(i => i.type === 'unclassified')) boardAuxClosedByUser = true;
      if (el.open) boardAuxClosedByUser = false;
    };

    function captureBoardFocus() {
      const el = document.activeElement;
      const card = el && el.closest ? el.closest('.rec-card') : null;
      if (!card || !card.id) return null;
      const part = el.classList.contains('card-select-checkbox') ? '.card-select-checkbox' : el.classList.contains('card-menu-btn') ? '.card-menu-btn' : el.tagName === 'SELECT' ? 'select' : null;
      return part ? { id: card.id, part } : null;
    }
    function restoreBoardFocus(f) {
      if (!f) return;
      const card = document.getElementById(f.id);
      const el = card && card.querySelector ? card.querySelector(f.part) : null;
      if (el && typeof el.focus === 'function' && document.activeElement !== el) el.focus({ preventScroll: false });
    }
    function renderSoBoard() {
      try { if (typeof window.refreshLabAssessmentPanel === 'function') window.refreshLabAssessmentPanel(); } catch (e) {   }
      resetCardLabFlags();
      const focusBefore = captureBoardFocus();
      const cp = getCurrentPatient();

      const columns = { unclassified: document.createDocumentFragment(), so: document.createDocumentFragment(), s: document.createDocumentFragment(), o: document.createDocumentFragment(), unnecessary: document.createDocumentFragment() };
      const totalCounts = { unclassified: 0, s: 0, o: 0, so: 0 };
      const shownCounts = { unclassified: 0, s: 0, o: 0, so: 0 };

      const sortedItems = cp.items
        .map((item, index) => ({ item, index }))
        .sort((a, b) => {
          const diff = (isUntaggedItem(a.item) ? 0 : 1) - (isUntaggedItem(b.item) ? 0 : 1);
          return diff !== 0 ? diff : a.index - b.index;
        })
        .map(x => x.item);

      sortedItems.forEach(item => {
        const colKey = item.soMixed && (item.type === 's' || item.type === 'o') ? 'so' : item.type;
        if (item.type !== 'unnecessary') totalCounts[colKey]++;
        if (!itemMatchesSearch(item, boardSearchTerm)) return;
        columns[colKey].appendChild(createCardElement(item));
        if (item.type !== 'unnecessary') shownCounts[colKey]++;
      });

      Object.keys(columns).forEach(key => { const colEl = document.getElementById(`col-${key}`); if (colEl) colEl.replaceChildren(columns[key]); });
      const soWrap = document.getElementById('board-so-wrap');
      const soShown = !!(window.__soMixedShown || (totalCounts.so && window.__soMixedShown !== false));
      if (soWrap && soWrap.classList) {
        soWrap.classList.toggle('hidden', !soShown);
        if (soWrap.parentElement && soWrap.parentElement.classList) soWrap.parentElement.classList.toggle('has-so', soShown);
      }
      const soCol = document.getElementById('col-so');
      if (soCol && soShown && !totalCounts.so) soCol.innerHTML = '<p class="so-empty-hint">S/O混在のカードはまだありません。カードの︙から「S/O混在にする」を選ぶか、ここへドラッグしてください。</p>';
      const soBtn = document.getElementById('btn-toggle-so-mixed');
      if (soBtn && soBtn.setAttribute) { soBtn.setAttribute('aria-pressed', String(soShown)); const lbl = soBtn.querySelector && soBtn.querySelector('span'); if (lbl) lbl.textContent = totalCounts.so ? `S/O混在（${totalCounts.so}）` : 'S/O混在'; }
      if (isCardOverviewOpen()) refreshCardOverview();
      ['unclassified', 's', 'o', 'so'].forEach(key => {
        const badgeEl = document.getElementById(`badge-count-${key}`); if (badgeEl) badgeEl.textContent = boardSearchTerm ? `${shownCounts[key]}/${totalCounts[key]}` : totalCounts[key];
      });

      const unnecessaryCount = cp.items.filter(i => i.type === 'unnecessary').length;
      const badgeUnn = document.getElementById('badge-count-unnecessary');
      if (badgeUnn) badgeUnn.textContent = unnecessaryCount;
      const auxUnc = document.getElementById('board-unclassified');
      if (auxUnc && typeof auxUnc.setAttribute === 'function') {
        const hint = document.getElementById('board-unclassified-hint');
        if (hint) hint.textContent = totalCounts.unclassified ? 'S・O に振り分けてください（ドラッグ、またはカードの︙）' : '未分類のカードはありません';
        auxUnc.classList.toggle('is-empty', !totalCounts.unclassified);
        if (totalCounts.unclassified && !boardAuxClosedByUser) auxUnc.open = true;
        if (!totalCounts.unclassified) auxUnc.open = false;
      }

      if (typeof updateSourcePaneLayout === 'function') updateSourcePaneLayout();
      if (typeof renderWorkflowSteps === 'function') renderWorkflowSteps();
      renderBulkActionBar();
      restoreBoardFocus(focusBefore);
    }

    // ==========================================================================

    // ==========================================================================
    const LAB_TREND_VITALS = [
      { key: '体温', unit: '°C', names: ['体温', 'BT', 'KT', 'T'], high: 37.5 },
      { key: '脈拍', unit: '回/分', names: ['脈拍', '心拍数', '心拍', 'HR', 'PR', 'P'], low: 60, high: 100 },
      { key: '血圧', unit: 'mmHg', names: ['血圧', 'BP'], bp: true },
      { key: '呼吸数', unit: '回/分', names: ['呼吸数', '呼吸', 'RR', 'R'], low: 12, high: 20 },
      { key: 'SpO2', unit: '%', names: ['SpO2', 'SPO2', 'SpO₂', '酸素飽和度'], low: 95 },

      { key: '体重', unit: 'kg', names: ['体重'], body: true },
      { key: '身長', unit: 'cm', names: ['身長'], body: true },
      { key: 'BMI', unit: '', names: ['BMI'], body: true }
    ];
    const LAB_TREND_ALIASES = {
      '白血球': 'WBC', '赤血球': 'RBC', 'ヘモグロビン': 'Hb', 'Hgb': 'Hb', 'ヘマトクリット': 'Ht', 'Hct': 'Ht', '血小板': 'Plt', 'PLT': 'Plt',
      '総蛋白': 'TP', '総タンパク': 'TP', 'アルブミン': 'Alb', 'ALB': 'Alb', 'クレアチニン': 'Cre', 'Cr': 'Cre', '尿素窒素': 'BUN',
      'ナトリウム': 'Na', 'カリウム': 'K', 'クロール': 'Cl', '血糖値': '血糖', 'BS': '血糖', 'GLU': '血糖', 'グルコース': '血糖', 'FBS': '血糖',
      'GOT': 'AST', 'GPT': 'ALT', 'γ-GTP': 'γGTP', 'AMY': 'アミラーゼ', 'D-ダイマー': 'Dダイマー'
    };
    const LAB_TREND_EXTRA_KEYS = ['NT-proBNP', 'eGFR', 'LDH', 'CK-MB', 'CK', 'トロポニンT', 'トロポニンI', 'LDL-C', 'HDL-C', '総ビリルビン', 'T-Bil', 'UA', 'Ca', 'Mg', 'TG', 'LDL', 'HDL', 'T-Cho', 'APTT', 'FDP', 'PT%', 'INR',
      'pH', 'PaO2', 'PaCO2', 'HCO3', 'BE', 'Lac', '乳酸', 'D-Bil', 'CPK', 'Fe', 'フェリチン', 'プロカルシトニン', 'PCT'];
    const LAB_TREND_VITAL_BY_NAME = new Map();
    LAB_TREND_VITALS.forEach(v => v.names.forEach(n => LAB_TREND_VITAL_BY_NAME.set(n.toLowerCase(), v)));
    const LAB_TREND_KEYS = Array.from(new Set([
      ...LAB_TREND_VITALS.flatMap(v => v.names),
      ...LAB_KEY_NUM_PATTERNS.map(([k]) => k), ...Object.keys(LAB_STANDARDS), ...Object.keys(LAB_TREND_ALIASES), ...LAB_TREND_EXTRA_KEYS
    ])).sort((a, b) => b.length - a.length);

    const LAB_TREND_ITEM_REGEX = new RegExp(`(?:^|(?<=[、,。\\s]))(${LAB_TREND_KEYS.map(escapeRegExp).join('|')})(?![A-Za-z])(\\s*[(（][^)）]{1,12}[)）])?\\s*[:：=]?\\s*(\\d[\\d,]*(?:\\.\\d+)?(?:\\s*\\/\\s*\\d{1,3})?)`, 'gi');

    function labTrendCanonicalKey(name, qualifier) {

      if (/^P$/i.test(name) && /リン/.test(qualifier || '')) return { key: 'P(リン)', vital: null };
      const vital = LAB_TREND_VITAL_BY_NAME.get(String(name).toLowerCase());
      if (vital) return { key: vital.key, vital };
      const base = LAB_TREND_ALIASES[name] || LAB_TREND_ALIASES[String(name).toUpperCase()] || name;
      const q = (qualifier || '').replace(/[()（）\s]/g, '');
      return { key: q ? `${base}(${q})` : base, vital: null };
    }

    function parseLabReferenceRange(ref) {
      const t = String(ref || '').replace(/,/g, '');
      let m = t.match(/(\d+(?:\.\d+)?)\s*[^\d〜～~\-－]*\s*[〜～~\-－]\s*(\d+(?:\.\d+)?)/);
      if (m) return { low: Number(m[1]), high: Number(m[2]) };

      m = t.match(/^\s*([<＜≦≤]|<=)\s*(\d+(?:\.\d+)?)/);
      if (m) return { low: null, high: Number(m[2]), highExclusive: m[1] === '<' || m[1] === '＜' };
      m = t.match(/^\s*([>＞≧≥]|>=)\s*(\d+(?:\.\d+)?)/);
      if (m) return { low: Number(m[2]), high: null, lowExclusive: m[1] === '>' || m[1] === '＞' };
      m = t.match(/(\d+(?:\.\d+)?)[^\d]*(以下|未満)/);
      if (m) return { low: null, high: Number(m[1]), highExclusive: m[2] === '未満' };
      m = t.match(/(\d+(?:\.\d+)?)[^\d]*(以上|超)/);
      if (m) return { low: Number(m[1]), high: null, lowExclusive: m[2] === '超' };
      return null;
    }

    // A record line may mix a measurement with prose ("体重45kg、尿中ケトン強陽性。"): read the leading clause when the whole line is not all measurements.
    function parseLabTrendEntries(text) {
      const whole = parseLabTrendEntriesCore(text);
      if (whole) return whole;
      const t = String(text || '').normalize('NFKC');
      if (!/[、,]/.test(t)) return null;
      const first = t.split(/[、,。]/)[0];
      if (!first || first === t.trim() || /[「」]/.test(first)) return null;
      return parseLabTrendEntriesCore(first);
    }
    function parseLabTrendEntriesCore(text) {
      let t = String(text || '').normalize('NFKC').trim()

        .replace(/^【[^】]{1,12}】\s*/, '')

        .replace(/^(朝食前|昼食前|夕食前|食前|食後\s*\d*\s*時間?|空腹時|早朝空腹時|随時|眠前|就寝前)\s*(血糖値?)/, (x, q, k) => `${k}(${q.replace(/\s+/g, '')})`);

      const lead = t.match(/^([^:：、。「」\d]{1,10})[:：]\s*/);

      let phaseNote = '';
      if (lead) {
        LAB_TREND_ITEM_REGEX.lastIndex = 0;
        const after = t.slice(lead[0].length);
        const first = LAB_TREND_ITEM_REGEX.exec(after);
        if (first && first.index === 0) t = after;
        else if (/(?:前|後|中)$/.test(lead[1].trim()) && !/^(?:入院|術|手術)/.test(lead[1].trim())) {

          LAB_TREND_ITEM_REGEX.lastIndex = 0;
          const firstAny = LAB_TREND_ITEM_REGEX.exec(after);
          if (firstAny) { t = after.slice(firstAny.index); phaseNote = lead[1].trim(); }
        }
        if (!phaseNote && t === after && /(?:前|後|中)$/.test(lead[1].trim()) && !/^(?:入院|術|手術)/.test(lead[1].trim())) phaseNote = lead[1].trim();
      }
      const matches = [];
      LAB_TREND_ITEM_REGEX.lastIndex = 0;
      let m;
      while ((m = LAB_TREND_ITEM_REGEX.exec(t)) !== null) matches.push(m);
      if (!matches.length || matches[0].index !== 0) return null;
      const entries = [];
      for (let i = 0; i < matches.length; i++) {
        const mm = matches[i];
        const end = i + 1 < matches.length ? matches[i + 1].index : t.length;
        let rest = t.slice(mm.index + mm[0].length, end);
        const refM = rest.match(/[(（]\s*基準値?\s*[:：]?\s*([^)）]*)[)）]/);
        const ref = refM ? refM[1].trim() : '';
        if (refM) rest = rest.replace(refM[0], ' ');
        const unitM = rest.match(/^\s*([^\s(（↑↓、,。]*)/);
        let unit = unitM ? unitM[1] : '';

        if (/のため|ので|に上昇|に低下|まで低下|まで上昇|確認した|確認する/.test(unit)) return null;

        if (/^(?:か月|ヶ月|ヵ月|カ月|ケ月|週|日間|日で|年|時間)/.test(unit)) return null;
        rest = rest.slice(unitM ? unitM[0].length : 0);
        let flag = '';

        const flagText = rest.replace(/[(（][^)）]*[)）]/g, ' ');
        if (/↑|(?<![\/A-Za-z])H(?![A-Za-z])/.test(flagText)) flag = 'high';
        else if (/↓|(?<![\/A-Za-z])L(?![A-Za-z])/.test(flagText)) flag = 'low';
        const notes = [];
        rest = rest.replace(/[(（]([^)）]{1,40})[)）]/g, (x, inner) => { notes.push(inner.trim()); return ' '; });
        rest = rest.replace(/[↑↓]|(?<![\/A-Za-z])[HL](?![A-Za-z])/g, ' ');
        const leftover = rest.replace(/[、,。\s]/g, '');
        if (leftover && !/^(?:不?整(?:あり|なし)?|あり|なし)$/.test(leftover)) return null;
        if (leftover) notes.push(leftover);

        if (unit === '度' || unit === '℃') unit = '°C';
        let { key, vital } = labTrendCanonicalKey(mm[1], mm[2]);
        if (vital && /以上|以下|未満|超|を維持|を目標/.test(unit)) return null; // a vital-sign target or threshold phrase, not a measurement

        if (vital && vital.key === '脈拍' && /^P$/i.test(mm[1]) && (/mg\/?d?l/i.test(unit) || Number(String(mm[3]).replace(/,/g, '')) < 20)) {
          key = 'P(リン)'; vital = null;
        }
        entries.push({ key, name: mm[1], value: mm[3].replace(/\s+/g, ''), unit, ref, flag, note: [phaseNote, ...notes].filter(Boolean).join(' '), vital });
      }
      // Same record, same vital sign, clearly different values (e.g. heart rate 68 vs pulse 100): flag, never pick one.
      const pulses = entries.filter(e => e.key === '脈拍' && Number.isFinite(Number(e.value)));
      if (pulses.length >= 2 && Math.max(...pulses.map(e => Number(e.value))) - Math.min(...pulses.map(e => Number(e.value))) >= 15) {
        pulses.forEach(e => { e.note = [e.note, '同じ記録に異なる値あり（要確認）'].filter(Boolean).join(' '); });
      }
      return entries;
    }

    // Compare each blood-pressure component against the reference shown to the user
    // (systolic 100-139, diastolic 60-89 mmHg); the reference range is not a diagnostic threshold.
    // Conservative general-purpose ranges, used ONLY when the record gives no reference range.
    // They flag clearly abnormal values; they never invent a measurement and never override a range from the record.
    function labFallbackRange(entry) {
      const key = String(entry.key || ''), unit = String(entry.unit || '').toLowerCase().replace(/\s+/g, '');
      if (/^(?:血糖|BS|Glu|グルコース)$/i.test(key) && /mg\/dl/.test(unit || 'mg/dl')) return { low: 70, high: 200, fallback: true };
      if (/^HbA1c$/i.test(key)) return { low: null, high: 6.4, fallback: true };
      if (key === '1秒率') return { low: 70, high: null, fallback: true };
      if (key === '%肺活量') return { low: 80, high: null, fallback: true };
      if (/^pH$/i.test(key)) return { low: 7.35, high: 7.45, fallback: true };
      if (/^(?:HCO3|HCO3-|重炭酸)$/i.test(key)) return { low: 22, high: 26, fallback: true };
      return null;
    }
    function bpComponentStatus(sys, dia) {
      const part = (v, lo, hi) => (v >= hi + 1 ? 'high' : v < lo ? 'low' : 'normal');
      const systolic = part(sys, 100, 139), diastolic = part(dia, 60, 89);
      const overall = (systolic === 'high' || diastolic === 'high') ? 'high' : (systolic === 'low' || diastolic === 'low') ? 'low' : 'normal';
      return { systolic, diastolic, overall, belowClinicalThreshold: sys < 90 || dia < 50 };
    }
    function labTrendFlag(entry, refRange, childGuide = null) {
      if (entry.flag) return entry.flag;
      const v = entry.vital;
      if (v && v.body) return '';
      if (v && v.bp && childGuide) return '';
      if (v && childGuide && !refRange && (v.key === '脈拍' || v.key === '呼吸数')) {
        const [low, high] = v.key === '脈拍' ? childGuide.pulse : childGuide.resp;
        return labTrendFlag({ ...entry, vital: { ...v, low, high } }, null, null);
      }
      if (v && v.bp) {
        const bp = entry.value.match(/(\d+)\s*\/\s*(\d+)/);
        if (!bp) return '';
        const sys = Number(bp[1]), dia = Number(bp[2]);
        if (sys >= 140 || dia >= 90) return 'high';
        if (sys < 90) return 'low';
        return '';
      }
      const num = Number(String(entry.value).replace(/,/g, ''));
      if (!Number.isFinite(num)) return '';
      const range = refRange || (v ? { low: v.low ?? null, high: v.high ?? null } : null) || labFallbackRange(entry);
      if (!range) return '';

      const overHigh = v && v.key === '体温' ? num >= range.high : num > range.high;
      if (range.high !== null && range.high !== undefined && overHigh) return 'high';
      if (range.low !== null && range.low !== undefined && num < range.low) return 'low';
      return '';
    }
    function labTrendGroupOf(key) {
      const vital = LAB_TREND_VITALS.find(v => v.key === key);
      if (vital) return vital.body ? '身体計測' : 'バイタルサイン';
      if (LAB_TREND_RESP.some(r => r.key === key)) return '呼吸機能';
      const hit = LAB_GROUP_DEFS.find(([, re]) => re.test(key));
      return hit ? hit[0] : 'その他の検査';
    }
    const LAB_TREND_GROUP_ORDER = ['バイタルサイン', '身体計測', '呼吸機能', ...LAB_GROUP_DEFS.map(([n]) => n), 'その他の検査'];

    // Respiratory-function values (spirometry) shown in the trend; reference values are a general guide, never a record range.
    const LAB_TREND_RESP = [
      { key: '1秒率', unit: '%', ref: '70以上', low: 70, regex: /((?:一|1)秒率|FEV\s*1(?:\.0)?\s*%)\D{0,4}(\d+(?:\.\d+)?)\s*%/i },
      { key: '%肺活量', unit: '%', ref: '80以上', low: 80, regex: /(%\s*肺活量|%\s*VC)\D{0,4}(\d+(?:\.\d+)?)\s*%/i },
      { key: '1秒量', unit: 'L', ref: '', regex: /((?:一|1)秒量|FEV\s*1(?:\.0)?(?![\d.%]))\s*[:：]?\s*(\d(?:\.\d+)?)\s*L(?![A-Za-z])/i },
      { key: '肺活量', unit: 'mL', ref: '', regex: /((?<![%A-Za-z])肺活量)\s*[:：]?\s*(\d[\d,]*(?:\.\d+)?)\s*(?:mL|ml|ＭＬ)/ },
      { key: 'PEF', unit: 'L/分', ref: '', regex: /(PEF|ピークフロー)\s*[:：]?\s*(\d{2,3})(?![\d%])/i }
    ];
    // A target/threshold phrase ("37.5℃以上で報告", "SpO2 95%以上を維持") is not a measurement.
    const LAB_TREND_THRESHOLD_AFTER = /^\s*(?:以上|以下|未満|超|を超え|を上回|を下回|になっ|なら|の場合|時に|で報告|を目標|を維持|に上昇|に低下|まで上昇|まで低下|に改善|に回復|に戻|まで)/;
    // Vital signs and spirometry written inside a sentence ("入院時のバイタルは体温36.5℃、…", "呼吸機能検査：1秒率62%") are read here.
    // Only whitelisted keys with a plausible value are taken; patient quotes (「」) and subjective cards are skipped.
    function labTrendProseEntries(text, have, item) {
      const t = String(text || '').normalize('NFKC');
      if (!t || /[「」]/.test(t) || (item && item.type === 's')) return [];
      const taken = new Set((have || []).map(e => e.key));
      const out = [];
      const push = (key, value, unit, vital) => { if (!taken.has(key)) { taken.add(key); out.push({ key, name: key, value: String(value).replace(/\s+/g, ''), unit, ref: '', flag: '', note: '', vital: vital || null }); } };
      // The same clause may describe a change caused by an intervention ("酸素2L開始し、SpO2 94%に上昇"): that value is a course note, not a separate measurement.
      const ok = m => m && !LAB_TREND_THRESHOLD_AFTER.test(t.slice(m.index + m[0].length)) && !/(?:開始|投与|吸入|施行|実施|変更|増量|減量|使用)(?:し|後|して|した)[、,]?\s*$/.test(t.slice(Math.max(0, m.index - 12), m.index));
      LAB_VITAL_DEFS.forEach(d => {
        const re = new RegExp(d.regex.source, d.regex.flags.replace('g', '') + 'g');
        let m; while ((m = re.exec(t)) !== null) { if (ok(m)) { push(d.key, m[m.length - 1] && /^\d/.test(m[m.length - 1]) ? m[m.length - 1] : m[1], LAB_TREND_VITALS.find(v => v.key === d.key).unit, LAB_TREND_VITALS.find(v => v.key === d.key)); break; } }
      });
      const bp = /(?:血圧|(?<![A-Za-z])BP)\s*[:：]?\s*(\d{2,3})\s*\/\s*(\d{2,3})(?!\d)/.exec(t);
      if (ok(bp) && Number(bp[1]) > Number(bp[2])) push('血圧', `${bp[1]}/${bp[2]}`, 'mmHg', LAB_TREND_VITALS.find(v => v.key === '血圧'));
      LAB_TREND_RESP.forEach(d => { const m = d.regex.exec(t); if (ok(m)) push(d.key, m[2], d.key === '肺活量' && /L$/.test(m[0]) && !/mL|ml/i.test(m[0]) ? 'L' : d.unit); });
      return out;
    }

    function buildLabTrendTable(items, options = {}) {
      const includeVitals = options.includeVitals !== false;

      const expanded = expandCombinedLabItems((items || []).filter(i => isActiveLabEvidence(i) && !/^(?:児|新生児)\s*[:：]/.test(String(i.text || '').normalize('NFKC'))));
      const parsed = [];
      expanded.forEach(item => {
        const core = parseLabTrendEntries(item.text) || [];
        const entries = core.concat(labTrendProseEntries(item.text, core, item));
        if (!entries.length) return;
        const usable = entries.filter(e => includeVitals || !e.vital);
        if (usable.length) parsed.push({ item, entries: usable });
      });

      const dayGroups = groupItemsByDay(parsed.map(p => ({ timestamp: p.item.timestamp, _p: p })));
      const columns = [];
      const columnIndex = new Map();
      dayGroups.forEach(g => {
        const stamps = [];
        g.items.forEach(x => { const ts = (x.timestamp || '').trim() || '日時不明'; if (!stamps.includes(ts)) stamps.push(ts); });
        const clockMin = ts => { const c = timestampClockPart(ts); if (!c) return -1; const [h, mi] = c.split(':').map(Number); return h * 60 + mi; };
        stamps.map((ts, i) => ({ ts, i })).sort((a, b) => (clockMin(a.ts) - clockMin(b.ts)) || (a.i - b.i)).forEach(({ ts }) => {
          if (columnIndex.has(ts)) return;
          columnIndex.set(ts, columns.length);
          columns.push({ key: ts, day: g.day || (ts === '日時不明' ? '日時不明' : ''), time: timestampClockPart(ts) });
        });
      });
      const rowsByKey = new Map();
      parsed.forEach(({ item, entries }) => {
        const col = (item.timestamp || '').trim() || '日時不明';
        entries.forEach(e => {
          if (!rowsByKey.has(e.key)) rowsByKey.set(e.key, { key: e.key, group: labTrendGroupOf(e.key), units: new Map(), ref: '', vital: e.vital, cells: {} });
          const row = rowsByKey.get(e.key);
          if (e.unit) row.units.set(e.unit, (row.units.get(e.unit) || 0) + 1);
          if (!row.ref && e.ref) { row.ref = e.ref; row.refEntryUnit = e.unit || ''; }
          (row.cells[col] = row.cells[col] || []).push({ value: e.value, unit: e.unit, flag: '', note: e.note, itemId: item.id || null, text: item.text, _e: e });
        });
      });

      const ageGroup = options.ageGroup !== undefined ? options.ageGroup
        : detectAgeGroupFromText([options.sourceText || '', ...expanded.slice(0, 40).map(i => i.text || '')].join('\n'));
      const childGuide = ageGroup ? CHILD_VITAL_GUIDES[ageGroup] : null;
      const vitalRefText = key => {
        if (!childGuide) return LAB_TREND_VITAL_REF_TEXT[key] || '';
        if (key === '脈拍') return `${childGuide.pulse[0]}〜${childGuide.pulse[1]}（${childGuide.label}）`;
        if (key === '呼吸数') return `${childGuide.resp[0]}〜${childGuide.resp[1]}（${childGuide.label}）`;
        if (key === '血圧') return `（${childGuide.label}は判定しません）`;
        return LAB_TREND_VITAL_REF_TEXT[key] || '';
      };
      const rows = Array.from(rowsByKey.values()).map(row => {
        const unit = Array.from(row.units.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || (row.vital ? row.vital.unit : '');
        const range = parseLabReferenceRange(row.ref);

        const rowRefUnit = refUnitOf(row.ref) || row.refEntryUnit || '';
        Object.values(row.cells).forEach(list => list.forEach(c => {
          const e = c._e;
          const ownRange = e.ref ? parseLabReferenceRange(e.ref) : null;
          const useRange = ownRange || range;
          const refUnit = ownRange ? (refUnitOf(e.ref) || e.unit || '') : rowRefUnit;
          let entry = e;
          if (useRange && !e.flag && !e.vital && e.unit && refUnit && !sameLabUnit(e.unit, refUnit)) {
            const ratio = labUnitRatio(e.unit, refUnit);
            const num = Number(String(e.value).replace(/,/g, ''));
            if (!ratio || !Number.isFinite(num)) { c.flag = ''; delete c._e; return; }
            entry = { ...e, value: String(num * ratio) };
          }
          c.flag = labTrendFlag(entry, useRange, childGuide);
          delete c._e;
        }));
        const respGuide = !row.ref && !row.vital ? (LAB_TREND_RESP.find(r => r.key === row.key) || {}).ref || '' : '';
        return { key: row.key, group: row.group, unit, ref: row.ref || (row.vital ? vitalRefText(row.key) : respGuide), refIsGuide: !row.ref && (!!row.vital || !!respGuide), cells: row.cells };
      });
      const vitalOrder = k => LAB_TREND_VITALS.findIndex(v => v.key === k);
      rows.sort((a, b) => (LAB_TREND_GROUP_ORDER.indexOf(a.group) - LAB_TREND_GROUP_ORDER.indexOf(b.group)) ||
        (a.group === 'バイタルサイン' || a.group === '身体計測' ? vitalOrder(a.key) - vitalOrder(b.key) : 0));

      const used = columns.filter(c => rows.some(r => r.cells[c.key]));
      return { columns: used, rows };
    }
    const LAB_TREND_VITAL_REF_TEXT = { '体温': '37.5未満', '脈拍': '60〜100', '血圧': '上90〜139・下90未満', '呼吸数': '12〜20', 'SpO2': '95以上' };

    let cardLabFlagCache = null;
    function resetCardLabFlags() { cardLabFlagCache = null; }
    function cardLabFlagsFor(itemId) {
      if (!cardLabFlagCache) {
        cardLabFlagCache = new Map();
        try {
          const cp = getCurrentPatient();
          const table = buildLabTrendTable((cp && cp.items) || [], { includeVitals: true, sourceText: (cp && cp.sourceText) || '' });
          table.rows.forEach(r => Object.values(r.cells).forEach(list => list.forEach(c => {
            if (!c.itemId || !c.flag) return;
            if (!cardLabFlagCache.has(c.itemId)) cardLabFlagCache.set(c.itemId, []);
            cardLabFlagCache.get(c.itemId).push({ value: c.value, flag: c.flag, key: r.key });
          })));
        } catch (e) {   }
      }
      return cardLabFlagCache.get(itemId) || [];
    }

    // v.141 (1) cross-reference: records filed under other needs that mention this need's keywords are shown as "参考情報" (links only; sufficiency verdicts are not changed)
    const CROSS_REF_KEYWORDS = {
      1: /呼吸|咳|痰|SpO2|Spo2|息切れ|喫煙|酸素/,
      2: /食欲|食事|摂取|体重|嘔吐|吐き気|水分|飲水|間食|ジュース|お菓子|朝食/,
      3: /多尿|頻尿|尿量|排尿|便秘|下痢|排便|尿糖|尿ケトン|尿中/,
      4: /歩行|転倒|ふらつ|運動|筋力|ギプス|骨折|リハビリ|エアロバイク|散歩/,
      5: /睡眠|眠れ|不眠|倦怠感|だるさ|だるい|夜間|寝起き|起床|就寝/,
      6: /更衣|着替|身じたく|身支度|衣服|制服/,
      7: /体温|発熱|悪寒|熱が/,
      8: /清潔|入浴|洗髪|口腔|歯列矯正|ブラケット|歯磨|ニキビ|皮膚|注射部位/,
      9: /同室|病室|ナースコール|低血糖|安全|転倒|環境/,
      10: /感情|不安|涙|泣|怒|口をきか|表情|甘え|反発|ストレート|落ち込み|口論/,
      11: /信仰|宗教|価値観|大切にして/,
      12: /学校|部活|仕事|役割|学級|通学|授業|担任|養護教諭/,
      13: /余暇|趣味|ゲーム|マンガ|漫画|友だち|友人|スポーツ|水泳|サッカー|野球|ピアノ|習い事|英会話|音楽|読書|散歩/,
      14: /学習|説明を|理解|指導|セルフケア|自己注射|血糖測定|クイズ|知識|質問|メモ/
    };
    function crossRefItemsForNeed(items, needId) {
      const re = CROSS_REF_KEYWORDS[needId];
      if (!re) return [];
      return items.filter(i => i.type !== 'unnecessary' && !(i.hendersonIds || []).includes(needId) && re.test(String(i.text || '')));
    }
    function crossRefHtml(items, need) {
      const hits = crossRefItemsForNeed(items, need.id);
      if (!hits.length) return '';
      const label = h => { const ids = (h.hendersonIds || []).map(id => (typeof HENDERSON_NEEDS !== 'undefined' ? (HENDERSON_NEEDS.find(n => n.id === id) || {}).name : '') || '').map(n => String(n).replace(/^\d+\.\s*/, '')).filter(Boolean); return ids.length ? ids.join('・') : '未分類'; };
      const rows = hits.slice(0, 8).map(h => `<li><span class="xref-from">${escapeHtml(label(h))}</span> ${escapeHtml(String(h.text || '').length > 70 ? String(h.text).slice(0, 70) + '…' : String(h.text || ''))}</li>`).join('');
      return `<details class="xref"><summary>参考情報（他の項目の記録 ${hits.length}件）</summary><ul>${rows}${hits.length > 8 ? `<li class="xref-more">ほか${hits.length - 8}件</li>` : ''}</ul></details>`;
    }

    // v.141 (3) cross-cutting themes: filter/dim cards by theme without changing classification
    const CROSS_THEMES = [
      { key: 'adolescence', label: '思春期・発達課題', re: /思春期|中学|1[0-9]歳|甘え|反発|自己管理|お母さんにまかせ|部活|友人|友だち|ニキビ|口をきか|感情的|内向的|学級委員|誰にも知られたくない|発達課題|初経|月経/ },
      { key: 'family', label: '家族システム', re: /祖母|祖父|母親|父親|両親|兄|家族|自営|家業|面会|きょうだい|お母さん|お兄ちゃん|家庭/ },
      { key: 'selfcare', label: '自己管理・セルフケア', re: /自己注射|自己血糖|セルフケア|補食|血糖測定|インスリン|食事表|カーボ|スライディング/ }
    ];
    function crossThemesOf(text) { const t = String(text || ''); return CROSS_THEMES.filter(c => c.re.test(t)).map(c => c.key).join(' '); }
    window.setCrossTheme = function(key) {
      window.__crossTheme = window.__crossTheme === key ? '' : key;
      const v = document.getElementById('view-assessment'); if (v) v.dataset.xtheme = window.__crossTheme || '';
      renderCrossThemeBar(getCurrentPatient());
    };
    function renderCrossThemeBar(cp) {
      const bar = document.getElementById('xt-bar'); if (!bar) return;
      const items = ((cp && cp.items) || []).filter(i => i.type !== 'unnecessary');
      const cur = window.__crossTheme || '';
      const v = document.getElementById('view-assessment'); if (v) v.dataset.xtheme = cur;
      bar.innerHTML = '<span class="xt-title">横断で見る</span>' + CROSS_THEMES.map(c => {
        const n = items.filter(i => c.re.test(String(i.text || ''))).length;
        return `<button type="button" class="xt-chip${cur === c.key ? ' is-on' : ''}" aria-pressed="${cur === c.key}" onclick="setCrossTheme('${c.key}')">${escapeHtml(c.label)} <b>${n}</b></button>`;
      }).join('');
      bar.classList.toggle('hidden', !items.length);
    }

    // presentation only: long comma-run values (labs, vitals) are shown as separate segments; the stored text is unchanged
    function segmentLongValueRunHtml(html, plain) {
      if (plain.length < 60) return html;
      const segs = plain.split('、');
      if (segs.length < 5 || segs.filter(t => /\d/.test(t)).length < 3 || segs.filter(t => t.length <= 16).length / segs.length < 0.8 || /。.{8,}/.test(plain)) return html;
      return html.split('、').map((seg, i, a) => seg ? `<span class="card-seg">${seg}${i < a.length - 1 ? '<span class="card-seg-sep">、</span>' : ''}</span>` : '').join('');
    }
    function cardTextWithLabFlagsHtml(item) {
      return segmentLongValueRunHtml(cardTextWithLabFlagsRawHtml(item), String((item && item.text) || ''));
    }
    function cardTextWithLabFlagsRawHtml(item) {
      const text = String((item && item.text) || '');
      const flags = item && item.id ? cardLabFlagsFor(item.id) : [];
      if (!flags.length) return escapeHtml(text);

      const hits = [];
      flags.forEach(f => {
        const pattern = String(f.value).split('/').map(escapeRegExp).join('\\s*\\/\\s*');
        const re = new RegExp(`(?<![\\d.,])${pattern}(?![\\d])`, 'g');
        let m;
        while ((m = re.exec(text)) !== null) {
          const start = m.index, end = m.index + m[0].length;
          if (hits.some(h => start < h.end && end > h.start)) continue;
          hits.push({ start, end, f });
          break;
        }
      });
      hits.sort((a, b) => a.start - b.start);
      let html = '', pos = 0;
      hits.forEach(({ start, end, f }) => {
        const hasArrow = /^\s*[^\s\d(（、,。↑↓]{0,12}\s*[↑↓]/.test(text.slice(end));
        const label = f.flag === 'high' ? '基準より高い値' : '基準より低い値';
        html += escapeHtml(text.slice(pos, start)) +
          `<span class="lt-val lt-${f.flag} card-lab-flag" title="${escapeHtml(f.key)}：${label}（検査値の推移と同じ判定）">${escapeHtml(text.slice(start, end))}${hasArrow ? '' : `<span class="lt-arrow">${f.flag === 'high' ? '↑' : '↓'}</span>`}</span>`;
        pos = end;
      });
      return html + escapeHtml(text.slice(pos));
    }

    function labTrendTableToTsv(table) {
      const head = ['項目', '単位', '基準値', ...table.columns.map(c => [c.day, c.time].filter(Boolean).join(' ') || '日時不明')];
      const lines = [head.join('\t')];
      table.rows.forEach(r => lines.push([r.key, r.unit, r.ref, ...table.columns.map(c => (r.cells[c.key] || [])
        .map(x => `${x.value}${x.flag === 'high' ? '↑' : x.flag === 'low' ? '↓' : ''}${x.note ? `(${x.note})` : ''}`).join(' / '))].join('\t')));
      return lines.join('\n');
    }

    let labTrendIncludeVitals = true;
    try { labTrendIncludeVitals = localStorage.getItem('nursing_lab_trend_vitals') !== 'off'; } catch (e) {   }
    function renderLabTrend() {
      const wrap = document.getElementById('lab-trend-table-wrap');
      if (!wrap) return;
      const cp = getCurrentPatient();
      const table = buildLabTrendTable(cp.items || [], { includeVitals: labTrendIncludeVitals, sourceText: cp.sourceText || '' });
      const toggle = document.getElementById('lab-trend-show-vitals');
      if (toggle) toggle.checked = labTrendIncludeVitals;
      window.__labTrendLast = table;
      renderClinicalIndices();
      if (!table.rows.length) {
        wrap.innerHTML = `<div class="lab-trend-empty"><i class="fa-solid fa-flask-vial"></i><p>検査値${labTrendIncludeVitals ? 'やバイタルサイン' : ''}のカードがありません。</p><p>分類ボードで記録を「分類開始」すると、ここに日付ごとの表ができます。</p></div>`;
        return;
      }

      const dayCells = [];
      table.columns.forEach(c => {
        const last = dayCells[dayCells.length - 1];
        if (last && last.day === c.day) last.span++;
        else dayCells.push({ day: c.day, span: 1 });
      });
      const hasTimes = table.columns.some(c => c.time);
      let html = '<table class="lab-trend-table"><thead><tr><th class="lt-item" rowspan="' + (hasTimes ? 2 : 1) + '">項目</th>';
      html += dayCells.map(d => `<th class="lt-day" colspan="${d.span}">${escapeHtml(d.day || '日時不明')}</th>`).join('') + '</tr>';
      if (hasTimes) html += '<tr>' + table.columns.map(c => `<th class="lt-time">${escapeHtml(c.time || '—')}</th>`).join('') + '</tr>';
      html += '</thead><tbody>';
      let group = null;
      table.rows.forEach(r => {
        if (r.group !== group) {
          group = r.group;
          html += `<tr class="lt-group"><th colspan="${table.columns.length + 1}"><span class="lt-group-label">${escapeHtml(group)}</span></th></tr>`;
        }
        html += `<tr><th class="lt-item"><span class="lt-name">${escapeHtml(r.key)}</span>${r.unit ? `<span class="lt-unit">${escapeHtml(r.unit)}</span>` : ''}${r.ref ? `<span class="lt-ref">${r.refIsGuide ? '目安 ' : '基準 '}${escapeHtml(r.ref)}</span>` : ''}</th>`;
        html += table.columns.map(c => {
          const list = r.cells[c.key];
          if (!list) return '<td class="lt-empty"></td>';
          return `<td>${list.map(x => `<button type="button" class="lt-val ${x.flag ? 'lt-' + x.flag : ''}" ${x.itemId ? `onclick="jumpToBoardCard('${safeDomId(x.itemId)}')"` : ''} title="${escapeHtml(x.text || '')}${x.itemId ? '（クリックで分類ボードのカードへ）' : ''}">${escapeHtml(x.value)}${x.unit && x.unit !== r.unit ? `<small>${escapeHtml(x.unit)}</small>` : ''}${x.flag === 'high' ? '<span class="lt-arrow">↑</span>' : x.flag === 'low' ? '<span class="lt-arrow">↓</span>' : ''}${x.note ? `<span class="lt-note">${escapeHtml(x.note)}</span>` : ''}</button>`).join('')}</td>`;
        }).join('') + '</tr>';
      });
      html += '</tbody></table>';
      wrap.innerHTML = html;
    }
    // ==========================================================================
    // Shared compact comparison of lab values / vital signs for pages other than 検査値の推移 (assessment table, lab panel).
    // Built from buildLabTrendTable so flags, units and reference ranges are identical to the trend page.
    // ==========================================================================
    function compareValueNumber(cell) {
      const m = String((cell && cell.value) || '').replace(/,/g, '').match(/^-?\d+(?:\.\d+)?$/);
      return m ? Number(m[0]) : null;
    }
    // Previous -> latest change of one row: the last two columns that hold a plain number.
    function compareValueChange(row, columns) {
      const nums = [];
      columns.forEach(c => { const list = row.cells[c.key]; if (!list || !list.length) return; const n = compareValueNumber(list[list.length - 1]); if (n !== null) nums.push({ n, cell: list[list.length - 1] }); });
      if (nums.length < 2) return null;
      const prev = nums[nums.length - 2], last = nums[nums.length - 1];
      const d = Math.round((last.n - prev.n) * 100) / 100;
      const pf = prev.cell.flag || '', lf = last.cell.flag || '';
      let judge = '';
      if (d !== 0) {
        if (pf && !lf) judge = '（基準内に戻った）';
        else if (!pf && lf) judge = lf === 'high' ? '（基準より高くなった）' : '（基準より低くなった）';
        else if (pf && lf && pf === lf) { const toward = (pf === 'high' && d < 0) || (pf === 'low' && d > 0); judge = toward ? `（改善傾向・まだ基準より${lf === 'high' ? '高い' : '低い'}）` : `（さらに基準から離れた）`; }
        else if (pf && lf && pf !== lf) judge = '（基準の反対側へ）';
      }
      return { delta: d, dir: d > 0 ? 'up' : d < 0 ? 'down' : 'same', flag: last.cell.flag || '', text: d === 0 ? '変化なし' : `${d > 0 ? '▲' : '▼'}${Math.abs(d)}${judge}` };
    }
    function compareValuesTableHtml(table, options = {}) {
      if (!table || !table.rows || !table.rows.length) return '';
      const maxCols = options.maxCols || 6;
      const cols = table.columns.slice(-maxCols);
      const hidden = table.columns.length - cols.length;
      const head = cols.map(c => `<th class="cmp-col" scope="col">${escapeHtml(c.day || '日時不明')}${c.time ? `<small>${escapeHtml(c.time)}</small>` : ''}</th>`).join('');
      let body = '';
      let group = null;
      table.rows.forEach(r => {
        if (r.group !== group) { group = r.group; body += `<tr class="lt-group"><th colspan="${cols.length + 2}"><span class="lt-group-label">${escapeHtml(group)}</span></th></tr>`; }
        const ch = compareValueChange(r, cols);
        const cells = cols.map(c => {
          const list = r.cells[c.key];
          if (!list) return '<td class="lt-empty"></td>';
          return `<td>${list.map(x => `<button type="button" class="lt-val ${x.flag ? 'lt-' + x.flag : ''}" ${x.itemId && options.jump !== false ? `onclick="jumpToBoardCard('${safeDomId(x.itemId)}')"` : ''} title="${escapeHtml(x.text || '')}${x.flag ? (x.flag === 'high' ? '（基準より高い値）' : '（基準より低い値）') : ''}">${escapeHtml(x.value)}${x.flag ? `<span class="lt-arrow">${x.flag === 'high' ? '↑' : '↓'}</span>` : ''}${x.note ? `<small>${escapeHtml(x.note)}</small>` : ''}</button>`).join('')}</td>`;
        }).join('');
        body += `<tr><th class="lt-item" scope="row"><span class="lt-name">${escapeHtml(r.key)}</span>${r.unit ? `<span class="lt-unit">${escapeHtml(r.unit)}</span>` : ''}${r.ref ? `<span class="lt-ref">${r.refIsGuide ? '目安 ' : '基準 '}${escapeHtml(r.ref)}</span>` : ''}</th>${cells}` +
          `<td class="cmp-change${ch ? ` cmp-${ch.dir}${ch.flag ? ' lt-' + ch.flag : ''}` : ''}">${ch ? escapeHtml(ch.text) : ''}</td></tr>`;
      });
      return `<div class="cmp-wrap${options.className ? ' ' + options.className : ''}"><table class="lab-trend-table cmp-table"><thead><tr><th class="lt-item" scope="col">項目</th>${head}<th class="cmp-col" scope="col">前→最新</th></tr></thead><tbody>${body}</tbody></table>` +
        `${hidden > 0 ? `<p class="cmp-note">古い${hidden}列は「検査値の推移」で見られます</p>` : ''}</div>`;
    }
    // Items -> comparison HTML (empty string when no lab/vital values are present).
    function renderCompareValuesHtml(items, options = {}) {
      let table;
      try { table = buildLabTrendTable(items || [], { includeVitals: options.includeVitals !== false, sourceText: options.sourceText || '' }); } catch (e) { return ''; }
      const html = compareValuesTableHtml(table, options);
      if (!html) return '';
      const n = table.rows.length;
      const title = options.title || '検査値・バイタルの比較';
      if (options.plain) return html;
      return `<details class="cmp-details"${options.open ? ' open' : ''}><summary><i class="fa-solid fa-table-list"></i> ${escapeHtml(title)}<span class="my-asm-muted">${n}項目</span></summary>${html}</details>`;
    }

    window.renderLabTrend = renderLabTrend;
    window.toggleLabTrendVitals = function(on) {
      labTrendIncludeVitals = !!on;
      try { localStorage.setItem('nursing_lab_trend_vitals', on ? 'on' : 'off'); } catch (e) {   }
      renderLabTrend();
    };
    window.copyLabTrendTable = async function() {
      const table = window.__labTrendLast;
      if (!table || !table.rows.length) return showToast('表にする検査値がありません', 'warn');
      try {
        await navigator.clipboard.writeText(labTrendTableToTsv(table));
        showToast('表をコピーしました。Excelやスプレッドシートにそのまま貼り付けられます', 'success');
      } catch (e) {
        showToast(['表をコピーできませんでした', { text: 'ブラウザがクリップボードへの書き込みを許可していない可能性があります。表を選んで Ctrl+C でコピーしてください。', detail: true }], 'error');
      }
    };

    // ==========================================================================

    // ==========================================================================
    const INDEX_FAMILY_WORD_REGEX = /(?:妻|夫|長男|長女|次男|次女|三男|三女|息子|娘|嫁|婿|母|父|祖母|祖父|兄|姉|弟|妹|孫|姪|甥|家族|キーパーソン)/;
    function firstPatientMatch(t, re) {
      const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
      let m;
      while ((m = g.exec(t)) !== null) {
        const before = t.slice(Math.max(0, m.index - 10), m.index);
        const lineStart = t.lastIndexOf('\n', m.index) + 1;
        if (!INDEX_FAMILY_WORD_REGEX.test(before) && !/家族構成|家族関係|家族歴/.test(t.slice(lineStart, m.index))) return m;
      }
      return null;
    }
    const round1 = v => Math.round(v * 10) / 10;
    // OCR often returns variant glyphs for 歳 (歲・嵗); they are read as 歳 for matching only, the source text is never changed.
    function normalizeAgeGlyphs(str) { return String(str || '').replace(/[歲嵗]/g, '歳'); }
    function extractClinicalBasics(text) {
      const t = normalizeAgeGlyphs(String(text || '').normalize('NFKC'));
      const ageM = firstPatientMatch(t, /(\d{1,3})\s*歳(?!\s*(?:から|より|で|頃|ごろ|の時|時))/);
      const sexM = firstPatientMatch(t, /(男性|女性|男児|女児)/);
      const heightM = t.match(/身長\s*[:：は]?\s*(\d{2,3}(?:\.\d+)?)\s*cm/i);
      const weights = [];
      const wRe = /体重\s*[:：は]?\s*(\d{1,3}(?:\.\d+)?)\s*kg/gi;
      let m;
      while ((m = wRe.exec(t)) !== null) weights.push({ value: Number(m[1]), src: t.slice(m.index, Math.min(t.length, m.index + m[0].length + 12)).split('\n')[0] });
      const usualM = t.match(/(?:普段|通常|平常時?|元々|もともと|以前|病前|健常時|半年前|\d{1,2}\s*(?:か月|ヶ月|カ月|ケ月|年)前)(?:は|の体重は?|体重は?)?\s*(\d{1,3}(?:\.\d+)?)\s*kg/);

      const infantAge = !ageM && /生後\s*\d+\s*(?:か月|ヶ月|カ月|ケ月|日)|日齢\s*\d+|修正\s*\d+\s*週/.test(t) ? 0 : null;
      return {
        age: ageM ? Number(ageM[1]) : infantAge,
        // 産褥・妊娠の記録で見つかった「男児・女児」は生まれた子のことであり、患者（母親）は女性
        sex: /褥婦|産婦|妊婦|産褥|分娩|出産|帝王切開/.test(t) && (!sexM || /児/.test(sexM[1])) ? 'female' : sexM ? (/男/.test(sexM[1]) ? 'male' : 'female') : null,
        height: heightM ? Number(heightM[1]) : null,
        weight: weights.length ? weights[0].value : null,
        weights,
        usualWeight: usualM ? Number(usualM[1]) : null,
        heightSrc: heightM ? heightM[0] : '',
        usualSrc: usualM ? usualM[0] : '',
        usualLabel: usualM ? (usualM[0].match(/半年前|\d{1,2}\s*(?:か月|ヶ月|カ月|ケ月|年)前/) || ['普段'])[0].replace(/\s+/g, '') : ''
      };
    }

    function extractSmoking(text, age) {
      const t = String(text || '').normalize('NFKC');
      let m;
      if ((m = t.match(/(\d{1,3})\s*本\s*[\/／]\s*日\s*[×xX✕*]\s*(\d{1,2})\s*年/))) return { perDay: Number(m[1]), years: Number(m[2]), src: m[0] };
      if ((m = t.match(/1日\s*(\d{1,3})\s*本\s*(?:を|、|程度|くらい|ぐらい)?\s*(\d{1,2})\s*年/))) return { perDay: Number(m[1]), years: Number(m[2]), src: m[0] };
      if ((m = t.match(/(\d{1,2})\s*年間?\s*[、,]?\s*1日\s*(\d{1,3})\s*本/))) return { perDay: Number(m[2]), years: Number(m[1]), src: m[0] };
      const perM = t.match(/(\d{1,3})\s*本\s*[\/／]\s*日|1日\s*(\d{1,3})\s*本/);
      const startM = t.match(/(\d{1,2})\s*歳(?:から|より)[^。\n]{0,15}?(?:喫煙|たばこ|タバコ|煙草)/) || t.match(/(?:喫煙|たばこ|タバコ|煙草)[^。\n]{0,10}?(\d{1,2})\s*歳(?:から|より)/);
      if (perM && startM) {
        const perDay = Number(perM[1] || perM[2]);
        const start = Number(startM[1]);
        const quitAgeM = t.match(/(\d{1,3})\s*歳で?禁煙/);
        const quitAgoM = t.match(/(\d{1,2})\s*年前(?:に|から)?禁煙/);
        let end = null;
        if (quitAgeM) end = Number(quitAgeM[1]);
        else if (quitAgoM && age) end = age - Number(quitAgoM[1]);
        else if (age && !/禁煙/.test(t)) end = age;
        if (end === null && !age && /禁煙/.test(t) && quitAgoM) return { partial: true, perDay, start };
        if (end !== null && end > start) return { perDay, years: end - start, src: `${startM[0]}…${perM[0]}${quitAgeM ? `…${quitAgeM[0]}` : quitAgoM ? `…${quitAgoM[0]}` : ''}` };
      }
      return null;
    }

    const ALCOHOL_DRINKS = [
      { name: 'ビール', re: /ビール\s*(\d{2,4})\s*(?:ml|mL|ミリリットル)/i, abv: 0.05 },
      { name: '発泡酒', re: /発泡酒\s*(\d{2,4})\s*(?:ml|mL)/i, abv: 0.05 },
      { name: 'チューハイ', re: /(?:チューハイ|酎ハイ)\s*(\d{2,4})\s*(?:ml|mL)/i, abv: 0.07 },
      { name: 'ワイン', re: /ワイン\s*(\d{2,4})\s*(?:ml|mL)/i, abv: 0.12 },
      { name: '焼酎', re: /焼酎\s*(\d{2,4})\s*(?:ml|mL)/i, abv: 0.25 },
      { name: '日本酒', re: /日本酒\s*(\d+(?:\.\d+)?)\s*合/, abv: 0.15, perUnitMl: 180 },
      { name: 'ウイスキー', re: /ウイスキー\s*(\d{2,4})\s*(?:ml|mL)/i, abv: 0.4 }
    ];
    function extractAlcohol(text) {
      const t = String(text || '').normalize('NFKC');
      for (const d of ALCOHOL_DRINKS) {
        const m = t.match(d.re);
        if (!m) continue;
        const ml = Number(m[1]) * (d.perUnitMl || 1);
        const after = t.slice(m.index, m.index + m[0].length + 8);
        const freq = /[\/／]\s*日|毎日|1日/.test(after) ? '1日あたり' : ((after.match(/週\s*\d+\s*回/) || [])[0] || '1回あたり');
        return { name: d.name, ml, grams: round1(ml * d.abv * 0.8), abv: d.abv, freq, src: m[0] + (after.slice(m[0].length).match(/^\s*[\/／]\s*日/) || [''])[0] };
      }
      return null;
    }
    function latestLabValue(table, key) {
      const row = table && table.rows.find(r => r.key === key);
      if (!row) return null;
      for (let i = table.columns.length - 1; i >= 0; i--) {
        const c = row.cells[table.columns[i].key];
        if (c && c.length) {
          const v = Number(String(c[c.length - 1].value).replace(/,/g, ''));
          if (Number.isFinite(v)) return { value: v, when: table.columns[i].key };
        }
      }
      return null;
    }
    function bmiCategory(bmi) {
      if (bmi < 18.5) return '低体重';
      if (bmi < 25) return '普通体重';
      if (bmi < 30) return '肥満（1度）';
      if (bmi < 35) return '肥満（2度）';
      if (bmi < 40) return '肥満（3度）';
      return '肥満（4度）';
    }
    function egfrStage(v) {
      if (v >= 90) return 'G1（正常または高値）';
      if (v >= 60) return 'G2（正常または軽度低下）';
      if (v >= 45) return 'G3a（軽度〜中等度低下）';
      if (v >= 30) return 'G3b（中等度〜高度低下）';
      if (v >= 15) return 'G4（高度低下）';
      return 'G5（末期腎不全）';
    }

    function computeClinicalIndices(text, items) {
      const basics = extractClinicalBasics(text);
      const table = buildLabTrendTable(items || [], { includeVitals: true });
      const out = [];
      const missing = [];
      const { age, sex, height, weight } = basics;
      const h = height ? height / 100 : null;
      if (h && weight) {
        const bmi = round1(weight / (h * h));
        if (age !== null && age < 6) {
          out.push({ key: 'kaup', name: 'カウプ指数', value: round1(bmi), unit: '', detail: `体重${weight}kg ÷ 身長${height}cm²（m）`, note: '乳幼児：15〜19が普通の目安', level: bmi < 15 || bmi > 19 ? 'warn' : '' });
        } else if (age !== null && age < 16) {
          const rohrer = weight / Math.pow(height, 3) * 1e7;
          out.push({ key: 'rohrer', name: 'ローレル指数', value: Math.round(rohrer), unit: '', detail: `体重${weight}kg ÷ 身長${height}cm³ × 10⁷`, note: '学童：115〜145が普通の目安', level: rohrer < 115 || rohrer > 145 ? 'warn' : '' });
        } else {
          out.push({ key: 'bmi', name: 'BMI', value: bmi.toFixed(1), unit: 'kg/m²', detail: `体重${weight}kg ÷（身長${height}cm）²`, note: `${bmiCategory(bmi)}（日本肥満学会の基準：18.5以上25未満が普通体重）`, level: bmi < 18.5 || bmi >= 25 ? 'warn' : '' });
          const ibw = 22 * h * h;
          const pct = weight / ibw * 100;
          out.push({ key: 'ibw', name: '標準体重（BMI 22）', value: round1(ibw), unit: 'kg', detail: `22 ×（身長${height}cm）²`, note: `今の体重は標準体重の${Math.round(pct)}%（%IBW）${pct < 80 ? '：80%未満は中等度以上の栄養障害の目安' : pct > 120 ? '：120%を超えている' : ''}`, level: pct < 80 || pct > 120 ? 'warn' : '' });
        }
      } else if (height || weight) missing.push({ name: age !== null && age < 6 ? 'カウプ指数' : age !== null && age < 16 ? 'ローレル指数' : 'BMI・標準体重', need: !height ? '身長' : '体重' });
      if (weight && basics.usualWeight && basics.usualWeight !== weight) {
        const diff = weight - basics.usualWeight;
        const pct = diff / basics.usualWeight * 100;
        out.push({ key: 'wchange', name: `${basics.usualLabel === '普段' ? '普段' : basics.usualLabel}からの体重の変化`, value: `${diff > 0 ? '+' : ''}${round1(diff)}`, unit: 'kg', detail: `${basics.usualLabel}${basics.usualWeight}kg → ${weight}kg`, note: `${pct > 0 ? '+' : ''}${round1(pct)}%${pct <= -5 ? '：5%以上の減少は栄養状態の悪化に注意（1か月5%・6か月10%以上が目安）' : pct >= 5 ? '：急な増加は体液の貯留（むくみ・心不全）にも注意' : ''}`, level: Math.abs(pct) >= 5 ? 'warn' : '' });
      }
      const wRow = table.rows.find(r => r.key === '体重');
      if (wRow) {
        const seq = table.columns.map(c => (wRow.cells[c.key] || [])[0]).filter(Boolean).map(x => Number(x.value)).filter(Number.isFinite);
        if (seq.length >= 2 && seq[0] !== seq[seq.length - 1]) {
          const d = seq[seq.length - 1] - seq[0];
          out.push({ key: 'wtrend', name: '記録の期間の体重の変化', value: `${d > 0 ? '+' : ''}${round1(d)}`, unit: 'kg', detail: `${seq[0]}kg → ${seq[seq.length - 1]}kg（${seq.length}回の測定）`, note: '検査値の推移の表の体重の行から計算', level: '' });
        }
      }
      const smoking = extractSmoking(text, age);
      if (smoking && smoking.partial) {
        missing.push({ name: 'ブリンクマン指数', need: `年齢（${smoking.start}歳から${smoking.perDay}本/日の喫煙年数を出すのに必要）` });
      } else if (smoking) {
        const bi = smoking.perDay * smoking.years;
        const py = smoking.perDay / 20 * smoking.years;
        out.push({ key: 'brinkman', name: 'ブリンクマン指数', value: bi, unit: '', detail: `${smoking.perDay}本/日 × ${smoking.years}年（記録：${smoking.src}）`, note: bi >= 400 ? '400以上：肺がん・COPDなどのリスクが高いとされる目安' : '400未満', level: bi >= 400 ? 'warn' : '' });
        out.push({ key: 'packyears', name: 'パックイヤー（箱・年）', value: round1(py), unit: '', detail: `${smoking.perDay}本 ÷ 20本 × ${smoking.years}年`, note: '1日1箱（20本）を1年吸って1パックイヤー', level: '' });
      } else if (/喫煙|タバコ|たばこ|煙草/.test(String(text || '')) && !/(?:喫煙(?:歴)?|タバコ|たばこ|煙草)\s*[:：]?\s*(?:なし|無し|無|吸わない)|非喫煙|吸わない|喫煙しない/.test(String(text || '').normalize('NFKC'))) {
        missing.push({ name: 'ブリンクマン指数', need: '1日の本数と喫煙した年数（例：20本/日×40年）' });
      }
      const alcohol = extractAlcohol(text);
      if (alcohol) {
        out.push({ key: 'alcohol', name: '純アルコール量', value: alcohol.grams, unit: `g（${alcohol.freq}）`, detail: `${alcohol.name} ${alcohol.ml}mL × ${Math.round(alcohol.abv * 100)}% × 0.8（記録：${alcohol.src}）`, note: '節度ある適度な飲酒は1日平均 約20gまで（厚生労働省）', level: alcohol.freq === '1日あたり' && alcohol.grams > 20 ? 'warn' : '' });
      }
      const cre = latestLabValue(table, 'Cre');
      if (cre && age !== null && age >= 18 && sex) {
        const egfr = 194 * Math.pow(cre.value, -1.094) * Math.pow(age, -0.287) * (sex === 'female' ? 0.739 : 1);
        out.push({ key: 'egfr', name: 'eGFR（推算糸球体ろ過量）', value: round1(egfr), unit: 'mL/分/1.73m²', detail: `Cre ${cre.value}mg/dL（${cre.when}）・${age}歳・${sex === 'female' ? '女性' : '男性'}（日本人の推算式）`, note: `${egfrStage(egfr)}。高齢者・筋肉量の少ない人では高めに出ることがある`, level: egfr < 60 ? 'warn' : '' });
      } else if (cre) missing.push({ name: 'eGFR', need: age === null ? '年齢' : !sex ? '性別' : '18歳以上であること' });
      if (h && weight && age !== null && age >= 18 && sex) {
        const bee = sex === 'male' ? 66.47 + 13.75 * weight + 5.0 * height - 6.76 * age : 655.1 + 9.56 * weight + 1.85 * height - 4.68 * age;
        out.push({ key: 'bee', name: '基礎エネルギー消費量（Harris-Benedict式）', value: Math.round(bee), unit: 'kcal/日', detail: `${sex === 'female' ? '女性' : '男性'}・${age}歳・身長${height}cm・体重${weight}kg`, note: '必要エネルギー量 ＝ 基礎エネルギー消費量 × 活動係数 × ストレス係数（病状に合わせて係数を選ぶ）', level: '' });
      }
      return { basics, indices: out, missing };
    }
    function renderClinicalIndices() {
      const box = document.getElementById('clinical-indices');
      if (!box) return;
      const cp = getCurrentPatient();
      const text = (DOM.sourceText.value || cp.sourceText || (cp.items || []).map(i => i.text).join('\n'));
      const { indices, missing } = computeClinicalIndices(text, cp.items || []);
      if (!indices.length && !missing.length) { box.innerHTML = ''; box.classList.add('hidden'); return; }
      box.classList.remove('hidden');
      box.innerHTML = `<div class="ci-head"><i class="fa-solid fa-calculator"></i> 記録から自動で計算した指標</div>
        <div class="ci-grid">${indices.map(x => `<div class="ci-card ${x.level ? 'ci-warn' : ''}">
          <div class="ci-name">${escapeHtml(x.name)}</div>
          <div class="ci-value">${escapeHtml(String(x.value))}<span class="ci-unit">${escapeHtml(x.unit || '')}</span></div>
          <div class="ci-note">${escapeHtml(x.note || '')}</div>
          <div class="ci-detail">${escapeHtml(x.detail || '')}</div>
        </div>`).join('')}</div>
        ${missing.length ? `<p class="ci-missing"><i class="fa-solid fa-circle-info"></i> 計算できなかった指標：${missing.map(m => `${escapeHtml(m.name)}（${escapeHtml(m.need)}が記録に見つかりません）`).join('、')}</p>` : ''}
        <p class="ci-caution">記録の文章から自動で読み取って計算しています。読み取りが正しいか、計算に使った値（各欄の下）を確かめてから使ってください。</p>`;
    }
    window.renderClinicalIndices = renderClinicalIndices;

    // ==========================================================================

    // ==========================================================================
    const LAB_VAL_KEY_REGEX_SOURCE = LAB_FIND_KEYS.map(escapeRegExp).join('|');
    // Any lab name the app recognises (value-check dictionary, card-recognition keys, trend-table names), matched case-insensitively:
    // a card with a known name and a unit is not "OCR-corrupted" just because it has no standard range of its own.
    const LAB_ANY_KNOWN_KEY_REGEX = new RegExp(`(?<![A-Za-z])(?:${Array.from(new Set([...LAB_FIND_KEYS, ...LAB_KEY_NUM_PATTERNS.map(([k]) => k), ...LAB_TREND_EXTRA_KEYS])).sort((a, b) => b.length - a.length).map(escapeRegExp).join('|')})(?![A-Za-z])`, 'i');
    const LAB_VAL_START_REGEX = new RegExp(`^(?:【[^】]{0,12}】\\s*)?(${LAB_VAL_KEY_REGEX_SOURCE})(?![A-Za-z])\\s*(?:[(（{][^)）}]{0,16}[)）}])?\\s*[:：=]?\\s*([-+]?\\d[\\d,]*(?:\\.\\d+)?)\\s*([^\\s(（↑↓、，,。;；]*)\\s*([↑↓])?(.*)$`);
    const LAB_VAL_CHANGE_EXEMPT = ['CRP', 'BNP', 'Dダイマー'];
    const LAB_VAL_RELATED_NEEDS = { Hb: '1.呼吸（酸素の運搬）・4.姿勢（活動時のふらつき）', Ht: '1.呼吸（酸素の運搬）・4.姿勢', RBC: '1.呼吸（酸素の運搬）・4.姿勢', Alb: '2.食事（栄養状態）', TP: '2.食事（栄養状態）',
      WBC: '7.体温・8.清潔（創部の感染予防）', CRP: '7.体温・8.清潔（創部の感染予防）', BUN: '3.排泄・2.食事（水分）', Cre: '3.排泄', Cr: '3.排泄', Na: '2.食事（水分・電解質）', K: '2.食事（水分・電解質）', Cl: '2.食事（水分・電解質）' };
    function labValNum(v) { return Number(String(v).replace(/,/g, '')); }
    function labValFmt(v) {
      if (!Number.isFinite(v)) return '';
      const a = Math.abs(v);
      return a >= 1000 ? Math.round(v).toLocaleString('en-US') : a >= 100 ? String(Math.round(v * 10) / 10) : a >= 10 ? String(Math.round(v * 10) / 10) : String(Math.round(v * 100) / 100);
    }

    function labValRepairUnit(u, stdUnit) {
      const s = String(u || '').replace(/\s+/g, '');
      if (!s || !stdUnit) return '';
      const cands = [s.replace(/\/21$/, '/dL').replace(/\/2l$/i, '/dL').replace(/\/d1$/i, '/dL').replace(/\/dl$/i, '/dL'), s.replace(/\/1$/, '/L').replace(/\/l$/, '/L'), s.replace(/\/ML$/, '/μL').replace(/\/uL$/i, '/μL')];
      return cands.map(normalizeLabUnit).find(c => c === normalizeLabUnit(stdUnit)) || '';
    }

    function analyzeLabCard(text, previous) {
      const src = String(text || '').trim();
      // 上付き指数（10⁴）は NFKC で「104」になり桁が変わるため、先に 10^4 の形にそろえる。
      const t = src.replace(/10([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g, (m0, sup) => '10^' + Array.from(sup).map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)).join('')).normalize('NFKC');
      const m = LAB_VAL_START_REGEX.exec(t);
      if (!m) {

        const looksLab = /\d\s*(?:U\/L|mg\/dL|g\/dL|mEq\/L|\/[μu]L|×\s*10)/i.test(t);
        const hasKnownKey = LAB_ANY_KNOWN_KEY_REGEX.test(t);
        if (looksLab && !hasKnownKey) return { kind: 'broken', source: src, quality: 'corrupted', reasons: ['検査項目名または数値がOCRで崩れている可能性があります'], reasonKinds: ['broken'] };
        return null;
      }
      const written = m[1];
      const key = LAB_STANDARDS[written] ? written : (LAB_JAPANESE_ALIASES[written] || Object.keys(LAB_STANDARDS).find(k => k.toLowerCase() === written.toLowerCase()));
      const std = key && LAB_STANDARDS[key];
      if (!std) return null;
      const rest = m[5] || '';
      const refM = rest.match(/[(（]基準値[:：]?\s*([^)）]*)[)）]/);
      const unitNote = rest.match(/単位[「『]([^」』]*)[」』]を([^と]*)と読み替え/);
      const rec = { kind: 'lab', key, written, source: src, valueRaw: m[2], unitRaw: m[3] || '', arrow: m[4] || '', quality: 'valid', reasons: [], reasonKinds: [], notes: [], prediction: null, ref: null, status: 'unknown', value: labValNum(m[2]), unit: '' };
      if (unitNote) rec.notes.push(`単位は原文「${unitNote[1]}」を${unitNote[2]}と読み替えて比べています`);
      const stdUnit = normalizeLabUnit(std.unit);
      const u = normalizeLabUnit(m[3] || '');

      let valueStd = null, unitOk = true;
      if (!u) { valueStd = (typeof LAB_UNIT_VARIES !== 'undefined' && LAB_UNIT_VARIES.has(key)) || /^\s*(?:以下|未満|以上|超)/.test(rest) ? null : rec.value; rec.unit = ''; }
      else {
        const resolved = resolveLabUnit(key, m[2], m[3] || '');
        if (resolved) { valueStd = labValNum(resolved.value); rec.unit = resolved.unit || std.unit; }
        else {
          const ratio = labUnitRatio(u, std.unit);
          if (ratio) { valueStd = rec.value * ratio; rec.unit = u; rec.convertNote = `単位が${std.unit}と違うため換算して比べています`; }
          else { unitOk = false; }
        }
      }
      if (!unitOk) { rec.quality = 'suspicious'; rec.reasons.push(`単位「${m[3]}」が読み取れません`); rec.reasonKinds.push('unit'); }
      const range = parseLabReferenceRange(std.ref);
      if (valueStd !== null && range) {
        const lowB = range.low !== null && range.low !== undefined ? range.low * 0.3 : 0;
        const highB = range.high !== null && range.high !== undefined ? (range.low === null || range.low === undefined ? range.high * 100 : range.high * 10) : Infinity;
        if (valueStd < lowB || valueStd > highB) {
          const off = valueStd < lowB ? (range.low || 1) / Math.max(valueStd, 1e-9) : valueStd / (range.high || 1);
          rec.quality = 'suspicious';
          rec.reasons.push(valueStd < lowB ? '一般的な範囲に比べて極端に小さい値です' : '一般的な範囲に比べて極端に大きい値です');
          rec.reasonKinds.push(off >= 50 ? 'digits' : 'magnitude');
        }
      }

      if (refM) {
        const given = refM[1].trim();
        const generic = `${std.ref}${std.unit}`.replace(/\s+/g, '') === given.replace(/\s+/g, '') || std.ref.replace(/\s+/g, '') === given.replace(/\s+/g, '');
        rec.ref = { text: given, origin: generic ? 'unverified' : 'source', range: parseLabReferenceRange(given), unit: refUnitOf(given) || (generic ? '' : u) }; // 単位の書かれていない基準値は、同じカードの測定値と同じ単位とみなす（換算後の値と混ぜない）
      } else if (range) rec.ref = { text: `${std.ref} ${std.unit}`.trim(), origin: 'general', range, unit: std.unit };

      if (previous && Number.isFinite(previous.valueStd) && valueStd !== null && previous.valueStd > 0 && valueStd >= 0 && !LAB_VAL_CHANGE_EXEMPT.includes(key)) {
        const ratio = valueStd / previous.valueStd;
        if (ratio >= 8 || ratio <= 1 / 8) {
          rec.quality = 'suspicious'; rec.reasons.push(`${previous.phase ? previous.phase + 'の' : '前の'}値（${labValFmt(previous.valueStd)}）との変化が大きく、実際の変化かOCRの誤読かを原本で確認する必要があります`);
          rec.reasonKinds.push('change'); rec.changeRatio = ratio;
        }
      }
      rec.valueStd = valueStd; rec.stdUnit = std.unit;
      if (valueStd !== null && Number.isFinite(valueStd) && rec.value !== valueStd) { rec.originalValue = rec.value; rec.value = valueStd; } // 原値は originalValue／valueRaw に残し、value は単位と対になる換算後の値にする
      if (rec.quality === 'valid' && rec.convertNote) rec.notes.push(rec.convertNote);

      if (rec.quality === 'valid') {
        const r = rec.ref && rec.ref.range;
        if (valueStd === null || !r) rec.status = 'unknown';
        else {
          let cmp = valueStd;

          if (rec.ref.unit) {
            const ratio2 = sameLabUnit(std.unit, rec.ref.unit) ? 1 : labUnitRatio(std.unit, rec.ref.unit);
            cmp = ratio2 ? valueStd * ratio2 : null;
          }
          const d = cmp === null ? null : labDirection(cmp, r, rec.arrow);
          rec.status = d === null ? 'unknown' : d === 'high' ? 'high' : d === 'low' ? 'low' : 'normal';
        }
      } else rec.status = 'review';
      // v.201 小児の検査値は年齢別の基準が必要。小児で安全に使える基準（CRP・Na・Cl）以外は、成人の基準で高値・低値を判定しない（値と単位はそのまま残す）。
      if (rec.quality === 'valid' && typeof extractionContext === 'function' && typeof CHILD_SAFE_LAB_REFERENCE_KEYS !== 'undefined' && extractionContext().child && !CHILD_SAFE_LAB_REFERENCE_KEYS.has(key)) {
        rec.adultReferenceNotUsed = rec.ref; rec.status = 'unknown'; rec.childReferenceNeeded = true;
        rec.notes.push('小児のため、成人の基準では判定していません（年齢別の基準で確認）。');
      }

      if (rec.quality === 'suspicious' && range && valueStd !== null && valueStd !== undefined && !rec.reasonKinds.includes('unit') && !rec.reasonKinds.includes('digits')) {
        const dw = labDirection(valueStd, range, rec.arrow);
        rec.asWritten = dw === 'high' ? '高値' : dw === 'low' ? '低値' : dw === 'normal' ? '基準範囲内' : '';
        rec.asWrittenRatio = dw === 'high' && range.high ? valueStd / range.high : null;
      }

      if (rec.quality === 'suspicious' && (rec.reasonKinds.includes('digits') || rec.reasonKinds.includes('unit')) && !rec.valueRaw.includes('.') && range) {
        const digits = rec.valueRaw.replace(/[,\-+]/g, '');
        const lowW = range.low !== null && range.low !== undefined ? range.low * 0.6 : 0, highW = range.high !== null && range.high !== undefined ? range.high * 1.6 : Infinity;
        const cands = [], places = [];
        for (let j = 0; j <= 4; j++) { const v = Number(digits) / Math.pow(10, j); if (v >= lowW && v <= highW) { cands.push(v); places.push(j); } }
        const unitFixed = labValRepairUnit(m[3] || '', std.unit);
        if (cands.length === 1) {
          const cand = cands[0];
          const prevOk = previous && Number.isFinite(previous.valueStd) && Math.abs(cand / previous.valueStd - 1) <= 0.3;
          const conf0 = prevOk ? 'high' : (rec.reasonKinds.includes('unit') && !unitFixed ? 'low' : 'medium');
          // 単位の読み替えと小数点の補正を両方行う推定は、確度を高くも中ともせず「不明」にする（原本確認まで判断しない）
          const dual = !!m[3] && normalizeLabUnit(m[3]) !== normalizeLabUnit(std.unit) && places[0] > 0;
          const conf = conf0 !== 'low' && dual ? 'unknown' : conf0;
          const why = [];
          if (rec.reasonKinds.includes('unit')) why.push(unitFixed ? `単位「${m[3]}」が「${std.unit}」の読み間違いではないか` : `単位「${m[3]}」が崩れている`);
          if (rec.reasonKinds.includes('digits')) why.push('単位または小数点が崩れた可能性');
          if (prevOk) why.push(`${previous.phase ? previous.phase + 'の' : '前の'}値 ${labValFmt(previous.valueStd)} ${std.unit} との表記・桁の整合性`); else why.push(`桁を動かして${std.unit}の想定の幅（基準のおよそ0.6〜1.6倍）に入る読み方が1つだけ（基準範囲に入るという意味ではありません）`);
          if (conf !== 'low' && ((range.low !== null && range.low !== undefined && cand < range.low) || (range.high !== null && range.high !== undefined && cand > range.high))) why.push(`この候補どおりなら${range.low !== null && range.low !== undefined && cand < range.low ? '低値' : '高値'}になります`);
          rec.prediction = { confidence: conf, value: conf === 'low' ? null : cand, text: conf === 'low' ? '' : `${key} ${cand.toFixed(places[0])} ${std.unit}`, reason: why.join('、') };
        } else rec.prediction = { confidence: 'low', value: null, text: '', reason: cands.length ? '読み方の候補が複数あり、1つに絞れません' : '一般的な範囲に収まる読み方が見つかりません' };
      }
      return rec;
    }

    const LAB_RESP_DEFS = [
      { key: '%肺活量', regex: /(%\s*肺活量|%\s*VC|％\s*VC)\D{0,4}(\d+(?:\.\d+)?)\s*%/i, low: 80, ref: '80%以上' },
      { key: '1秒率', regex: /((?:一|1)秒率|FEV\s*1(?:\.0)?\s*%?)\D{0,4}(\d+(?:\.\d+)?)\s*%/i, low: 70, ref: '70%以上' }
    ];
    // Vital signs are read from both Japanese names and the abbreviations used in nursing records (BT/KT/T, HR/P, RR/R, BP); each line may hold several vitals.
    const LAB_VITAL_DEFS = [
      { key: '体温', regex: /(?:体温|(?<![A-Za-z])(?:BT|KT|T))\s*[:：]?\s*(3[4-9](?:\.\d)?|4[0-2](?:\.\d)?)(?![\d])\s*(?:°C|℃|度)?/, unit: '℃', judge: v => v >= 37.5 ? 'high' : v < 35.5 ? 'low' : 'normal', ref: '35.5〜37.4℃' },
      { key: '脈拍', regex: /(?:脈拍|脈|心拍数?|(?<![A-Za-z])(?:HR|PR|P))\s*[:：]?\s*(\d{2,3})(?![\d.%A-Za-z/])\s*(?:回|bpm)?/, unit: '回/分', judge: v => v > 100 ? 'high' : v < 60 ? 'low' : 'normal', ref: '60〜100回/分' },
      { key: '呼吸数', regex: /(?:呼吸数|呼吸|(?<![A-Za-z])(?:RR|R))\s*[:：]?\s*(\d{1,2})(?![\d.%A-Za-z/])\s*(?:回)?/, unit: '回/分', judge: v => v > 20 ? 'high' : v < 12 ? 'low' : 'normal', ref: '12〜20回/分' },
      { key: 'SpO2', regex: /(?:SpO2|SPO2|Spo2|SpO₂|酸素飽和度)\D{0,3}(\d{2,3})\s*%/i, unit: '%', judge: v => v < 95 ? 'low' : 'normal', ref: '95%以上' }
    ];
    const LAB_STATUS_LABEL = { high: '高値', low: '低値', normal: '基準範囲内', review: '要確認', unknown: '判定不可' };
    // v.270 lab-reading rules from the owner's review memo (2026-11-13; it cites WHO 2024 haemoglobin cut-offs, JCCLS common reference ranges, ASPEN, JSH 2019, ACG).
    // General conditions (not case branches): (1) a sex-specific definition applies when the sex is written in the record; (2) an assay-method-dependent item is held (判定保留) when the record
    // gives neither its method nor its own reference range; (3) a value that cannot be confirmed but would be a major abnormality if it were right gets a higher confirmation priority.
    const LAB_SEX_DEFINITION = { Hb: { male: 13.0, female: 12.0, unit: 'g/dL', what: '貧血', source: 'WHO 2024・成人' } };
    const LAB_METHOD_DEPENDENT = { ALP: { unit: 'U/L', methods: [{ name: 'IFCC法', re: /IFCC/i, lo: 38, hi: 113 }, { name: 'JSCC法', re: /JSCC|JSS|ＪＳＣＣ/i, lo: 106, hi: 322 }] } };
    const LAB_PRIORITY_RATIO = { AST: 5, ALT: 5 }; // written value at or above this multiple of the upper limit: confirm the original first (ACG: 5×ULN and above is beyond a mild elevation)
    const BP_OFFICE_CLASSES = ['正常血圧', '正常高値血圧', '高値血圧', 'Ⅰ度高血圧', 'Ⅱ度高血圧', 'Ⅲ度高血圧'];
    function bpOfficeClass(s, d) { // 高血圧治療ガイドライン2019・診察室血圧。収縮期と拡張期のうち高い方の分類
      const rs = s >= 180 ? 5 : s >= 160 ? 4 : s >= 140 ? 3 : s >= 130 ? 2 : s >= 120 ? 1 : 0;
      const rd = d >= 110 ? 5 : d >= 100 ? 4 : d >= 90 ? 3 : d >= 80 ? 2 : 0;
      const rank = Math.max(rs, rd);
      return { rank, name: BP_OFFICE_CLASSES[rank] };
    }

    function analyzeLabData(cp) {
      // 小児の記録では成人の基準で高低を判定しない（患者全体の文脈で判断する）
      return withExtractionContext(String(cp.sourceText || '') + '\n' + (cp.items || []).map(i => i.text).join('\n'), () => analyzeLabDataCore(cp));
    }
    function analyzeLabDataCore(cp) {
      const expanded = expandCombinedLabItems((cp.items || []).filter(isActiveLabEvidence));

      const items = groupItemsByDay(expanded).flatMap(group => group.items.slice().sort((a, b) => {
        const minutes = item => {
          const clock = timestampClockPart(item.timestamp);
          if (!clock) return -1;
          const [h, m] = clock.split(':').map(Number);
          return h * 60 + m;
        };
        return minutes(a) - minutes(b);
      }));
      const labs = [], broken = [], resp = [], vitals = [];
      const respiratoryEvents = new Set();
      const lastValid = {};
      items.forEach(item => {
        const text = String(item.text || '');
        const t = text.normalize('NFKC');
        const phase = String(item.timestamp || '').replace(/\s*\d{1,2}[:：]\d{2}.*$/, '').trim();
        LAB_RESP_DEFS.forEach(d => { const mm = t.match(d.regex); if (mm) { const v = Number(mm[2]); const event = `${d.key}\0${v}\0${String(item.timestamp || '').normalize('NFKC')}\0${!item.timestamp || item.timestamp === '日時不明' ? t.replace(/\s+/g,'') : ''}`; if (respiratoryEvents.has(event)) return; respiratoryEvents.add(event); resp.push({ key: d.key, source: text.trim(), value: v, raw: mm[2], ref: d.ref, status: v >= d.low ? 'normal' : 'low', phase, def: d }); } });
        LAB_VITAL_DEFS.forEach(d => { const mm = t.match(d.regex); if (mm && !((d.key === '呼吸数' && Number(mm[1]) < 5) || (d.key === '脈拍' && Number(mm[1]) < 30))) { const v = Number(mm[1]); vitals.push({ key: d.key, source: text.trim(), value: v, raw: mm[1], unit: d.unit, ref: d.ref, status: d.judge(v), phase, oxygen: d.key === 'SpO2' && /酸素|(?:^|[^Sp])O2\s*\d|\d\s*L\s*\/?\s*分|カニュ|マスク|ネーザル/i.test(t.replace(/Sp[O0]2|SPO2|SpO₂/gi, '')) && !/室内気|room air|\bRA\b/i.test(t), roomAir: d.key === 'SpO2' && /室内気|room air|\bRA\b/i.test(t) }); } });
        const bp = t.match(/(?:血圧|(?<![A-Za-z])BP)\D{0,3}(\d{2,3})\s*[/／]\s*(\d{2,3})/);
        if (bp) { const s = Number(bp[1]), dd = Number(bp[2]); vitals.push({ key: '血圧', source: text.trim(), value: `${s}/${dd}`, unit: 'mmHg', ref: '収縮期100〜139・拡張期60〜89mmHg', status: bpComponentStatus(s, dd).overall, bpParts: bpComponentStatus(s, dd), phase }); }
        const r = analyzeLabCard(text, null);
        if (!r) return;
        if (r.kind === 'broken') { r.phase = phase; r.itemId = item.id; broken.push(r); return; }

        const knownDay = dayRank(timestampDayPart(item.timestamp)) !== null;
        const withPrev = analyzeLabCard(text, knownDay ? lastValid[r.key] || null : null);
        withPrev.phase = phase; withPrev.itemId = item.id; withPrev.timeKnown = knownDay;
        labs.push(withPrev);
        if (knownDay && withPrev.quality === 'valid') lastValid[r.key] = { valueStd: withPrev.valueStd, phase };
      });

      broken.forEach(b => {
        const mm = b.source.normalize('NFKC').match(/(\d+(?:\.\d+)?)\s*(U\/L|mg\/dL|g\/dL)/i);
        if (!mm) return;
        const v = Number(mm[1]), unit = normalizeLabUnit(mm[2]);
        // 項目名が読めない値は、数値と単位が近いという理由だけで項目を推定しない（別の項目の可能性を残す）
        b.partial = { value: mm[1], unit: mm[2] };
      });

      const ast = labs.find(l => l.key === 'AST' && l.reasonKinds.includes('change')), alt = labs.find(l => l.key === 'ALT' && l.reasonKinds.includes('change'));
      if (ast && alt) { const note = '数値の欠落・入れ替わりではないかと予想されますが、原文だけでは確定できません（確度：低）'; ast.notes.push(note); alt.notes.push(note); }
      return { labs, broken, resp, vitals };
    }

    function isLabTextUnreliable(text) {
      let r = null;
      try { r = analyzeLabCard(text, null); } catch (e) { return false; }
      if (!r) return false;
      return r.kind === 'broken' || (r.quality === 'suspicious' && (r.reasonKinds.includes('unit') || r.reasonKinds.includes('digits')));
    }

    function buildLabAssessment(cp) {
      const { labs, broken, resp, vitals } = analyzeLabData(cp);
      const allText = (cp.items || []).filter(isActiveLabEvidence).map(i => String(i.text || '')).join('\n').normalize('NFKC');
      const ctx = {
        surgery: /術後|手術|術式|全摘|切除|開腹|腹腔鏡|オペ/.test(allText), fasting: /絶飲食|絶食|禁食|NPO/.test(allText),
        bleeding: /出血|血性|ドレーン/.test(allText), infection: /発熱|膿|発赤|腫脹|熱感|排膿|悪寒|感染徴候/.test(allText), smoking: /喫煙|煙草|タバコ|ブリンクマン/.test(allText),
        fever: vitals.some(v => v.key === '体温' && v.status === 'high'), kawasaki: /川崎病/.test(allText + String(cp.sourceText || '')), preg: /妊娠|妊婦|産褥|褥婦|周産期/.test(allText)
      };
      const basics = extractClinicalBasics(String(cp.sourceText || '') + '\n' + allText);
      const facts = [], reviews = [], thoughts = [];
      let timeNoteShown = false; // 採血時刻の注意は、同じ時期の値について最初の考察に1回だけ書く
      const byKey = {};
      labs.forEach(l => { (byKey[l.key] = byKey[l.key] || []).push(l); });
      const phaseText = l => l.phase ? `（${l.phase}）` : '';
      Object.keys(byKey).forEach(key => {
        const list = byKey[key];
        const std = LAB_STANDARDS[key];
        const valid = list.filter(l => l.quality === 'valid');
        // Values that share one recorded phase label cannot be ordered by that label; their true timing comes from the source (e.g. gestational weeks), so no trend is claimed.
        const samePhase = valid.length >= 2 && valid.every(l => l.phase && l.phase === valid[0].phase);
        const ordered = valid.every(l => l.timeKnown) && !samePhase;
        const seq = valid.map(l => labValFmt(l.valueStd)).join(ordered ? ' → ' : ' ／ ');
        const lines = [];
        if (valid.length) {
          const last = valid[valid.length - 1];
          // (1) sex-specific definition (only when the sex is written; pregnancy is not judged with the non-pregnant cut-off)
          const sd = LAB_SEX_DEFINITION[key], sexKey = basics.sex === 'male' ? 'male' : (basics.sex === 'female' && !ctx.preg ? 'female' : '');
          last.sexLow = sd && sexKey && Number.isFinite(last.valueStd) && last.valueStd < sd[sexKey] ? { limit: sd[sexKey], who: sexKey === 'male' ? '男性' : '女性', what: sd.what, source: sd.source, unit: sd.unit } : null;
          // (2) assay-method-dependent item: hold when neither the method nor the record's own reference range is written
          const md = LAB_METHOD_DEPENDENT[key];
          if (md && Number.isFinite(last.valueStd) && !(last.ref && last.ref.origin === 'source') && !md.methods.some(x => x.re.test(allText))) {
            const vs = md.methods.map(x => last.valueStd > x.hi ? 'high' : last.valueStd < x.lo ? 'low' : 'normal');
            if (new Set(vs).size > 1) { last.methodPending = { unit: md.unit, parts: md.methods.map((x, i) => ({ name: x.name, v: vs[i], range: `${x.lo}〜${x.hi}` })) }; last.status = 'unknown'; }
          }
          last.belowSex = !!last.sexLow || (basics.sex === 'male' && (key === 'Hb' || key === 'Ht') && Number.isFinite(last.valueStd) && last.valueStd < (key === 'Hb' ? 13.5 : 40));
          const belowSex = last.belowSex;
          lines.push(`${key}：${seq} ${last.stdUnit || (std ? std.unit : '')}${last.unitRaw && last.valueRaw && !sameLabUnit(last.unitRaw, last.stdUnit || '') ? `（原文：${last.valueRaw} ${last.unitRaw}）` : ''}`.trim());
          if (last.methodPending) lines.push(`　判定：判定保留（測定法が記録にないため。${last.methodPending.parts.map(x => `${x.name}の基準（${x.range} ${last.methodPending.unit}）なら${LAB_STATUS_LABEL[x.v]}`).join('、')}）`);
          else if (last.sexLow && last.status === 'normal' && last.ref && last.ref.text) lines.push(`　判定：記録の基準値（${last.ref.text}）の範囲内。ただし${last.sexLow.who}の${last.sexLow.what}の目安（${Number(last.sexLow.limit).toFixed(1)} ${last.sexLow.unit}未満・${last.sexLow.source}）に該当します`);
          else if (last.ref) lines.push(`　判定：${LAB_STATUS_LABEL[last.status]}${last.ref.text ? `（基準値 ${last.ref.text}・${last.ref.origin === 'source' ? '記録に記載された基準値（出典未確認）' : last.ref.origin === 'unverified' ? '記録の基準値（内蔵値と一致・由来未確認）' : 'アプリ内蔵の一般的な基準値（性別・年齢・施設で異なります）'}）` : ''}`);
          else lines.push(`　判定：${LAB_STATUS_LABEL[last.status]}`);
          if (!ordered) lines.push('　日時の順序を確認できない値を含むため、数値の並びを推移として判定していません。');
          if (samePhase && /妊娠\s*\d+\s*週/.test(allText) && /産褥|分娩後|産後/.test(valid[0].phase)) lines.push('　これらの値は妊娠中の記録に由来する可能性があり、産褥の測定値としては扱いません（測定時期・週数は原文で確認）。');

          if (ordered && valid.length >= 2) {
            const first = valid[0], pct = (last.valueStd - first.valueStd) / (first.valueStd || 1);
            const dir = pct <= -0.05 ? '低下' : pct >= 0.05 ? '上昇' : '';
            if (dir) lines.push(`　推移：${first.phase ? first.phase + 'より' : '以前より'}${dir}しています${last.status === 'normal' && !belowSex ? '（基準範囲内の変化）' : ''}。`);
            else lines.push('　推移：大きな変化はありません。');
            last.trend = dir ? (dir === '低下' ? 'down' : 'up') : 'flat'; last.trendPct = pct;
          }
          last.notes.forEach(n => lines.push(`　注：${n}`));
          if (!last.sexLow && basics.sex === 'male' && (key === 'Hb' || key === 'Ht') && last.status === 'normal' && Number.isFinite(last.valueStd) && last.valueStd < (key === 'Hb' ? 13.5 : 40)) lines.push(`　注：男性の一般的な目安（${key === 'Hb' ? '13.5〜17.5 g/dL' : '40〜52%'}）より低めです。男女共通の広い基準範囲の中でも、男性としては低めの可能性があります。施設の男性用の基準値があれば、それで確認してください。`);
          if (key === 'ALP' && !(last.ref && last.ref.origin === 'source')) lines.push(`　注：ALPの基準値は測定法で大きく異なります（共用基準範囲：${LAB_METHOD_DEPENDENT.ALP.methods.map(x => `${x.name} ${x.lo}〜${x.hi} U/L`).join('、')}）。原文の測定法と施設の基準値を確認してください。内蔵の基準との比較は参考にとどめます。`);
        }
        list.filter(l => l.quality !== 'valid').forEach(l => {
          lines.push(`${key}：原文「${l.source}」${phaseText(l)}`);
          lines.push('　データ確認：原本確認が必要');
          lines.push(l.reasonKinds.includes('unit') || l.reasonKinds.includes('digits') ? '　判定：要確認（判定不可：単位・桁の確認が必要。この値では低値・高値を判断しません）' : '　判定：要確認');
          if (l.asWritten && l.asWritten !== '基準範囲内') lines.push(`　仮に原文どおりなら：${l.asWritten}（原本で確認できるまで、看護問題・看護計画の根拠には使いません）`);
          if (l.asWritten === '高値' && l.asWrittenRatio && LAB_PRIORITY_RATIO[l.key] && l.asWrittenRatio >= LAB_PRIORITY_RATIO[l.key]) lines.push(`　確認の優先度：高（原文どおりなら基準の上限の約${l.asWrittenRatio.toFixed(1)}倍で、重要な異常です。まず原本で読み取りを確認し、原文どおりだった場合は医療者に確認・報告してください）`);
          if (l.prediction && l.prediction.value !== null && l.prediction.value !== undefined && ['medium', 'high', 'unknown'].includes(l.prediction.confidence)) {
            lines.push(`　推定候補：${l.prediction.text} 前後ではないかと予想されます（推定確度：${{ high: '高', medium: '中', unknown: '不明（単位の読み替えと桁の補正を両方行っているため、原本で確認できるまで確度は判断しません）' }[l.prediction.confidence]}）。原文の値は書き換えていません。`);
            lines.push(`　理由：${l.prediction.reason}。OCRで単位または小数点が崩れた可能性があります。原本確認が必要です。`);
          } else {
            lines.push(`　${l.reasons.join('。')}。OCR誤読の可能性があります。原本確認が必要です。`);
          }
          l.notes.forEach(n => lines.push(`　注：${n}`));
          if (l.reasonKinds.includes('change')) lines.push('　（要確認の値は、基準値の判定と推移には使っていません）');
          reviews.push(`${key}${phaseText(l)}`);
        });
        facts.push(lines.join('\n'));

        if (valid.length) {
          const last = valid[valid.length - 1];
          const abnormal = last.status === 'high' || last.status === 'low';
          const down = last.trend === 'down', up = last.trend === 'up';
          let th = '';
          const belowSex = last.belowSex;
          const fv = valid[0], fm = labValFmt, un0 = last.stdUnit || (std ? std.unit : ''), un = /^[%/]/.test(un0) || !un0 ? un0 : ' ' + un0;
          const seqTxt = ordered && valid.length >= 2 ? `${fm(fv.valueStd)}から${fm(last.valueStd)}${un}` : '';
          // 測定時刻が「手術当日」などで術前か術後か分からない値は、術後の変化と断定しない
          const timeAmbiguous = ctx.surgery && !/術後|POD|帰室後/i.test(last.phase || '') && (!last.phase || /^(?:手術)?当日$|術中/.test(last.phase));
          const timeNote = timeAmbiguous && !timeNoteShown ? (timeNoteShown = true, `${last.phase || 'この時期'}の値は、採血時刻（手術の前か後か）が記録から分からないため、術後の変化と決めずに採血時刻を確認する。`) : '';
          const infNote = ctx.infection || ctx.fever ? '発熱や創部などの感染徴候の記載があるため、感染の可能性も含めて評価が必要である。' : '数値だけでは感染の有無を判断できない。';
          const lookAt = '検査実施時刻・体温・創部・ドレーン排液・呼吸状態などを合わせて評価する必要がある。';
          if (['Hb', 'Ht', 'RBC'].includes(key) && (down || last.status === 'low' || last.sexLow || belowSex) && ctx.surgery) th = `${key}が${seqTxt ? seqTxt + 'に低下している' : (down ? '低下している' : last.sexLow || belowSex ? `${fm(last.valueStd)}${un}である` : '低値である')}。${last.sexLow ? `${last.sexLow.who}では${last.sexLow.what}を示唆する所見であり、` : belowSex ? '男性としては低めの値であり、' : ''}手術に伴う出血や輸液による希釈などが影響した可能性がある。出血量・循環動態・顔色・倦怠感・活動時の症状を確認する必要がある。${timeNote}`;
          else if (['Hb', 'Ht', 'RBC'].includes(key) && (down || last.status === 'low') && !ctx.surgery) th = `${key}が${down ? '低下' : '低値'}しているが、原因は現時点の情報だけでは判断できません。追加情報が必要です。`;
          else if (['Alb', 'TP'].includes(key) && (down || last.status === 'low')) th = (ctx.surgery || ctx.fasting) ? `${key}が${seqTxt ? seqTxt + 'に低下している' : (down ? '低下している' : '低値である')}。手術侵襲に伴う炎症や体液変動（輸液による希釈など）${ctx.fasting ? '、摂取制限（絶飲食など）' : ''}の影響が考えられる。低栄養と断定せず、食事摂取量・体重変化・浮腫・創傷治癒の経過などと合わせて評価する${key === 'Alb' ? '（Albは単独で栄養状態の指標にしない）' : ''}。${timeNote}` : `${key}が${down ? '低下' : '低値'}しているが、原因は現時点の情報だけでは判断できません。低栄養と断定せず、食事摂取量・体重変化・浮腫などの追加情報が必要です。`;
          else if (['WBC', 'CRP'].includes(key) && last.status === 'high' && ctx.kawasaki) th = `${key}の上昇は、川崎病（確定または疑い）の急性期にみられる炎症所見として矛盾しないが、これだけで原因は決められません。細菌感染の有無は発熱の経過・他の検査・医師の判断で確認が必要です。`;
          else if (['WBC', 'CRP'].includes(key) && last.status === 'high') th = ctx.surgery ? (key === 'CRP' && fv && fv !== last && fv.status === 'high' ? `CRPは${fv.phase || '以前'}から${fm(fv.valueStd)}と高く、その後${fm(last.valueStd)}${un}となっている。以前から上昇しているため、術後の変化だけが原因とはいえない（以前からの上昇の原因も確認する）。手術侵襲による炎症反応の可能性はあるが、${infNote}${lookAt}${timeNote}` : `${key}は${seqTxt ? `${seqTxt}に${up ? '増加' : '変化'}している` : `${fm(last.valueStd)}${un}と高値である`}。手術侵襲による炎症反応の可能性があるが、${infNote}${lookAt}${timeNote}`) : `${key}が高値だが、原因は現時点の情報だけでは判断できません。感染徴候などの追加情報が必要です。`;
          else if (key === 'ALP' && last.methodPending) th = `ALPは${fm(last.valueStd)}${un}で、測定法によって判定が分かれる（${last.methodPending.parts.map(x => `${x.name}の基準なら${LAB_STATUS_LABEL[x.v]}`).join('、')}）。測定法を確認するまで、肝胆道系への影響の根拠にはしない。γGTP・ALT・T-Bilなどと合わせて評価する。`;
          else if (key === 'AST' && last.status === 'high') th = `ASTが${fm(last.valueStd)}${un}と高値である。肝細胞の障害のほか、骨格筋由来や溶血なども考える。ALT・γGTP・T-Bilなどと合わせて評価する${ctx.surgery ? '（手術・薬剤の影響も含めて）' : ''}。`;
          else if (['AST', 'ALT', 'ALP', 'γGTP', 'T-Bil'].includes(key) && last.status === 'high') th = `${key}が高値のため、肝胆道系への影響の可能性が考えられるが、${ctx.surgery ? '手術・' : ''}薬剤などの影響も含め、現時点の情報だけでは判断できません。経過の確認が必要です。`;
          else if (['BUN', 'Cre', 'Cr'].includes(key) && last.status === 'high') th = `${key}が高値のため、脱水や腎機能の変化の可能性が考えられる。尿量・水分出納と合わせて確認が必要である。`;
          else if (['Na', 'K', 'Cl'].includes(key) && abnormal) th = `${key}が${last.status === 'high' ? '高値' : '低値'}のため、摂取状況・輸液・症状（嘔気・倦怠感・不整脈など）と合わせて確認が必要である。`;
          else if (abnormal) th = `${key}が${last.status === 'high' ? '高値' : '低値'}ですが、現時点の情報だけでは判断できません。追加情報が必要です。`;
          if (th) thoughts.push({ key, text: th, needs: (LAB_VAL_RELATED_NEEDS[key] || '').replace(ctx.surgery ? /$^/ : /（創部の感染予防）/, '') });
        }
      });
      broken.forEach(b => {
        const lines = [`原文「${b.source}」${phaseText(b)}`, '　判定：項目不明・判定不可', '　検査項目名または数値がOCRで崩れている可能性があります。原本確認が必要です。（検査値としては扱わず、ヘンダーソンの分類にも入れていません）'];
        if (b.partial) lines.push(`　読み取れた数値と単位「${b.partial.value} ${b.partial.unit}」は、どの検査項目の値か特定できないため、項目名の候補は示しません。`);
        facts.push(lines.join('\n'));
        reviews.push('読み取れない文字列');
      });

      const respLines = [];
      resp.forEach(r => {
        const dateNote = /\d{1,2}\s*[\/月]\s*\d{1,2}|\d{4}\s*[\/\-年]|\d{1,2}[:：]\d{2}/.test(String(r.source || '').normalize('NFKC')) ? '' : `\n　注：検査を実施した日の記載がありません。記録されている場所${r.phase ? `（${r.phase}）` : ''}の日時は、実施した日時とは限りません（先に実施した結果が転記されている場合があります）。`;
        respLines.push(`${r.key}：${r.raw}%${r.phase ? `（${r.phase}）` : ''}\n　判定：${r.status === 'normal' ? '基準範囲内' : '低値'}（一般的な目安 ${r.ref}。年齢・性別・施設・判定法で基準が異なるため、参考として見てください）${r.key === '1秒率' ? '\n　注：1秒率だけで慢性閉塞性肺疾患（COPD）とは診断できません（気管支拡張薬後の測定・症状・画像などを合わせた医師の判断です）。年齢とともに低下しやすく、固定の70%では評価が難しい場合があります。' : ''}${dateNote}`);
        if (r.key === '1秒率' && r.status === 'low') thoughts.push({ key: '1秒率', text: `${(resp.find(x => x.key === '%肺活量' && x.status === 'normal') || {}).raw ? `%肺活量は${resp.find(x => x.key === '%肺活量' && x.status === 'normal').raw}%と目安の範囲内である一方、` : ''}1秒率が${r.raw}%と一般的な目安（70%）を下回っているため、気流閉塞（閉塞性の換気パターン）が疑われるが、年齢・基準の違いもあり、診断は医師の判断です。${ctx.smoking ? '喫煙歴の影響の可能性も考えられるが、現時点では推測に留まります。' : ''}術後の呼吸器合併症のリスク評価として、呼吸状態の観察が必要です。`, needs: '1.呼吸' });
        if (r.key === '%肺活量' && r.status === 'low') thoughts.push({ key: '%肺活量', text: '%肺活量が一般的な目安（80%）を下回っているため、拡張しにくい（拘束性の）換気パターンの可能性が考えられるが、診断は医師の判断です。', needs: '1.呼吸' });
      });
      // v.79 lab-reading rules (context links; change and context over a single value; the facility's own reference range comes first)
      {
        const lastOf = k => { const a = byKey[k]; return a && a[a.length - 1]; };
        const drugsOn = typeof findDrugsInText === 'function' && findDrugsInText(allText).length > 0;
        const kidney = ['BUN', 'Cre', 'Cr', 'eGFR'].map(lastOf).filter(Boolean);
        if (kidney.some(l => l.status === 'high' || (l.key === 'eGFR' && l.status === 'low')) && drugsOn) thoughts.push({ key: '腎機能と薬剤', text: '腎機能の指標が基準を外れ、薬剤の記録もあるため、腎臓から排泄される薬の安全性（量・間隔）を医師・薬剤師に確認する材料になります。基準範囲外は疾患の確定ではなく、変化量・前回値・症状と合わせて見ます。', needs: '9.安全' });
        const glu = lastOf('血糖');
        if (glu && glu.status !== 'normal' && /インスリン|糖尿病|血糖降下|SU薬|ステロイド/.test(allText)) thoughts.push({ key: '血糖と治療', text: '血糖が基準を外れ、糖尿病・インスリンなどの記載があります。食事摂取量・投与時刻・低血糖症状と合わせ、前回値からの変化で見ます。', needs: '2.飲食' });
        const hb = lastOf('Hb');
        const hbCtx = hb && (hb.status === 'low' || hb.sexLow) ? Array.from(new Set(allText.match(/出血|子宮筋腫|過多月経|がん|癌|ドレーン/g) || [])) : []; // only terms documented in this record
        if (hbCtx.length) thoughts.push({ key: 'Hbと背景', text: 'Hbが低く、' + hbCtx.join('・') + 'の記載があります。出血量・めまい・息切れと合わせ、変化量（前回値との差）で見ます。', needs: '9.安全' });
        const liver = ['AST', 'ALT', 'ALP', 'γGTP', 'T-Bil'].map(lastOf).filter(Boolean);
        if (liver.some(l => l.status === 'high') && /膵頭部|肝転移|胆管|胆道|黄疸/.test(allText)) thoughts.push({ key: '肝胆道系と背景', text: '肝胆道系の値が高く、膵頭部・肝転移・黄疸などの記載があります。黄疸・掻痒・尿便の色・発熱と合わせて見ます（胆道感染の可能性は医師が判断します）。', needs: '3.排泄' });
      }
      if (resp.some(r => r.status === 'normal') && !resp.some(r => r.status === 'low')) thoughts.push({ key: '呼吸機能', text: '呼吸機能検査の結果は、一般的な目安では保たれていると考えられる（実施時期は記録の記載で確認する）。', needs: '1.呼吸' });

      const vitalLines = [];
      vitals.forEach(v => {
        const bpm = v.key === '血圧' ? String(v.value).match(/^(\d+)\/(\d+)$/) : null, bpc = bpm ? bpOfficeClass(+bpm[1], +bpm[2]) : null;
        vitalLines.push(`${v.key}：${v.raw || v.value}${v.unit}${v.phase ? `（${v.phase}）` : ''}　判定：${bpc && bpc.rank >= 2 && v.status === 'normal' ? `診察室血圧の分類では${bpc.name}（高血圧治療ガイドライン2019）。一般的な目安の範囲内` : LAB_STATUS_LABEL[v.status]}（一般的な目安 ${v.ref}）${v.roomAir ? '　（室内気の値）' : ''}${v.oxygen ? '　※酸素投与下の値のため、室内気の状態とは評価できません' : ''}${bpc && bpc.rank >= 2 ? '\n　注：術後の痛み・体位・測定条件で変わるため、1回の値で高血圧とは判断せず、経過で見ます。' : ''}`);
      });
      const hasAny = labs.length || broken.length || resp.length || vitals.length;
      if (!hasAny) return { has: false, text: '', html: '', labs, broken, resp, vitals, checks: [] };

      const checks = [];
      labs.forEach(l => { if (!l.source) checks.push('原文が残っていません'); if (l.quality !== 'valid' && l.status !== 'review') checks.push(`${l.key}：要確認の値に判定が付いています`); if (l.prediction && l.prediction.value != null && !['medium', 'high', 'unknown'].includes(l.prediction.confidence)) checks.push(`${l.key}：確度が低い予想に値が付いています`); });
      broken.forEach(b => { if (labs.some(l => l.source === b.source)) checks.push('読めない文字列が検査値になっています'); });
      let out = '【検査データ臨床評価・アセスメントノート】\n（記録に基づく評価：記録と、登録された基準との比較です。「事実」と「考察・予測」を分けています。予想は原文の値を書き換えるものではありません）\n';
      if (facts.length) out += `\n■ 検査値（事実：原文・基準との比較）\n${facts.join('\n')}\n`;
      if (respLines.length) out += `\n■ 呼吸機能（事実）\n${respLines.join('\n')}\n`;
      if (vitalLines.length) out += `\n■ バイタルサイン（事実：検査値と同じ表で確認。基準は一般的な目安）\n${vitalLines.join('\n')}\n`;
      if (thoughts.length) out += `\n■ 考察・予測（根拠のある所見だけ。事実ではなく、看護師の推論です）\n${thoughts.map(x => `・${x.text}${x.needs ? `（関連しうる基本的欲求：${x.needs}）` : ''}`).join('\n')}\n`;
      else out += '\n■ 考察・予測\n・基準を外れた値や、大きな変化の記録が無いため、現時点で追加の考察はありません。\n';
      if (reviews.length) out += `\n■ 原本の確認が必要な値\n・${Array.from(new Set(reviews)).join('、')}（原文をそのまま残しています。確認できるまで、判定や分類には使わないでください）\n`;
      const html = escapeHtml(out).replace(/\n/g, '<br>');
      return { has: true, text: out, html, labs, broken, resp, vitals, thoughts, checks };
    }

    function labAssessmentHtmlFor(cp, opts) {
      if (cp.labEvaluationResult) return cp.labEvaluationResult;
      try {
        const built = buildLabAssessment(cp).html || '';
        return built && !(opts && opts.forPrint) ? renderCompareValuesHtml(cp.items, { open: true, sourceText: cp.sourceText || '', title: '検査値・バイタルの比較（基準を外れた値に色、前→最新の変化）' }) + built : built;
      } catch (e) { console.warn('Lab assessment failed:', e); return ''; }
    }
    function labAssessmentTextFor(cp) {
      try { return buildLabAssessment(cp).text || ''; } catch (e) { return ''; }
    }

    window.refreshLabAssessmentPanel = function() {
      const panel = document.getElementById('lab-evaluation-panel');
      if (!panel || !DOM.labEvalContent) return;
      const cp = getCurrentPatient();
      if (cp.labEvaluationResult) return;
      const html = labAssessmentHtmlFor(cp);
      if (DOM.labEvalContent.innerHTML !== html) DOM.labEvalContent.innerHTML = html;
      const hide = !html;
      if (panel.classList.contains('hidden') !== hide) panel.classList.toggle('hidden', hide);
    };
