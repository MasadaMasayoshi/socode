// Local missing-information checks, care plans and implementation/evaluation records.
// Current problems require current source evidence; pre-admission data or plan prose alone is insufficient.
// Evidence IDs require unique same-patient matches; snapshots detect changed/deleted/excluded cards.
// Patient-scoped field/structural histories protect later dependent edits and confirmed targets.

    (window.APP_FILE_VERSIONS = window.APP_FILE_VERSIONS || {})['12'] = 'v.333'; // Version stamp (scripts/stamp-version.js)

    function formatCardTimestamp(value) {
      const d = value instanceof Date ? value : new Date(value);
      if (Number.isNaN(d.getTime())) return '日時不明';
      const pad = n => String(n).padStart(2, '0');
      return `${d.getMonth() + 1}月${d.getDate()}日 ${d.getHours()}:${pad(d.getMinutes())}`;
    }

    function toLocalInputValue(iso) {
      const d = iso ? new Date(iso) : new Date();
      if (Number.isNaN(d.getTime())) return '';
      const pad = n => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }
    function fromLocalInputValue(v) {
      const d = v ? new Date(v) : null;
      return d && !Number.isNaN(d.getTime()) ? d.toISOString() : new Date().toISOString();
    }
    function newRecordId(prefix) {
      return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    }

    function createOwnInfoCard(cp, { text, type, needs, col, at, fieldLabel }) {
      const ids = (needs || []).filter(n => n >= 1 && n <= 14);
      const item = {
        id: newRecordId('item'), text: cleanExtractedPhrase(text), timestamp: formatCardTimestamp(at || new Date()),
        type: type === 's' ? 's' : 'o', hendersonIds: ids,
        assessmentCols: Object.fromEntries(ids.map(h => [h, col === 'preadmission' ? 'preadmission' : 'postadmission'])),
        fieldLabel: fieldLabel || undefined, predictionSource: 'confirmed', _touchedAt: new Date().toISOString()
      };
      if (!item.fieldLabel) delete item.fieldLabel;
      cp.items.push(item);
      return item;
    }

    // ==========================================================================

    // ==========================================================================
    const MISSING_CHECK_STATUSES = [
      { key: 'unchecked', label: '未確認', icon: 'fa-circle-question' },
      { key: 'checked', label: '確認済み', icon: 'fa-circle-check' },
      { key: 'na', label: '該当なし', icon: 'fa-circle-minus' }
    ];
    function isMissingInfoCard(i) {
      return i && i.type !== 'unnecessary' && (i.hendersonIds || []).some(h => (i.assessmentCols?.[h] || 'unclassified') === 'missing');
    }
    function missingInfoItems(cp) {
      return (cp.items || []).filter(isMissingInfoCard);
    }
    function getMissingCheck(cp, itemId) {
      const c = cp && cp.missingChecks && cp.missingChecks[itemId];
      return c && typeof c === 'object' && !c.deleted ? c : null;
    }
    function missingCheckStatus(cp, itemId) {
      const c = getMissingCheck(cp, itemId);
      return c && MISSING_CHECK_STATUSES.some(s => s.key === c.status) ? c.status : 'unchecked';
    }
    function missingCheckCounts(cp) {
      const counts = { unchecked: 0, checked: 0, na: 0, total: 0 };
      missingInfoItems(cp).forEach(i => { counts[missingCheckStatus(cp, i.id)]++; counts.total++; });
      return counts;
    }

    function setMissingCheck(cp, itemId, { status, method = '', result = '', checkedAt = null, addCard = false, cardType = 'o', cardCol = 'postadmission' } = {}, now = new Date().toISOString()) {
      const item = (cp.items || []).find(i => i.id === itemId);
      if (!item) return null;
      if (!MISSING_CHECK_STATUSES.some(s => s.key === status)) status = 'unchecked';
      if (!cp.missingChecks || typeof cp.missingChecks !== 'object' || Array.isArray(cp.missingChecks)) cp.missingChecks = {};
      const prev = getMissingCheck(cp, itemId) || {};
      const check = {
        status, method: String(method || '').trim(), result: String(result || '').trim(),
        checkedAt: status === 'unchecked' ? null : (checkedAt || prev.checkedAt || now),
        resultItemId: prev.resultItemId || null, updatedAt: now
      };
      let card = null;
      if (addCard && status === 'checked' && check.result) {
        const needs = (item.hendersonIds || []).filter(h => (item.assessmentCols?.[h] || 'unclassified') === 'missing');
        const existing = check.resultItemId && cp.items.find(i => i.id === check.resultItemId && i.type !== 'unnecessary');
        const text = check.method ? `${check.result}（${check.method}）` : check.result;
        if (existing) {
          if (existing.text !== text) { logItemEdit(existing, { kind: 'text', from: existing.text, to: text }); existing.text = text; }
          existing.type = cardType === 's' ? 's' : 'o';
          existing.timestamp = formatCardTimestamp(check.checkedAt);
          touchItem(existing);
          card = existing;
        } else {
          card = createOwnInfoCard(cp, { text, type: cardType, needs: needs.length ? needs : item.hendersonIds, col: cardCol, at: check.checkedAt, fieldLabel: '確認結果' });
          check.resultItemId = card.id;
        }
      }
      cp.missingChecks[itemId] = check;
      return { check, card };
    }

    function missingCheckCardHtml(cp, item) {
      const st = missingCheckStatus(cp, item.id);
      const c = getMissingCheck(cp, item.id);
      const def = MISSING_CHECK_STATUSES.find(s => s.key === st);
      const detail = c && st !== 'unchecked'
        ? `<div class="mc-result">${c.result ? `<i class="fa-solid fa-arrow-turn-down fa-rotate-270"></i> ${escapeHtml(c.result)}` : ''}${c.method ? `<span class="mc-method">（${escapeHtml(c.method)}）</span>` : ''}${c.checkedAt ? `<span class="mc-when">${escapeHtml(formatMyDateTime(c.checkedAt))}</span>` : ''}${c.resultItemId && cp.items.some(i => i.id === c.resultItemId && i.type !== 'unnecessary') ? '<span class="mc-card-added" title="確認結果を情報カードとして追加しました"><i class="fa-solid fa-id-card"></i>カード追加済み</span>' : ''}</div>`
        : '';
      return `<button type="button" class="mc-badge mc-${st}" onclick="openMissingCheck('${safeDomId(item.id)}')" title="確認状況を記録する（未確認・確認済み・該当なし）"><i class="fa-solid ${def.icon}"></i>${def.label}</button>${detail}`;
    }

    let missingSummaryOpen = false;
    let missingSummaryFilter = 'unchecked';
    function renderMissingCheckSummary(cp) {
      const el = document.getElementById('missing-check-summary');
      if (!el) return;
      applyUntaggedReviews(cp);
      const counts = missingCheckCounts(cp);
      const utHtml = '';
      if (!counts.total && !utHtml) { el.classList.add('hidden'); el.innerHTML = ''; return; }
      el.classList.remove('hidden');
      const chip = s => `<button type="button" class="mc-filter mc-${s.key}${missingSummaryOpen && missingSummaryFilter === s.key ? ' active' : ''}" onclick="showMissingCheckList('${s.key}')"><i class="fa-solid ${s.icon}"></i>${s.label} <b>${counts[s.key]}</b></button>`;
      let list = '';
      if (missingSummaryOpen) {
        const items = missingInfoItems(cp).filter(i => missingSummaryFilter === 'all' || missingCheckStatus(cp, i.id) === missingSummaryFilter);
        list = `<ul class="mc-list">${items.map(i => {
          const needs = (i.hendersonIds || []).filter(h => (i.assessmentCols?.[h] || 'unclassified') === 'missing');
          return `<li><span class="mc-need">${escapeHtml(needs.map(h => `${h}.${hendersonNameOf(h).replace(/^\d+\.\s*/, '')}`).join('・'))}</span><span class="mc-text">${escapeHtml(i.text.replace(/^原因:\s*/, ''))}</span>${missingCheckCardHtml(cp, i)}</li>`;
        }).join('') || '<li class="my-asm-muted">当てはまる不足情報はありません。</li>'}</ul>`;
      }
      const mcHtml = !counts.total ? '' : `<div class="mc-summary-head"><span class="mc-summary-title"><i class="fa-solid fa-clipboard-question"></i> 不足情報の確認</span>
        ${MISSING_CHECK_STATUSES.map(chip).join('')}
        <button type="button" class="mc-filter${missingSummaryOpen && missingSummaryFilter === 'all' ? ' active' : ''}" onclick="showMissingCheckList('all')">すべて <b>${counts.total}</b></button>
        ${missingSummaryOpen ? '<button type="button" class="my-asm-link" onclick="showMissingCheckList(null)">一覧を閉じる</button>' : ''}</div>${list}`;
      el.innerHTML = mcHtml + utHtml;
    }
    window.showMissingCheckList = function(filter) {
      if (!filter || (missingSummaryOpen && missingSummaryFilter === filter)) missingSummaryOpen = false;
      else { missingSummaryOpen = true; missingSummaryFilter = filter; }
      renderMissingCheckSummary(getCurrentPatient());
    };

    let missingCheckEditing = null;
    window.openMissingCheck = function(itemId) {
      const cp = getCurrentPatient();
      const item = cp.items.find(i => i.id === itemId);
      if (!item) return;
      missingCheckEditing = itemId;
      const c = getMissingCheck(cp, itemId) || {};
      document.getElementById('missing-check-target').textContent = item.text.replace(/^原因:\s*/, '');
      setMissingCheckStatusUI(missingCheckStatus(cp, itemId) === 'unchecked' ? 'checked' : missingCheckStatus(cp, itemId));
      document.getElementById('missing-check-at').value = toLocalInputValue(c.checkedAt);
      document.getElementById('missing-check-method').value = c.method || '';
      document.getElementById('missing-check-result').value = c.result || '';
      const hasCard = c.resultItemId && cp.items.some(i => i.id === c.resultItemId && i.type !== 'unnecessary');
      document.getElementById('missing-check-add-card').checked = hasCard || !c.status;
      document.getElementById('missing-check-add-card-label').textContent = hasCard ? '追加した情報カードも書き換える' : '確認結果を情報カードとして追加する';
      const resultCard = hasCard ? cp.items.find(i => i.id === c.resultItemId) : null;
      document.getElementById('missing-check-card-type').value = resultCard ? resultCard.type : 'o';
      document.getElementById('modal-missing-check').classList.remove('hidden');
      setTimeout(() => document.getElementById('missing-check-result').focus(), 30);
    };
    function setMissingCheckStatusUI(status) {
      document.querySelectorAll('#missing-check-status [data-status]').forEach(b => b.classList.toggle('active', b.dataset.status === status));
      document.getElementById('missing-check-status').dataset.value = status;
      document.getElementById('missing-check-fields').classList.toggle('hidden', status === 'unchecked');
      document.getElementById('missing-check-card-row').classList.toggle('hidden', status !== 'checked');
    }
    window.setMissingCheckStatusUI = setMissingCheckStatusUI;
    window.closeMissingCheck = function() {
      missingCheckEditing = null;
      document.getElementById('modal-missing-check').classList.add('hidden');
    };
    window.saveMissingCheckUI = function() {
      if (!missingCheckEditing) return;
      const cp = getCurrentPatient();
      const status = document.getElementById('missing-check-status').dataset.value || 'unchecked';
      const result = document.getElementById('missing-check-result').value;
      if (status === 'checked' && !result.trim()) return showToast('「確認結果」を書いてください', 'warn');
      const r = setMissingCheck(cp, missingCheckEditing, {
        status, result,
        method: document.getElementById('missing-check-method').value,
        checkedAt: fromLocalInputValue(document.getElementById('missing-check-at').value),
        addCard: document.getElementById('missing-check-add-card').checked,
        cardType: document.getElementById('missing-check-card-type').value,
        cardCol: 'postadmission'
      });
      closeMissingCheck();
      saveDataAndSync();
      if (r && r.card) showToast('確認結果を記録し、情報カードとして追加しました（入院後の欄）', 'success');
      else showToast(`「${MISSING_CHECK_STATUSES.find(s => s.key === status).label}」にしました`, 'success');
    };

    // ==========================================================================

    // ------------------------------------------------------------------------

    // ==========================================================================
    const UNTAGGED_KINDS = {
      none: 'タグ不要', source: '原本確認', classify: '分類要確認', insufficient: '情報不足', unset: 'タグ未設定'
    };
    const UNTAGGED_DECISIONS = [
      { key: 'accept', label: '理由を了承' }, { key: 'assign', label: 'タグを付ける' },
      { key: 'none', label: 'タグ不要にする' }, { key: 'source', label: '原本確認を依頼' }
    ];
    const UNTAGGED_ADMIN_RE = /社会保険|国民健康保険|健康保険|後期高齢者医療|保険証|介護保険証|医療費|限度額|生活保護|入院形態|診察券|保証人|住所|電話番号|郵便番号|保険[:：]/;
    const UNTAGGED_ADMIN_STRONG_RE = /社会保険|国民健康保険|健康保険|保険証|診察券/;
    const UNTAGGED_PATHOLOGY_RE = /Stage\s*[0-4IV]|ステージ|病期|TNM|[pc][TN][0-4x]|病理|組織型|分化度|腺癌|扁平上皮癌|腫瘍マーカー/i;
    const UNTAGGED_NOINFO_RE = /不明|未記載|記載なし|未確認|聴取できず|情報なし/;
    function untaggedTextKey(text) {
      const s = String(text || '').normalize('NFKC').replace(/\s+/g, '');
      let h = 5381;
      for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
      return 'u' + (h >>> 0).toString(36) + s.length;
    }
    function untaggedOcrSuspect(text) {
      const t = String(text || '').normalize('NFKC');
      if (typeof isLabTextUnreliable === 'function' && isLabTextUnreliable(t)) return { level: '高', why: '検査値の項目名・数値・単位が崩れている可能性があります' };
      if (typeof analyzeLabCard === 'function') {
        let r = null; try { r = analyzeLabCard(t, null); } catch (e) { r = null; }
        if (r && r.kind === 'lab' && r.quality !== 'valid') return { level: '高', why: '検査値の桁・単位が通常の範囲と合わず、原本の確認が必要な値です', lab: true };
      }
      const hasParticle = /[のをはがにでともへや]|あり|なし|ない|する|した|いる|です|ます|。/.test(t);
      if (t.length <= 25 && /[A-Za-z]{1,4}[ァ-ヶー]{2,}/.test(t) && !hasParticle) return { level: '中', why: '英字とカタカナが不自然に連なり、文として読み取れません' };
      if (t.length < 12 && !/[A-Za-z0-9ぁ-んァ-ヶ一-龥]/.test(t.replace(/[:：].*$/, ''))) return { level: '中', why: '文字が短く、意味を読み取れません' };
      return null;
    }
    function untaggedSegmentTags(text) {
      const segs = String(text || '').split(/[。\n；;]+/).map(s => s.trim()).filter(s => s.length >= 4);
      if (segs.length < 2 || typeof detectMultipleHendersonTags !== 'function') return [];
      return segs.map(s => ({ text: s, tagIds: Array.from(detectMultipleHendersonTags(s)) })).filter(p => p.tagIds.length);
    }

    function untaggedContextEffects(cp, item) {
      const items = (cp && cp.items) || [];
      const idx = items.indexOf(item) >= 0 ? items.indexOf(item) : items.findIndex(i => item.id && i.id === item.id);
      if (idx < 0) return [];
      const near = items.filter((i, k) => k !== idx && !i.deleted && i.type !== 'unnecessary' && item.timestamp && item.timestamp !== '日時不明' && i.timestamp === item.timestamp && Math.abs(k - idx) <= 2);
      const found = painContextTagEvidence(items, item);
      PAIN_EFFECT_RULES.filter(rule => !found.some(e => e.id === rule.id)).forEach(rule => {
        let evidence = '';
        near.some(i => painContextClauses(i.text).some(text => {
          if (!rule.re.test(text)) return false;
          const linked = i.sceneId && i.sceneId === item.sceneId;
          const explicitPain = PAIN_TEXT_REGEX.test(text) && !/疼痛増強(?:なし|見られず)|痛みなし|疼痛なし/.test(text);
          const movement = rule.id === 4 && PAIN_SCORE_REGEX.test(item.text) && POSTURE_ACTIVITY_REGEX.test(text);
          if (!linked && !explicitPain && !movement) return false;
          evidence = text;
          return true;
        }));
        if (evidence) found.push({ id: rule.id, label: rule.label, evidence: evidence.slice(0, 40) });
      });
      return found;
    }

    function inferUntaggedReason(item, cp) {
      const text = String((item && item.text) || '');
      const out = { text, kind: 'unset', kindLabel: UNTAGGED_KINDS.unset, reason: '理由を特定できないため確認が必要', confidence: '低', candidates: [], parts: [], checks: ['この情報がどの基本的欲求の根拠になるか、原文と前後の記録から確認してください'] };
      const set = (kind, reason, confidence, candidates, checks) => Object.assign(out, { kind, kindLabel: UNTAGGED_KINDS[kind], reason, confidence, candidates: candidates || [], checks: checks || [] });
      const log = (item && item.editLog) || [];
      const removed = log.filter(e => e.kind === 'tagRemove').map(e => e.hendersonId || e.hId).filter(Boolean);
      const ocr = untaggedOcrSuspect(text);
      if (ocr) {
        return set('source', `${ocr.why}。意味を推測して分類すると誤るため、原文のまま残しています。`, ocr.level, [], ['原本（元の記録）で文字・数値・単位を確認してください', '確認できるまで、臨床的な根拠として使わないでください']);
      }
      if (/^[A-ZＡ-Ｚ]\s*氏[、・,\s]+\d{1,3}\s*歳[、・,\s]+(?:男性|女性)[。.]?$/.test(text.trim())) {
        return set('none', '氏名・年齢・性別の患者基本情報です。この情報だけで特定の基本的欲求や未充足を決めません。', '高', [], ['基本情報として保持し、年齢・性別の意味を実際の生活・症状と合わせて評価してください']);
      }
      if (/^(?:【血液型】|血液型[:：]\s*)[ABOＡＢＯ型\sRhRH+\-()（）陰陽性]+$/.test(text.trim())) {
        return set('none', '血液型は医学情報として保持します。血液型単独では呼吸・飲食・安全の欲求や患者の理解を判断できないため、タグは付けません。', '高', [], ['輸血の実施・反応などが記録された場合は、その別の所見を根拠に分類してください']);
      }
      if (item?.type === 'unnecessary') {
        return set('none', item.ruleDecision?.reason || item.ruleCorrectionReason || '資料の表題・見出し・教材の管理情報として患者所見から除外されています。過去の処理理由は、保存された履歴がなければ理由未記録です。', '高', [], ['現在の除外基準と、過去の処理主体・理由を区別して確認してください']);
      }
      if (FAMILY_HISTORY_DISEASE_CONTEXT_REGEX.test(text)) {
        const context = cp?.sourceText ? classifyTextByRules(cp.sourceText) : cp?.items || [];
        const evidence = familyScreeningEvidence(context, item);
        if (evidence.length) return set('classify', `家族のがんの記録と、同じ時期の本人の検診利用行動「${evidence[0].evidence}」が対応しています。健康管理行動の背景として14.学びへ関連付けます。`, '高', [14], ['家族の疾患を本人の疾患に置き換えず、検診を受けた行動と理解度の判定を分けてください']);
        return set('none', '家族の病歴として保持します。家族のがんや死亡だけでは、本人の疾患・悲嘆・学習行動は判断できません。', '高', [], ['本人の検診利用行動や気持ちが記録されている場合に、その明示された内容と関連付けてください']);
      }
      if (item?.brokenSource) return set('none', '原文が壊れている可能性があります（語や文の途中から始まる／終わる行）。観察所見としては扱わず、復元候補は修正依頼に出ます。原文で確認してください。', '高', [], ['原文の元の文を確認し、全文の行があれば断片は重複として扱ってください']);
      if (isSourceStructureText(text) || isTestExplanationMemo(text.trim())) {
        if (isGenericOtherPatientStatement(String(text).normalize('NFKC'))) return set('none', '一般的な説明で、患者個別の所見ではありません。説明の内容は資料として保持します。', '高', [], ['この患者に当てはまる記録か、原文の前後で確認してください']);
        return set('none', '資料の見出し・表構造・説明メモで、患者の観察所見ではありません。日時や項目の文脈は保持します。', '高', [], ['患者所見と分け、配下の数値・観察結果を除外しないでください']);
      }
      if (item?.fieldLabel === 'アレルギー' && /^(?:ない|なし)[。.]?$/.test(text.trim())) {
        return set('classify', 'アレルギー欄の陰性所見です。本文の短い語だけでなく項目名を合わせて9.環境に分類します。', '高', [9], ['原文のアレルギー欄と照合し、別の「症状がない」を出典にしないでください']);
      }
      if (/^着があり剥離/.test(text.trim()) || /の着があり剥離/.test(text)) {
        const known = text.match(GALLBLADDER_OPERATIVE_FINDING_REGEX)?.[0];
        return set('source', known ? `一部に文字欠落の可能性がありますが、「${known}」は読み取れます。この消化器の治療記録には2.食事を付け、欠落部分の意味は保留します。` : '原文に文字が欠けた可能性のある手術記録です。前後を接続しても欠けた文字は確定できません。', '高', known ? [2] : [], ['読める所見と確認待ちの部分を区別し、欠けた文字を推測で補わないでください']);
      }
      if (/胆嚢結石/.test(text) && /症状がない|無症状/.test(text)) {
        return set('none', '無症状の既往歴です。医学情報として保持し、後日の胆嚢摘出の記録と照合します。この記載だけで飲食・排泄の障害は判断しません。', '高', [], ['症状・摂取・排泄への影響が別に記録されていれば、時期を分けて評価してください']);
      }
      if (/精密検査/.test(text) && /がん|癌/.test(text) && /入院/.test(text) && !GASTRIC_FINDING_REGEX.test(text)) {
        return set('none', '検査で判明した診断と入院目的です。医学情報として保持し、胃カメラ・予定手術・実施手術と照合します。患者の理解を示す記録ではありません。', '高', [], ['症状や生活への影響、説明への反応は別の根拠として確認してください']);
      }
      const semanticTags = detectMultipleHendersonTags(text).filter(id => [1, 2, 9, 14].includes(id));
      if (semanticTags.length && (HEALTH_SCREEN_USE_REGEX.test(text) || CHEST_IMAGE_REGEX.test(text) || GASTRIC_FINDING_REGEX.test(text) || INFECTION_SCREEN_REGEX.test(text))) {
        return set('classify', '検診の利用行動または検査の対象・所見から、基本的欲求との関係を確認できます。陰性所見も評価の根拠として保持します。', '高', semanticTags, ['タグの付与と充足・未充足の判定を分け、所見一つで総合判定しないでください']);
      }
      const parts = untaggedSegmentTags(text);
      if (parts.length) {
        out.parts = parts;
        const ids = Array.from(new Set(parts.flatMap(p => p.tagIds)));
        return set('classify', '複数の内容が1枚に混ざっており、一部の文にはタグの候補があります。全体に付けず、内容ごとに分けて付けるのが適切です。', '中', ids, ['「分けてタグを付ける」で内容ごとに分割できます', '関係のない内容にまでタグが付かないよう、分けた後に確認してください']);
      }
      if (removed.length) {
        return set('none', `以前に利用者がタグ（${removed.map(h => hendersonNameOf(h)).join('・')}）を外した履歴があります。意図的な除外の可能性があります。`, '中', [], ['外した理由を確認し、不要ならこのまま「タグ不要」にしてください']);
      }
      if (UNTAGGED_ADMIN_RE.test(text)) {
        return set('none', '事務的・管理的な背景情報で、特定のヘンダーソンの基本的欲求との直接の関係が弱い情報です。', UNTAGGED_ADMIN_STRONG_RE.test(text) ? '高' : '中', [], ['支援体制（9.環境）に関わる内容が含まれていないか確認してください']);
      }
      if (/アレルギー/.test(text)) {
        if (ALLERGY_ABSENT_REGEX.test(text)) return set('classify', '「アレルギーなし」は分類基準で9.環境に分類します。タグが未設定なら付与漏れです。', '高', [9], ['「アレルギーなし」に9.環境が付くよう分類ルールと分類基準を揃えてください']);
        return set('none', 'アレルギーがある場合は、原因物質・症状・安全上の対応を確認し、内容に合う項目へ分類します。「アレルギーなし」は9.環境に分類します。', '中', [], ['「あり」の場合は原因物質と症状を確認し、必要な項目に別のカードで記録してください']);
      }
      if (/^(?:回診[:：]\s*)?硬膜外(?:麻酔|カテーテル)(?:の)?(?:抜去|中止|終了)[。.]?$/.test(text.trim())) {
        return set('insufficient', '硬膜外麻酔の抜去・終了という治療経過です。この記載だけでは基本的欲求への影響が判断できないため、タグを付けていません。', '高', [], ['抜去後の痛み・睡眠・動作などへの影響が記録されている場合は、その所見を根拠に分類してください']);
      }
      if (UNTAGGED_PATHOLOGY_RE.test(text)) {
        const key = value => String(value || '').normalize('NFKC').replace(/\s+/g, '');
        const comparable = value => key(value).replace(/([NPH])O(?=[NPHM、,]|Stage|$)/g, (_, prefix) => prefix + '0');
        const variants = (cp?.items || []).filter(other => other !== item && !other.deleted && other.type !== 'unnecessary' && other.timestamp === item.timestamp && UNTAGGED_PATHOLOGY_RE.test(other.text) && key(other.text) !== key(text) && comparable(other.text) === comparable(text));
        if (variants.length) return set('source', '同じ日時の病理結果に数字の0と英字のOが異なる表記があります。どちらが正しいかこの資料だけでは確定できないため、両方を残して原本確認待ちにします。', '高', [], ['原本でN・P・Hに続く文字を確認してください。自動置換や同一記録としての統合はしないでください']);
        return set('none', '疾患の分類・病理所見で、患者の学び（理解・学習）の根拠ではありません。「説明すると今後必要になる」だけでは14.学びにしません。臨床背景として残します。', '中', [], ['患者の病状理解や説明への反応が書かれていれば、それを別のカードにして14.学びの根拠にしてください']);
      }
      if (typeof OUTSIDE_14_NEEDS_REGEX !== 'undefined' && OUTSIDE_14_NEEDS_REGEX.test(text)) {
        return set('none', '生殖・月経など、14項目に直接の項目が無い基本情報です。', '中', [], ['必要なら学習データ管理の「追加キーワード」でどの項目に入れるか決めてください']);
      }
      if (typeof PAIN_TEXT_REGEX !== 'undefined' && PAIN_TEXT_REGEX.test(text)) {
        const eff = cp ? untaggedContextEffects(cp, item) : [];
        if (eff.length) {
          out.fromContext = true;
          return set('classify', `痛みの記載そのものには影響先が書かれていません。前後の記録の${eff.map(e => `「${e.evidence}」→${e.label}（${e.id}）`).join('、')}が候補ですが、痛みとの関係を確認する必要があります。`, '中', eff.map(e => e.id), ['前後の記録を読み、痛みが本当にその項目に影響しているか確認してから付けてください']);
        }
        return set('insufficient', '痛み・鎮痛薬の記載で、何に影響しているか（睡眠・動作・食事・排泄など）が書かれていないため、基準（痛みは影響している項目へ）に従い、どの項目にも付けていません。9.環境にも付けません。', '高', [], ['痛みで眠れない→5、動くと痛い→4、食事・排泄・清潔への影響→2・3・8のように、影響を確認して別のカードに記録するか、「タグを付ける」で項目を選んでください']);
      }
      if (UNTAGGED_NOINFO_RE.test(text)) {
        return set('insufficient', '「不明」「未記載」など、情報そのものが得られていない記載です。', '中', [], ['本人・家族・カルテで聴取し、得られたら情報カードとして追加してください']);
      }
      // 一般則: どのルールにも当たらないカードでも、ヘンダーソンとの間接的な関連・保持先を示す（無理に欲求へ入れず、未設定のまま放置もしない）。
      if (typeof hendersonAssociations === 'function' && !out.parts.length) {
        const assoc = hendersonAssociations(text) || [];
        const dest = typeof proposeCardDestination === 'function' ? proposeCardDestination(text) : null;
        if (assoc.length) return set('classify', `直接の根拠はありませんが、${assoc.map(a => `${hendersonNameOf(a.need)}（${a.reason}）`).join('、')}を見る手がかりです。タグは付けず、間接の関連として保持${dest ? `（保持先：${dest.label}）` : ''}。`, '中', assoc.map(a => a.need), ['直接の所見が同じ場面にあれば、その所見に欲求を付ける']);
        if (dest) return set('none', `${dest.label}：${dest.to}`, '中', [], ['保持先が適切か確認し、必要なら分類基準に追加']);
      }
      return out;
    }
    function untaggedReviewOf(cp, item) {
      const m = cp && cp.untaggedReviews;
      const r = m && item ? m[untaggedTextKey(item.text)] : null;
      return r && typeof r === 'object' && !r.deleted ? r : null;
    }

    function applyUntaggedReviews(cp) {
      if (!cp || !cp.untaggedReviews) return;
      (cp.items || []).forEach(i => {
        const r = untaggedReviewOf(cp, i);
        if (r && r.decision === 'none' && !(i.hendersonIds || []).length) { if (!i.tagNotNeeded) i.tagNotNeeded = true; }
        else if (i.tagNotNeeded && !r) i.tagNotNeeded = false;
      });
    }

    function untaggedReviewItems(cp) {
      return (cp.items || []).filter(i => i.type !== 'unnecessary' && !(i.hendersonIds || []).length && !(typeof isBasicInfoItem === 'function' && isBasicInfoItem(i)));
    }
    function untaggedReviewCounts(cp) {
      const c = { open: 0, done: 0, total: 0 };
      untaggedReviewItems(cp).forEach(i => { c.total++; if (untaggedReviewOf(cp, i)) c.done++; else c.open++; });
      return c;
    }
    function setUntaggedReview(cp, itemId, { decision, tagIds = [], note = '' } = {}, now = new Date().toISOString()) {
      const item = (cp.items || []).find(i => i.id === itemId);
      if (!item || !UNTAGGED_DECISIONS.some(d => d.key === decision)) return null;
      if (!cp.untaggedReviews || typeof cp.untaggedReviews !== 'object' || Array.isArray(cp.untaggedReviews)) cp.untaggedReviews = {};
      const inf = inferUntaggedReason(item, cp);
      const ids = Array.from(new Set((tagIds || []).map(Number).filter(n => n >= 1 && n <= 14)));
      cp.untaggedReviews[untaggedTextKey(item.text)] = { decision, tagIds: decision === 'assign' ? ids : [], kind: decision === 'none' ? 'none' : (decision === 'source' ? 'source' : inf.kind), note: String(note || '').trim(), text: item.text.slice(0, 200), updatedAt: now };
      if (decision === 'assign') {
        ids.forEach(h => {
          if (!(item.hendersonIds || (item.hendersonIds = [])).includes(h)) {
            item.hendersonIds.push(h); (item.assessmentCols = item.assessmentCols || {})[h] = 'unclassified';
            logItemEdit(item, { kind: 'tagAdd', hId: h });
          }
        });
        item.patientBackground = null; item.predictionSource = 'confirmed'; item.tagNotNeeded = false;
        touchItem(item);
      } else {
        item.tagNotNeeded = decision === 'none';
        touchItem(item);
      }
      return cp.untaggedReviews[untaggedTextKey(item.text)];
    }
    function untaggedSectionHtml(cp) {
      if (!reviewRequestTargets(cp).length) return '';
      return `<div class="flex justify-end"><button type="button" class="btn btn-outline text-[11px]" onclick="exportReviewRequestText()" title="編集したカードとタグ未設定のカードを、分類基準の修正指示つきで書き出します"><i class="fa-solid fa-file-export"></i> 修正依頼を書き出す</button></div>`;
    }

    // ==========================================================================

    //    order, createdAt, updatedAt, records:[{ id, at, doneItems, doneText, response, responseCardId,

    // ==========================================================================
    const CARE_PLAN_SECTIONS = [
      { key: 'op', label: 'OP（観察計画）', short: 'OP', placeholder: '1行に1つずつ書きます\n例：疼痛の部位・程度（NRS）・出現する場面' },
      { key: 'tp', label: 'TP（援助計画）', short: 'TP', placeholder: '1行に1つずつ書きます\n例：リハビリの30分前に鎮痛薬を使えるよう調整する' },
      { key: 'ep', label: 'EP（教育計画）', short: 'EP', placeholder: '1行に1つずつ書きます\n例：痛みを我慢せずに伝えるよう説明する' }
    ];
    const CARE_PLAN_STATUSES = [
      { key: 'draft', label: '下書き' }, { key: 'planned', label: '計画作成済み' }, { key: 'scheduled', label: '実施予定' }, { key: 'active', label: '実施中' }, { key: 'done', label: '実施済み' }, { key: 'evaluating', label: '評価待ち' },
      { key: 'continue', label: '継続' }, { key: 'revise', label: '修正' }, { key: 'ended', label: '終了' }, { key: 'resolved', label: '解決' }, { key: 'paused', label: '中止・保留' }
    ];
    const CARE_ACHIEVEMENTS = [
      { key: 'achieved', label: '達成' }, { key: 'partial', label: '一部達成' }, { key: 'not', label: '未達成' }, { key: 'unevaluable', label: '評価不能' }, { key: '', label: '評価しない' }
    ];
    function carePlanList(cp) {
      const all = cp && cp.carePlans && typeof cp.carePlans === 'object' ? Object.values(cp.carePlans) : [];
      return all.filter(p => p && p.id && !p.deleted)
        .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0) || String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
    }
    function normalizeCarePlan(p) {
      delete p.qa; // Discard saved warnings from the removed automatic checker.
      ['problem', 'goalLong', 'goalShort'].forEach(k => { if (typeof p[k] !== 'string') p[k] = ''; });
      CARE_PLAN_SECTIONS.forEach(s => { if (!Array.isArray(p[s.key])) p[s.key] = []; });
      if (!Array.isArray(p.relatedNeeds)) p.relatedNeeds = [];
      if (!Array.isArray(p.records)) p.records = [];

      if (!Array.isArray(p.evidence)) p.evidence = [];
      if (!Array.isArray(p.reasons)) p.reasons = [];
      if (!Array.isArray(p.refs)) p.refs = [];
      if (!CARE_PLAN_STATUSES.some(s => s.key === p.status)) p.status = 'planned';
      return p;
    }
    // Text links require exact, unique matches. Native map links require explicit same-patient card IDs.
    function captureCarePlanEvidence(cp, plan) {
      const cards = (cp.items || []).filter(i => i && !i.deleted && i.type !== 'unnecessary' && !i.diseaseGeneral && !i.aiSuggested);
      const rejected = [];
      const okFor = card => !card || typeof cvEvidenceRelevant !== 'function' || plan.source === 'manual' || cvEvidenceRelevant(plan.problem, card.text);
      const ids = new Set();
      (Array.isArray(plan.evidenceIds) ? plan.evidenceIds : []).map(String).forEach(id => { const c = cards.find(x => String(x.id) === id); if (!c || okFor(c)) ids.add(id); else rejected.push({ id, text: String(c.text || '').slice(0, 60), reason: 'この看護問題を裏付ける所見ではない' }); });

      if (cp.id && plan.caseId === cp.id) {
        for (const ref of Array.isArray(plan.mapEvidenceRefs) ? plan.mapEvidenceRefs : []) {
          const refCard = ref && ref.sourceType === 'card' && ref.patientId === cp.id ? cards.find(i => String(i.id) === String(ref.sourceId)) : null;
          if (refCard) { if (okFor(refCard)) ids.add(String(refCard.id)); else rejected.push({ id: String(refCard.id), text: String(refCard.text || '').slice(0, 60), reason: 'この看護問題を裏付ける所見ではない' }); }
        }
      }
      for (const text of plan.evidence || []) {
        const matches = cards.filter(i => String(i.text || '').trim() === String(text).trim());
        if (matches.length === 1 && (typeof cvEvidenceRelevant !== 'function' || plan.source === 'manual' || cvEvidenceRelevant(plan.problem, matches[0].text))) ids.add(String(matches[0].id));
      }
      plan.evidenceIds = [...ids];
      plan.rejectedEvidence = rejected.filter((r, k, arr) => !ids.has(r.id) && arr.findIndex(x => x.id === r.id) === k);
      plan.evidenceSnapshot = cards.filter(i => ids.has(String(i.id))).map(i => ({ id: String(i.id), text: String(i.text || ''), timestamp: String(i.timestamp || ''), type: i.type, hendersonIds: [...(i.hendersonIds || [])], admissionPhase: i.admissionPhase || '', assessmentCols: { ...(i.assessmentCols || {}) } }));
    }
    function carePlanEvidenceChanges(cp, plan) {
      const cards = new Map((cp.items || []).filter(i => i && !i.deleted && i.type !== 'unnecessary' && !i.diseaseGeneral && !i.aiSuggested).map(i => [String(i.id), i]));
      return (plan.evidenceSnapshot || []).map(before => ({ before, after: cards.get(String(before.id)) || null })).filter(x => {
        if (!x.after) return true;
        const state = c => JSON.stringify([c.text, c.timestamp || '', c.type, c.hendersonIds || [], c.admissionPhase || '', c.assessmentCols || {}]);
        return state(x.before) !== state(x.after);
      });
    }
    function refreshCarePlanEvidence(cp, id, expected, now = new Date().toISOString()) {
      const plan = getCarePlan(cp, id);
      if (!plan) return false;
      const changes = carePlanEvidenceChanges(cp, plan);
      // Preview and commit must refer to the same evidence state.
      if (!changes.length || JSON.stringify(changes) !== expected || changes.some(x => !x.after)) return false;
      const evidence = (plan.evidence || []).map(line => {
        const changed = changes.find(x => String(x.before.text).trim() === String(line).trim());
        return changed ? String(changed.after.text || '') : line;
      });
      const history = [...(plan.evidenceReviewHistory || []), { at: now, before: plan.evidenceSnapshot, changes: changes.map(x => ({ id: x.before.id, before: x.before.text, after: x.after.text })) }].slice(-20);
      updateCarePlan(cp, id, { evidence, evidenceReviewHistory: history }, now);
      return true;
    }
    window.reviewCarePlanEvidenceUI = function(id) {
      const cp = getCurrentPatient(), p = getCarePlan(cp, id);
      if (!p) return;
      const changes = carePlanEvidenceChanges(cp, p);
      if (!changes.length) return showToast('根拠カードに変更はありません', 'info');
      if (changes.some(x => !x.after)) return showToast('削除・除外された根拠があります。計画に必要な根拠を見直してください', 'warn');
      const expected = JSON.stringify(changes);
      const preview = changes.map(x => `変更前：${x.before.text} [${x.before.timestamp || '日時不明'}]\n現在：${x.after.text} [${x.after.timestamp || '日時不明'}]`).join('\n\n');
      if (!confirm(preview + '\n\n計画の根拠を現在のカードに更新しますか？目標・OP・TP・EPは更新後に見直してください。')) return;
      if (getCurrentPatient() !== cp || !refreshCarePlanEvidence(cp, id, expected)) return showToast('情報が変わったため更新を中止しました。再度確認してください', 'warn');
      commitCarePlanChange(cp);
      showToast('根拠を更新しました。目標・OP・TP・EPを再確認してください', 'info');
    };
    function createCarePlan(cp, fields = {}, now = new Date().toISOString()) {
      if (!cp.carePlans || typeof cp.carePlans !== 'object' || Array.isArray(cp.carePlans)) cp.carePlans = {};
      const order = carePlanList(cp).reduce((m, p) => Math.max(m, Number(p.order) || 0), 0) + 1;
      const plan = normalizeCarePlan({ ...fields, id: newRecordId('plan'), order, createdAt: now, updatedAt: now });
      plan.patientId = cp.id; plan.sourceRev = sourceRevisionOf(cp);
      if (['rules', 'map', 'import', 'ai'].includes(plan.source)) plan.genVersion = CP_GEN_VERSION;
      captureCarePlanEvidence(cp, plan);
      cp.carePlans[plan.id] = plan;
      return plan;
    }
    function getCarePlan(cp, id) {
      const p = cp && cp.carePlans && cp.carePlans[id];
      return p && !p.deleted ? normalizeCarePlan(p) : null;
    }
    function updateCarePlan(cp, id, patch, now = new Date().toISOString()) {
      const p = getCarePlan(cp, id);
      if (!p) return null;
      Object.assign(p, patch, { updatedAt: now });
      if (Object.prototype.hasOwnProperty.call(patch, 'evidence') || Object.prototype.hasOwnProperty.call(patch, 'evidenceIds') || Object.prototype.hasOwnProperty.call(patch, 'mapEvidenceRefs')) captureCarePlanEvidence(cp, p);
      return p;
    }
    function carePlanProblemKey(problem) { return String(problem || '').replace(/\s+/g, ''); }
    function deleteCarePlan(cp, id, now = new Date().toISOString()) {
      if (!getCarePlan(cp, id)) return false;

      cp.carePlans[id] = { id, deleted: true, updatedAt: now, problemKey: carePlanProblemKey(cp.carePlans[id].problem), canonKey: cpPlanKey(cp.carePlans[id]) };
      return true;
    }
    function moveCarePlan(cp, id, dir, now = new Date().toISOString()) {
      const list = carePlanList(cp);
      const k = list.findIndex(p => p.id === id);
      const j = k + (dir === 'up' ? -1 : 1);
      if (k < 0 || j < 0 || j >= list.length) return false;
      list.forEach((p, n) => { p.order = n + 1; });
      list[k].orderLocked = true; list[j].orderLocked = true;
      [list[k].order, list[j].order] = [list[j].order, list[k].order];
      list[k].updatedAt = now; list[j].updatedAt = now;
      return true;
    }

    function carePlanLinesToList(text) {
      return String(text || '').split(/\r?\n/)
        .map(l => l.replace(/^\s*(?:[・\-‐−–—*＊●○◯◎■□◆◇▶►→]|\(?\d{1,2}[).．、]|[①-⑳]|(?:OP|TP|EP)[-‐−]?\d{1,2}[.．:：、)]?)\s*/i, '').trim())
        .filter(Boolean);
    }
    function addCareRecord(cp, planId, rec, now = new Date().toISOString()) {
      const p = getCarePlan(cp, planId);
      if (!p) return null;
      const r = { id: newRecordId('rec'), at: rec.at || now, doneItems: Array.isArray(rec.doneItems) ? rec.doneItems.slice() : [],
        doneText: String(rec.doneText || '').trim(), response: String(rec.response || '').trim(), responseCardId: rec.responseCardId || null,
        achievement: CARE_ACHIEVEMENTS.some(a => a.key === rec.achievement) ? rec.achievement : '',
        evaluation: String(rec.evaluation || '').trim(), revision: String(rec.revision || '').trim(), createdAt: now };
      p.records = [...p.records, r].sort((a, b) => String(a.at).localeCompare(String(b.at)));
      if (p.status === 'planned' || p.status === 'scheduled') p.status = 'active';
      p.updatedAt = now;
      return r;
    }
    function updateCareRecord(cp, planId, recId, patch, now = new Date().toISOString()) {
      const p = getCarePlan(cp, planId);
      const r = p && p.records.find(x => x.id === recId);
      if (!r) return null;
      Object.assign(r, patch);
      p.records.sort((a, b) => String(a.at).localeCompare(String(b.at)));
      p.updatedAt = now;
      return r;
    }
    function deleteCareRecord(cp, planId, recId, now = new Date().toISOString()) {
      const p = getCarePlan(cp, planId);
      if (!p || !p.records.some(r => r.id === recId)) return false;
      p.records = p.records.filter(r => r.id !== recId);
      p.updatedAt = now;
      return true;
    }
    function latestCareRecord(plan) {
      const recs = (plan && plan.records) || [];
      return recs.length ? recs[recs.length - 1] : null;
    }

    const CARE_SECTION_HEAD_REGEX = /^[【\[]?\s*(長期目標|短期目標|目標|期待される成果|O-?P|観察計画|T-?P|援助計画|ケア計画|E-?P|教育計画|指導計画)(?=$|[\s（(:：】\]])\s*(?:[（(][^）)]*[）)])?\s*[】\]]?\s*[:：]?\s*(.*)$/i;

    const CARE_PROBLEM_HEAD_REGEX = /^(?:\d{1,2}\s*[.．)）、]\s*)?(?:■|◆|#\s*\d+[.．:：]?)\s*(.+)$|^(?:看護問題|看護診断)\s*#?\s*\d+\s*[:：.．]\s*(.+)$/;
    function parseCarePlanText(text) {
      const plans = [];
      let cur = null, sec = null;
      const lines = String(text || '').normalize('NFKC').replace(/\*\*/g, '').replace(/〔[^〕]*〕/g, '').split(/\r?\n/);
      const keyOf = h => {
        const t = h.toUpperCase().replace(/-/g, '');
        if (t === '長期目標') return 'goalLong';
        if (t === '短期目標' || t === '目標' || t === '期待される成果') return 'goalShort';
        if (t === 'OP' || t === '観察計画') return 'op';
        if (t === 'TP' || t === '援助計画' || t === 'ケア計画') return 'tp';
        return 'ep';
      };
      const addTo = (key, v) => {
        v = v.trim();
        if (!v || !cur) return;
        if (key === 'goalLong' || key === 'goalShort') cur[key] = cur[key] ? `${cur[key]}\n${v}` : v;
        else cur[key].push(...carePlanLinesToList(v));
      };

      let inSummary = false;
      lines.forEach(raw => {
        const line = raw.trim();
        if (!line) return;
        if (/^#*\s*(?:【\s*)?(?:要点|まとめ|優先順位)(?:\s*】)?\s*$/.test(line)) { inSummary = true; cur = null; sec = null; return; }
        if (inSummary && !/^(?:\d{1,2}\s*[.．)）、]\s*)?(?:■|◆)|^(?:看護問題|看護診断)\s*#?\s*\d+\s*[:：.．]/.test(line)) return;
        inSummary = false;
        const head = line.match(CARE_PROBLEM_HEAD_REGEX);
        if (head) {
          const problem = (head[1] || head[2]).replace(/^#\s*\d+[.．:：]?\s*/, '').replace(/^(?:看護問題|看護診断)\s*\d*\s*[:：]?\s*/, '').trim();
          cur = { problem, goalLong: '', goalShort: '', op: [], tp: [], ep: [] };
          plans.push(cur);
          sec = null;
          return;
        }
        const bare = line.replace(/^[・\-‐*●○]\s*/, '');
        const m = bare.match(CARE_SECTION_HEAD_REGEX);
        if (m && cur) { sec = keyOf(m[1]); addTo(sec, m[2]); return; }
        if (cur && sec) addTo(sec, line);
      });

      plans.forEach(pl => {
        const obs = cpObservationLines(pl.tp);
        if (!obs.length) return;
        pl.tp = pl.tp.filter(l => !obs.includes(l));
        obs.forEach(l => { if (!pl.op.includes(l)) pl.op.push(l); });
      });

      const named = plans.filter(p => p.problem);
      const hasBody = p => p.goalLong || p.goalShort || p.op.length || p.tp.length || p.ep.length;
      return named.some(hasBody) ? named.filter(hasBody) : named;
    }

    function selectedDiagnosisNames(cp) {
      const cands = Array.isArray(cp.diagnosisCandidates) ? cp.diagnosisCandidates : [];
      const sel = new Set(cp.selectedDiagnosisIds || []);
      return cands.filter(c => sel.has(c.id)).map(c => String(c.name || '').trim()).filter(Boolean);
    }

    function guessPlanNeeds(plan) {
      // v.272: the needs a plan covers come from the problem and its goals first — words in an observation list (e.g. 「呼吸困難」 among the signs of a pulmonary embolism) do not make that plan cover another need.
      const head = [plan.problem, plan.goalShort, plan.goalLong].join('\n');
      try {
        const byName = Array.from(detectMultipleHendersonTags(String(plan.problem || ''))).slice(0, 4);
        if (byName.length) return byName;
        const a = Array.from(detectMultipleHendersonTags(head)).slice(0, 4);
        if (a.length) return a;
        return Array.from(detectMultipleHendersonTags([head, ...(plan.op || []), ...(plan.tp || [])].join('\n'))).slice(0, 4);
      } catch (e) { return []; }
    }

    const carePlanOpen = new Set();
    // Read-only card navigation retains the originating patient and plan.
    let carePlanEvidenceOrigin=null;
    window.clearCarePlanEvidenceNavigation=function(){
      carePlanEvidenceOrigin=null;
      const bar=document.getElementById('careplan-evidence-navigation'),label=document.getElementById('careplan-evidence-origin');
      if(bar)bar.style.display='none';if(label)label.textContent='';
    };
    function carePlanLinkedCardHtml(cp,p,itemId,recordId=null){
      if(!cp||!itemId)return '';
      const card=(cp.items||[]).find(i=>String(i.id)===String(itemId)&&!i.deleted&&i.type!=='unnecessary'&&!i.aiSuggested);
      if(!card)return `<span class="my-asm-muted">参照先のカードがありません（削除・除外・別患者の可能性）</span>`;
      return `<button type="button" class="btn btn-outline" style="white-space:normal;text-align:left;max-width:100%;overflow-wrap:anywhere" data-care-evidence-card="${escapeHtml(String(itemId))}" onclick="openCarePlanEvidenceCard(${jsArg(cp.id)},${jsArg(p.id)},${jsArg(itemId)},${recordId===null?'null':jsArg(recordId)})" title="この患者の情報カードを表示">情報カード：${escapeHtml(String(card.text||'（本文なし）'))}</button>`;
    }
    window.openCarePlanEvidenceCard=function(patientId,planId,itemId,recordId=null){
      const cp=getCurrentPatient(),p=cp&&getCarePlan(cp,planId);
      const owned=recordId===null?(p?.evidenceIds||[]).some(id=>String(id)===String(itemId)):(p?.records||[]).some(r=>String(r.id)===String(recordId)&&String(r.responseCardId)===String(itemId));
      if(String(cp?.id)!==String(patientId)||!p||p.deleted||!owned){showToast('患者または計画の参照が変わりました。現在の計画から選び直してください','warn');return false;}
      if(!jumpToBoardCard(itemId))return false;
      carePlanEvidenceOrigin={patientId:cp.id,planId:p.id};
      const bar=document.getElementById('careplan-evidence-navigation');
      if(bar)bar.style.display='block';
      const label=document.getElementById('careplan-evidence-origin');
      if(label)label.textContent='戻り先：'+String(p.problem||'（看護問題未記入）');
      return true;
    };
    window.returnToCarePlanEvidenceOrigin=function(){
      const origin=carePlanEvidenceOrigin,cp=getCurrentPatient(),p=cp&&origin&&getCarePlan(cp,origin.planId);
      window.clearCarePlanEvidenceNavigation();
      if(!origin||cp?.id!==origin.patientId||!p||p.deleted){showToast('戻り先の患者または計画が変わりました。現在の画面で選び直してください','warn');return false;}
      carePlanOpen.add(p.id);switchView('careplan',{buildPlans:false});
      const target=document.querySelector(`[data-care-plan-id="${safeDomId(p.id)}"] .cp-title`);
      if(target){target.scrollIntoView({block:'center',behavior:'smooth'});target.focus({preventScroll:true});}
      return true;
    };
    document.getElementById('careplan-evidence-return')?.addEventListener('click',window.returnToCarePlanEvidenceOrigin);
    // v.273: 自動更新の前の内容を、計画の中に残して見比べられるようにする。
    function cpRegenBackupHtml(p) {
      const list = Array.isArray(p.regenBackups) ? p.regenBackups : [];
      if (!list.length) return '';
      const b = list[list.length - 1];
      const lines = (label, a) => (a && a.length) ? `<div><b>${label}</b>${a.map(x => `<div>・${escapeHtml(x)}</div>`).join('')}</div>` : '';
      return `<details class="cp-why"><summary>更新前の内容（${escapeHtml(formatMyDateTime ? formatMyDateTime(b.at) : b.at)}に自動更新）</summary>
        <div><b>看護問題</b>　${escapeHtml(b.problem || '')}</div>
        ${b.goalLong ? `<div><b>長期目標</b>　${escapeHtml(b.goalLong)}</div>` : ''}${b.goalShort ? `<div><b>短期目標</b>　${escapeHtml(b.goalShort)}</div>` : ''}
        ${lines('OP', b.op)}${lines('TP', b.tp)}${lines('EP', b.ep)}</details>`;
    }
    function renderCarePlans() {
      const wrap = document.getElementById('careplan-list');
      if (!wrap) return;
      const cp = getCurrentPatient();
      const plans = carePlanList(cp);
      const importInfo = document.getElementById('careplan-import-info');
      if (importInfo) importInfo.textContent = '';
      if (!plans.length) {
        wrap.innerHTML = `<div class="cp-empty"><i class="fa-solid fa-notes-medical"></i><p>まだ看護計画がありません。「＋看護計画を追加」から看護問題・目標・OP・TP・EPを入力できます。</p></div>`;
        return;
      }
      const focus = captureCarePlanFocus();
      wrap.innerHTML = plans.map((p, k) => carePlanCardHtml(cp, p, k, plans.length)).join('');
      restoreCarePlanFocus(focus);
      renderCarePlanSetReview();
    }

    // One rationale row, shown directly under the plan part it explains.
    function cpWhyHtml(pair) {
      return pair && pair[1] ? `<div class="cp-why"><b class="cpd-l">根拠</b><span class="cpd-t">${escapeHtml(pair[1])}</span></div>` : '';
    }
    function carePlanBasisHtml(p, cp) {
      const pid = safeDomId(p.id);
      const parts = [];
      if (p.note) parts.push(`<p class="cp-note">${escapeHtml(p.note)}</p>`);
      if (p.evidence && p.evidence.length) parts.push(`<div class="cp-ev"><span class="my-asm-label"><i class="fa-solid fa-diagram-project"></i> 根拠データ（関連図から）</span><div class="cpr-ev">${p.evidence.map(e => `<span>${escapeHtml(e)}</span>`).join('')}</div></div>`);
      if(cp&&(p.evidenceIds||[]).length)parts.push(`<div class="cp-ev"><b>根拠の情報カードを確認</b><div style="display:flex;gap:6px;flex-wrap:wrap">${[...new Set(p.evidenceIds.map(String))].map(id=>carePlanLinkedCardHtml(cp,p,id)).join('')}</div></div>`);
      const reasons = Array.isArray(p.reasons) ? p.reasons : [];
      if (reasons.length) parts.push(`<div class="cp-reasons"><span class="my-asm-label"><i class="fa-solid fa-graduation-cap"></i> この患者に必要な理由</span><ul>${reasons.slice(-5).map(r => `<li>${r.about ? `<b>${escapeHtml(r.about)}</b>：` : ''}${escapeHtml(r.text)}</li>`).join('')}</ul><button type="button" class="my-asm-link" onclick="writeCareReasonUI('${pid}')">理由を足す</button></div>`);

      if (p.distinct) parts.push(`<p class="cp-note">${escapeHtml(p.distinct)}</p>`);
      const refs = cp ? (p.refs || []).map(r => { const id = cpResolvePlanId(cp, r.id); const q = id && getCarePlan(cp, id); const n = q ? carePlanList(cp).findIndex(x => x.id === q.id) + 1 : 0; return q ? `<li>#${n} ${escapeHtml(q.problem)}：${escapeHtml(r.why)}</li>` : ''; }).join('') : '';
      if (refs) parts.push(`<div class="cp-note"><b>関連する計画：</b><ul>${refs}</ul></div>`);
      return parts.length ? `<div class="cp-basis">${parts.join('')}</div>` : '';
    }
    function carePlanCardHtml(cp, p, k, n) {

      const pid = safeDomId(p.id);
      const open = carePlanOpen.has(p.id);
      const last = latestCareRecord(p);
      const ach = last && last.achievement ? CARE_ACHIEVEMENTS.find(a => a.key === last.achievement) : null;
      const status = CARE_PLAN_STATUSES.find(s => s.key === p.status);
      const needs = p.relatedNeeds.map(h => `<span class="cp-need" style="cursor:pointer" onclick="openFocusForNeed(${h})" title="重点アセスメントを開く">${h}.${escapeHtml(hendersonNameOf(h).replace(/^\d+\.\s*/, ''))}</span>`).join('');
      const head = `<div class="cp-head">
        <span class="cp-no">#${k + 1}</span>
        <button type="button" class="cp-title" onclick="toggleCarePlan('${pid}')" aria-expanded="${open}"><i class="fa-solid fa-chevron-${open ? 'down' : 'right'}"></i> ${escapeHtml(p.problem || '（看護問題を書いてください）')}</button>
        <span class="cp-status cp-status-${p.status}">${status.label}</span>
        ${ach ? `<span class="cp-ach cp-ach-${ach.key}" title="最新の評価（${escapeHtml(formatMyDateTime(last.at))}）">${ach.label}</span>` : ''}
        <span class="cp-meta">${needs}<span class="my-asm-muted">記録 ${p.records.length}件</span></span>
        <span class="cp-order"><button type="button" class="icon-btn" onclick="moveCarePlanUI('${pid}','up')" ${k === 0 ? 'disabled' : ''} title="優先順位を上げる"><i class="fa-solid fa-arrow-up"></i></button><button type="button" class="icon-btn" onclick="moveCarePlanUI('${pid}','down')" ${k === n - 1 ? 'disabled' : ''} title="優先順位を下げる"><i class="fa-solid fa-arrow-down"></i></button></span>
      </div>`;
      if (!open) return `<section class="cp-card" data-care-plan-id="${pid}">${head}</section>`;
      const field = (key, label, rows, placeholder) => `<label class="cp-field"><span class="my-asm-label">${label}</span><textarea class="field my-asm-text" rows="${rows}" data-cp-plan="${pid}" data-cp-field="${key}" placeholder="${escapeHtml(placeholder)}" oninput="onCarePlanInput('${pid}','${key}',this)">${escapeHtml(Array.isArray(p[key]) ? p[key].join('\n') : p[key])}</textarea></label>`;
      const needBtns = HENDERSON_NEEDS.map(nd => `<button type="button" class="cp-need-btn${p.relatedNeeds.includes(nd.id) ? ' active' : ''}" onclick="toggleCarePlanNeed('${pid}', ${nd.id})" title="${escapeHtml(nd.name)}">${nd.id}.${escapeHtml(nd.name.replace(/^\d+\.\s*/, ''))}</button>`).join('');
      const records = p.records.slice().reverse().map(r => careRecordHtml(p, r, cp)).join('');
      const design = cpDesignBy(p);
      return `<section class="cp-card open" data-care-plan-id="${pid}">${head}
        <div class="cp-body">
          <label class="cp-field"><span class="my-asm-label"><i class="fa-solid fa-triangle-exclamation"></i> 看護問題（看護診断）</span><input type="text" class="field my-asm-text" data-cp-plan="${pid}" data-cp-field="problem" value="${escapeHtml(p.problem)}" placeholder="例：術後の創部痛に関連した急性疼痛" oninput="onCarePlanInput('${pid}','problem',this)" onchange="onCarePlanProblemCommit('${pid}')"></label>
          ${cpWhyHtml(design.clarification)}
          ${carePlanBasisHtml(p, cp)}
          <div class="cp-row"><span class="my-asm-label"><i class="fa-solid fa-table-cells"></i> 関係する項目</span><div class="cp-need-btns">${needBtns}</div></div>
          <div class="cp-grid2">${field('goalLong', '<i class="fa-solid fa-flag-checkered"></i> 長期目標', 2, '例：退院までに歩行器で病棟内を自立して移動できる')}${field('goalShort', '<i class="fa-solid fa-flag"></i> 短期目標', 2, '例：次の評価日までに、痛みがNRS3以下でリハビリに参加できる')}</div>
          ${cpWhyHtml(design.indicators)}
          ${CARE_PLAN_SECTIONS.map(sec => `<div class="cp-seq">${field(sec.key, `<i class="fa-solid fa-list-ol"></i> ${sec.label}`, Math.min(24, Math.max(4, (Array.isArray(p[sec.key]) ? p[sec.key] : []).reduce((a, t) => a + Math.max(1, Math.ceil(String(t).length / 62)), 0) + 1)), sec.placeholder)}${cpWhyHtml(design[sec.key])}</div>`).join('')}
          ${design.notes.length ? `<div class="cp-why cp-why-notes">${design.notes.map(([l, t]) => `<div><b class="cpd-l">${escapeHtml(l)}</b><span class="cpd-t">${escapeHtml(t)}</span></div>`).join('')}</div>` : ''}
          ${cpRegenBackupHtml(p)}
          <div class="cp-actions">
            <label class="cp-status-select"><span class="my-asm-label">状態</span><select class="field" onchange="setCarePlanStatus('${pid}', this.value)">${CARE_PLAN_STATUSES.map(s => `<option value="${s.key}"${p.status === s.key ? ' selected' : ''}>${s.label}</option>`).join('')}</select></label>
            <button type="button" class="btn btn-outline my-asm-btn${carePlanReviewOpen.has(p.id) ? ' active' : ''}" onclick="toggleCarePlanReview('${pid}')" aria-expanded="${carePlanReviewOpen.has(p.id)}" title="目標・OP/TP/EPを7つの項目で確かめます"><i class="fa-solid fa-clipboard-list"></i> 計画をチェック</button>
            <button type="button" class="btn btn-outline my-asm-btn" onclick="regenerateCarePlanUI('${pid}')" title="目標・OP/TP/EPを、いまの看護問題に合わせて作り直します（書いた内容は置き換わります）"><i class="fa-solid fa-rotate"></i> この問題で作り直す</button>
            <button type="button" class="btn btn-primary my-asm-btn" onclick="openCareRecord('${pid}')"><i class="fa-solid fa-plus"></i> 実施・評価を記録</button>
            <button type="button" class="btn btn-outline my-asm-btn cp-delete" onclick="deleteCarePlanUI('${pid}')"><i class="fa-solid fa-trash-can"></i> この計画を消す</button>
          </div>
          ${carePlanReviewOpen.has(p.id) ? carePlanReviewHtml(cp, p) : ''}
          <div class="cp-records"><div class="my-asm-label"><i class="fa-solid fa-clipboard-check"></i> 実施・評価の記録（新しい順）</div>${records || '<p class="my-asm-muted">まだ記録がありません。「実施・評価を記録」から、実施した内容・患者の反応・目標の達成状況を残します。</p>'}</div>
        </div>
      </section>`;
    }
    function careRecordHtml(p, r, cp) {
      const pid = safeDomId(p.id);
      const ach = CARE_ACHIEVEMENTS.find(a => a.key === r.achievement);
      const row = (label, v) => v ? `<div class="cr-row"><b>${label}</b><p>${escapeHtml(v)}</p></div>` : '';
      return `<div class="cr">
        <div class="cr-head"><span class="cr-when"><i class="fa-regular fa-calendar"></i> ${escapeHtml(formatMyDateTime(r.at))}</span>${ach && ach.key ? `<span class="cp-ach cp-ach-${ach.key}">${ach.label}</span>` : ''}
          <span class="cr-tools"><button type="button" class="my-asm-link" onclick="openCareRecord('${pid}','${safeDomId(r.id)}')">編集</button><button type="button" class="my-asm-link muted" onclick="deleteCareRecordUI('${pid}','${safeDomId(r.id)}')">削除</button></span></div>
        ${r.doneItems.length ? `<div class="cr-row"><b>実施した計画</b><ul>${r.doneItems.map(d => `<li>${escapeHtml(d)}</li>`).join('')}</ul></div>` : ''}
        ${row('実施内容', r.doneText)}${row('患者の反応', r.response)}${row('評価', r.evaluation)}${row('今後の方針・計画の修正', r.revision)}
        ${r.responseCardId?`<div class="cr-row"><b>患者反応の情報カード</b>${carePlanLinkedCardHtml(cp,p,r.responseCardId,r.id)}</div>`:''}
      </div>`;
    }
    function captureCarePlanFocus() {
      const a = document.activeElement;
      if (!a || !a.dataset || !a.dataset.cpField) return null;
      return { plan: a.dataset.cpPlan, field: a.dataset.cpField, start: a.selectionStart, end: a.selectionEnd };
    }
    function restoreCarePlanFocus(f) {
      if (!f) return;
      const el = document.querySelector(`[data-cp-plan="${f.plan}"][data-cp-field="${f.field}"]`);
      if (!el) return;
      el.focus();
      try { el.setSelectionRange(f.start, f.end); } catch (e) {   }
    }
    function commitCarePlanChange(cp, rerender = true) {
      saveMyAssessmentsSoon(cp.id, 0);
      if (rerender) renderCarePlans();
    }

    // Structural operations include response cards; later edits must never be overwritten.
    const careOperationHistories = new Map();
    function careOperationSnapshot(cp) {
      return JSON.stringify({carePlans: cp.carePlans || {}, items: cp.items || [], dependencies: {myAssessments: cp.myAssessments || {}, missingChecks: cp.missingChecks || {}, relationMap: cp.relationMap || null}});
    }
    function rememberCareOperation(cp, before) {
      const after = careOperationSnapshot(cp);
      if (before === after) return;
      const history = careOperationHistories.get(cp.id) || {undo: [], redo: []};
      history.undo.push({before, after});
      if (history.undo.length > 40) history.undo.shift();
      history.redo = [];
      careOperationHistories.set(cp.id, history);
    }
    function careOperationStillCurrent(cp, snapshot) {
      if (getCurrentPatient()?.id === cp.id && careOperationSnapshot(cp) === snapshot) return true;
      showToast('確認中に患者・計画・根拠が更新されました。変更を適用せず現在の内容を保持しました', 'warn');
      return false;
    }
    window.undoCareOperation = function(redo = false) {
      const cp = getCurrentPatient();
      const history = careOperationHistories.get(cp.id);
      const from = history && (redo ? history.redo : history.undo);
      const entry = from && from[from.length - 1];
      if (!entry) { showToast('戻せる計画・記録の操作はありません', 'info'); return false; }
      if (careOperationSnapshot(cp) !== (redo ? entry.before : entry.after)) {
        showToast('計画やカードに後続の変更があります。現在の内容を保護するため変更しません', 'warn');
        return false;
      }
      const restored = JSON.parse(redo ? entry.after : entry.before);
      cp.carePlans = restored.carePlans;
      cp.items = restored.items;
      from.pop();
      (redo ? history.undo : history.redo).push(entry);
      saveDataAndSync();
      renderCarePlans();
      showToast(redo ? '計画・記録の操作をやり直しました' : '計画・記録の操作を元に戻しました', 'info');
      return true;
    };

    const carePlanFieldHistories = new Map();
    const carePlanUndoFields = new Set(['problem','goalShort','goalLong','op','tp','ep','status','relatedNeeds','reason']);
    const cpHistoryClone = value => value === undefined ? undefined : JSON.parse(JSON.stringify(value));
    function carePlanFieldHistory(cp) {
      if (!carePlanFieldHistories.has(cp.id)) carePlanFieldHistories.set(cp.id,{undo:[],redo:[]});
      return carePlanFieldHistories.get(cp.id);
    }
    function rememberCarePlanField(cp,id,key,before,after) {
      if (!carePlanUndoFields.has(key) || JSON.stringify(before)===JSON.stringify(after)) return;
      const history=carePlanFieldHistory(cp), last=history.undo[history.undo.length-1], now=Date.now();
      if (last && last.id===id && last.key===key && now-last.at<750 && JSON.stringify(last.after)===JSON.stringify(before)) {
        last.after=cpHistoryClone(after); last.at=now;
      } else history.undo.push({id,key,before:cpHistoryClone(before),after:cpHistoryClone(after),at:now});
      if(history.undo.length>40) history.undo.shift();
      history.redo=[];
    }
    window.undoCarePlanField = function(redo=false) {
      const cp=getCurrentPatient(), history=carePlanFieldHistory(cp), from=redo?history.redo:history.undo, to=redo?history.undo:history.redo;
      const entry=from[from.length-1];
      if(!entry){showToast('戻せる看護計画の編集はありません','info');return false;}
      const plan=getCarePlan(cp,entry.id), expected=redo?entry.before:entry.after;
      if(!plan || JSON.stringify(plan[entry.key])!==JSON.stringify(expected)) {
        showToast('計画が削除・更新されています。現在の内容を保護するため変更しません','warn');return false;
      }
      updateCarePlan(cp,entry.id,{[entry.key]:cpHistoryClone(redo?entry.after:entry.before),userEdited:true});
      from.pop();to.push(entry);if(to.length>40)to.shift();
      commitCarePlanChange(cp);
      showToast(redo?'看護計画の編集をやり直しました':'看護計画の編集を元に戻しました','info');return true;
    };
    window.toggleCarePlan = function(id) {
      if (carePlanOpen.has(id)) carePlanOpen.delete(id); else carePlanOpen.add(id);
      renderCarePlans();
    };
    window.onCarePlanInput = function(id, key, el) {
      const cp = getCurrentPatient();
      const p = getCarePlan(cp, id);
      if (!p) return;
      const before = cpHistoryClone(p[key]);
      p[key] = CARE_PLAN_SECTIONS.some(s => s.key === key) ? carePlanLinesToList(el.value) : el.value;
      rememberCarePlanField(cp,id,key,before,p[key]);
      if (key !== 'problem') p.userEdited = true; else p.problemUserSet = true;

      p.updatedAt = new Date().toISOString();
      saveMyAssessmentsSoon(cp.id);
      if (key === 'problem') {
        const t = document.querySelector(`.cp-card [onclick="toggleCarePlan('${id}')"]`);
        if (t) t.innerHTML = `<i class="fa-solid fa-chevron-down"></i> ${escapeHtml(el.value || '（看護問題を書いてください）')}`;
      }
    };

    window.onCarePlanProblemCommit = function(id) {
      const cp = getCurrentPatient();
      const operationBefore = careOperationSnapshot(cp);
      const p = getCarePlan(cp, id);
      if (!p) return;
      if (!p.userEdited) { applyCarePlanValidation(cp, p); if (!p.goalShort && !p.op.length || cpPlanIncoherent(p) || p.genKey !== cpPlanKey(p)) regenerateCarePlanSections(cp, p); }
      refineCarePlans(cp);
      rememberCareOperation(cp, operationBefore);
      commitCarePlanChange(cp, true);
      if (p.userEdited) showToast('看護問題が変わりました。目標・OP/TP/EPが古い問題のままになっていないか確認し、必要なら「この問題で作り直す」を押してください', 'info', 7000);
    };
    window.regenerateCarePlanUI = function(id) {
      const cp = getCurrentPatient();
      const operationBefore = careOperationSnapshot(cp);
      const p = getCarePlan(cp, id);
      if (!p) return;
      regenerateCarePlanSections(cp, p);
      refineCarePlans(cp);
      rememberCareOperation(cp, operationBefore);
      commitCarePlanChange(cp, true);
      showToast('この看護問題に合わせて、目標・OP/TP/EPを作り直しました', 'success');
    };
    window.toggleCarePlanNeed = function(id, needId) {
      const cp = getCurrentPatient();
      const p = getCarePlan(cp, id);
      if (!p) return;
      const needs = p.relatedNeeds.includes(needId) ? p.relatedNeeds.filter(h => h !== needId) : [...p.relatedNeeds, needId].sort((a, b) => a - b);
      rememberCarePlanField(cp,id,'relatedNeeds',p.relatedNeeds,needs);
      updateCarePlan(cp, id, { relatedNeeds: needs });
      commitCarePlanChange(cp);
    };
    window.setCarePlanStatus = function(id, status) {
      const cp = getCurrentPatient();
      const p=getCarePlan(cp,id);if(!p)return;
      rememberCarePlanField(cp,id,'status',p.status,status);
      updateCarePlan(cp, id, { status });
      commitCarePlanChange(cp);
    };
    window.moveCarePlanUI = function(id, dir) {
      const cp = getCurrentPatient();
      const operationBefore = careOperationSnapshot(cp);
      if (moveCarePlan(cp, id, dir)) { rememberCareOperation(cp, operationBefore); commitCarePlanChange(cp); }
    };
    window.addCarePlanUI = function() {
      const cp = getCurrentPatient();
      const operationBefore = careOperationSnapshot(cp);
      const p = createCarePlan(cp, {});
      carePlanOpen.add(p.id);
      rememberCareOperation(cp, operationBefore);
      commitCarePlanChange(cp);
      setTimeout(() => { const el = document.querySelector(`[data-cp-plan="${p.id}"][data-cp-field="problem"]`); if (el) el.focus(); }, 30);
    };
    window.deleteCarePlanUI = async function(id) {
      const cp = getCurrentPatient();
      const p = getCarePlan(cp, id);
      if (!p) return;
      const expected = JSON.stringify(p);
      const ok = await openDialog({ title: 'この看護計画を消しますか？', message: `「${p.problem || '（無題）'}」と、その実施・評価の記録${p.records.length}件を消します。`, confirmLabel: '消す', danger: true });
      if (ok !== true) return;
      const current=getCurrentPatient();
      if(current?.id!==cp.id || JSON.stringify(getCarePlan(current,id))!==expected){showToast('確認中に患者または計画が更新されました。削除せず、現在の内容を保持しました','warn');return;}
      const operationBefore = careOperationSnapshot(current);
      deleteCarePlan(current, id);
      rememberCareOperation(current, operationBefore);
      commitCarePlanChange(current);
      showToast('看護計画を消しました', 'info');
    };

    function importCarePlans(cp, source, now = new Date().toISOString()) {
      return [];
    }
    window.importCarePlansUI = function() {
      showToast('AIの結果からの取り込みは廃止しました。「＋看護計画を追加」または「関連図から取り込む」を使用してください', 'info');
    };

    const careRecordEditHistories=new Map();
    function careRecordEditHistory(cp){
      if(!careRecordEditHistories.has(cp.id))careRecordEditHistories.set(cp.id,{undo:[],redo:[]});
      return careRecordEditHistories.get(cp.id);
    }
    function rememberCareRecordEdit(cp,planId,before,after){
      if(!before || !after || JSON.stringify(before)===JSON.stringify(after))return;
      const history=careRecordEditHistory(cp);history.redo=[];
      // Creating a separate information card is a separate operation, not undone here.
      if(before.responseCardId!==after.responseCardId)return;
      history.undo.push({planId,recId:before.id,before:JSON.parse(JSON.stringify(before)),after:JSON.parse(JSON.stringify(after))});
      if(history.undo.length>40)history.undo.shift();
    }
    window.undoCareRecordEdit=function(redo=false){
      const cp=getCurrentPatient(),history=careRecordEditHistory(cp),from=redo?history.redo:history.undo,to=redo?history.undo:history.redo,entry=from[from.length-1];
      if(!entry){showToast('戻せる実施・評価記録の編集はありません','info');return false;}
      const record=getCarePlan(cp,entry.planId)?.records.find(r=>r.id===entry.recId&&!r.deleted);
      if(!record || JSON.stringify(record)!==JSON.stringify(redo?entry.before:entry.after)){
        showToast('記録が削除・更新されています。現在の内容を保持しました','warn');return false;
      }
      updateCareRecord(cp,entry.planId,entry.recId,JSON.parse(JSON.stringify(redo?entry.after:entry.before)));
      from.pop();to.push(entry);if(to.length>40)to.shift();
      commitCarePlanChange(cp);showToast(redo?'記録の編集をやり直しました':'記録の編集を元に戻しました','info');return true;
    };
    function careRecordPlanState(p){return JSON.stringify([p.problem,p.relatedNeeds,p.goalShort,p.goalLong,p.op,p.tp,p.ep]);}
    let careRecordEditing = null; // { planId, recId }
    window.openCareRecord = function(planId, recId = null) {
      const cp = getCurrentPatient();
      const p = getCarePlan(cp, planId);
      if (!p) return;
      const r = recId ? p.records.find(x => x.id === recId) : null;
      careRecordEditing = { patientId:cp.id, planId, recId:r?r.id:null, expectedPlan:careRecordPlanState(p), expectedRecord:r?JSON.stringify(r):null };
      document.getElementById('care-record-title').textContent = `${r ? '実施・評価の記録を直す' : '実施・評価を記録'}：${p.problem || '（無題）'}`;
      document.getElementById('care-record-at').value = toLocalInputValue(r ? r.at : null);
      const done = new Set(r ? r.doneItems : []);
      const items = CARE_PLAN_SECTIONS.flatMap(s => p[s.key].map((t, k) => `${s.short}${k + 1} ${t}`));
      document.getElementById('care-record-items').innerHTML = items.length
        ? items.map(t => `<label class="cr-item"><input type="checkbox" value="${escapeHtml(t)}"${done.has(t) ? ' checked' : ''}> ${escapeHtml(t)}</label>`).join('')
        : '<p class="my-asm-muted">OP/TP/EPがまだありません（下の「実施内容」に書けます）。</p>';
      document.getElementById('care-record-done').value = r ? r.doneText : '';
      document.getElementById('care-record-response').value = r ? r.response : '';
      document.getElementById('care-record-evaluation').value = r ? r.evaluation : '';
      try {
        const tEl = document.getElementById('care-record-trend');
        const tbl = typeof buildLabTrendTable === 'function' ? buildLabTrendTable(cp.items || [], { includeVitals: true }) : null;
        const lines = tbl ? tbl.rows.map(row => {
          const ch = compareValueChange(row, tbl.columns);
          return ch ? `${row.key} ${ch.text}` : '';
        }).filter(Boolean).slice(0, 5) : [];
        tEl.style.display = lines.length ? '' : 'none';
        tEl.textContent = lines.length ? `記録からわかる経過（評価の参考・自動では書き込みません）：${lines.join('／')}` : '';
      } catch (e) { /* reference only */ }
      document.getElementById('care-record-revision').value = r ? r.revision : '';
      document.querySelectorAll('#care-record-achievement input').forEach(i => { i.checked = i.value === (r ? r.achievement : ''); });
      const hasCard = r && r.responseCardId && cp.items.some(i => i.id === r.responseCardId && i.type !== 'unnecessary');
      document.getElementById('care-record-add-card').checked = false;
      document.getElementById('care-record-card-row').classList.toggle('hidden', !!hasCard);
      document.getElementById('care-record-goal').textContent = p.goalShort || p.goalLong ? `目標：${p.goalShort || p.goalLong}` : '';
      document.getElementById('modal-care-record').classList.remove('hidden');
    };
    window.closeCareRecord = function() {
      careRecordEditing = null;
      document.getElementById('modal-care-record').classList.add('hidden');
    };
    window.saveCareRecordUI = function() {
      if (!careRecordEditing) return;
      const cp = getCurrentPatient();
      const { planId, recId } = careRecordEditing;
      const p = getCarePlan(cp, planId);
      if (!p || cp.id!==careRecordEditing.patientId || careRecordPlanState(p)!==careRecordEditing.expectedPlan || (recId && JSON.stringify(p.records.find(r=>r.id===recId&&!r.deleted))!==careRecordEditing.expectedRecord)) {
        showToast('記録を開いた後に患者・計画・記録が更新されています。入力は保持しました。現在の内容を確認してから開き直してください','warn');return;
      }
      const rec = {
        at: fromLocalInputValue(document.getElementById('care-record-at').value),
        doneItems: Array.from(document.querySelectorAll('#care-record-items input:checked')).map(i => i.value),
        doneText: document.getElementById('care-record-done').value.trim(),
        response: document.getElementById('care-record-response').value.trim(),
        evaluation: document.getElementById('care-record-evaluation').value.trim(),
        revision: document.getElementById('care-record-revision').value.trim(),
        achievement: (document.querySelector('#care-record-achievement input:checked') || {}).value || ''
      };
      if (!rec.doneItems.length && !rec.doneText && !rec.response && !rec.evaluation && !rec.revision) return showToast('実施した内容・患者の反応・評価のどれかを書いてください', 'warn');
      const operationBefore = careOperationSnapshot(cp);
      const beforeRecord=recId?JSON.parse(JSON.stringify(p.records.find(r=>r.id===recId))):null;
      let card = null;
      if (rec.response && document.getElementById('care-record-add-card').checked) {
        card = createOwnInfoCard(cp, { text: rec.response, type: document.getElementById('care-record-card-type').value, needs: p.relatedNeeds, at: rec.at, fieldLabel: '患者の反応' });
        rec.responseCardId = card.id;
      }
      if (recId) { updateCareRecord(cp, planId, recId, rec); rememberCareRecordEdit(cp,planId,beforeRecord,p.records.find(r=>r.id===recId)); } else addCareRecord(cp, planId, rec);
      rememberCareOperation(cp, operationBefore);
      closeCareRecord();
      saveDataAndSync();
      renderCarePlans();
      showToast(card ? '記録しました。患者の反応を情報カードとしても追加しました' : '実施・評価を記録しました', 'success');
    };
    window.deleteCareRecordUI = async function(planId, recId) {
      const cp=getCurrentPatient(),record=getCarePlan(cp,planId)?.records.find(r=>r.id===recId&&!r.deleted);
      if(!record)return;
      const expected=JSON.stringify(record);
      const ok = await openDialog({ title: 'この記録を削除しますか？', confirmLabel: '削除', danger: true });
      if (ok !== true) return;
      const current=getCurrentPatient(),latest=getCarePlan(current,planId)?.records.find(r=>r.id===recId&&!r.deleted);
      if(current?.id!==cp.id || JSON.stringify(latest)!==expected){showToast('確認中に患者または記録が更新されました。削除していません','warn');return;}
      const operationBefore = careOperationSnapshot(current);
      if (deleteCareRecord(current, planId, recId)) { rememberCareOperation(current, operationBefore); commitCarePlanChange(current); }
    };

    // ==========================================================================

    // ==========================================================================
    // Care-plan knowledge table: standard nursing points per symptom/problem (general guidance, not a diagnosis).
    // Used only to show non-binding suggestions in the plan review and to count as existing knowledge; it never edits a plan.
    // Each point is [short text, regex that recognises the point already written in that section].
    const CPK_SRC = { nanbyo: '難病情報センター 指定難病49（全身性エリテマトーデス）', sle: '2025 ACR SLE guideline', ln: '2024 ACR/KDIGO lupus nephritis', raynaud: '2025 ACR Raynaud', pericarditis: '2025 ESC pericarditis' };
    // v.78 site research ingestion (docs/knowledge-guideline.md ledger). General nursing points, not diagnoses; each row carries its check date and next review.
    const CPK_SRC78 = { epidural: '日本臨床麻酔学会誌 2017 区域麻酔と抗血栓療法', pmda: 'PMDA 添付文書', dm: '日本糖尿病学会 診療ガイドライン2024', cdc: 'CDC SSI 予防ガイドライン', pain: '日本緩和医療学会 がん疼痛の薬物療法GL2020', gastric: '胃癌治療ガイドライン第7版2025', colon: '大腸癌治療ガイドライン2026年版', femur: '大腿骨頚部/転子部骨折診療GL2021（改訂第3版）', gyn: '産婦人科診療ガイドライン婦人科外来編2023', htn: '高血圧管理・治療ガイドライン2025', lipid: '動脈硬化性疾患予防ガイドライン2022', eye: '日本眼科学会' };
    const CPK78_META = { checked: '2026-10-15', next: '2027-10' };
    const CARE_PLAN_KNOWLEDGE = [
      { key: 'arthralgia', re: /関節痛|関節炎/, label: '関節痛', source: [CPK_SRC.nanbyo, CPK_SRC.sle],
        op: [['痛みの部位・程度（NRS）と朝のこわばり', /NRS|部位|程度|こわばり/], ['腫脹・熱感・可動域', /腫脹|熱感|可動/]],
        tp: [['鎮痛薬の与薬と効果の確認', /鎮痛|与薬|効果/], ['痛みの少ない動作・体位の工夫、温めるなどの援助', /動作|体位|温|罨法|安静/]],
        ep: [['痛みを我慢せず伝えること', /我慢|伝え|知らせ/], ['関節に負担の少ない動き方', /関節|負担|無理|動き方/]] },
      { key: 'alopecia', re: /脱毛|抜け毛/, label: '脱毛', source: [CPK_SRC.nanbyo, CPK_SRC.sle],
        op: [['脱毛の範囲・進み方と頭皮の発赤・皮疹', /範囲|進|頭皮|発赤|皮疹/]],
        tp: [['頭皮を刺激しない洗髪・ブラッシングの援助', /洗髪|ブラッシング|頭皮|刺激/], ['外見の変化への気持ちの傾聴（帽子・ウィッグの相談）', /傾聴|気持ち|ウィッグ|帽子|相談/]],
        ep: [['脱毛は病気や治療で起こりうること、不安は相談してよいこと', /病気|治療|相談|不安/]] },
      { key: 'photosensitivity', re: /光線過敏|日光過敏|紫外線/, label: '光線過敏症', source: [CPK_SRC.nanbyo, CPK_SRC.sle],
        op: [['日光にあたった状況と、発疹が出るまでの時間・分布・全身症状（発熱・倦怠感）', /日光|紫外線|曝露|分布|発疹|全身症状/]],
        tp: [['日焼け止め・帽子・長袖など遮光の援助と皮膚の保護', /遮光|日焼け|帽子|長袖|保護/]],
        ep: [['季節を問わない継続した遮光', /継続|季節|遮光|日焼け/], ['日光にあたったあとの症状の記録', /記録|メモ|日誌/]] },
      { key: 'chilblain', re: /凍瘡様|しもやけ|凍瘡/, label: '凍瘡様紅斑', source: [CPK_SRC.nanbyo, CPK_SRC.sle],
        op: [['紅斑の部位・色調・痛みやかゆみ、寒冷との関係', /部位|色調|紅斑|痛み|かゆみ|寒冷/]],
        tp: [['手袋・靴下などの保温と皮膚の保護', /保温|手袋|靴下|保護/]],
        ep: [['寒冷を避けること、悪化したら知らせること', /寒冷|冷|知らせ|悪化/]] },
      { key: 'raynaud', re: /レイノー/, label: 'レイノー現象', source: [CPK_SRC.raynaud, CPK_SRC.nanbyo],
        op: [['指趾の色調変化（白→紫→赤）と誘因（寒冷・ストレス）、しびれ・潰瘍', /色調|誘因|寒冷|しびれ|潰瘍/]],
        tp: [['手袋・靴下による保温と、冷水に触れないための援助', /保温|手袋|靴下|冷水/]],
        ep: [['寒冷や喫煙を避けること、潰瘍や痛みが続くときは知らせること', /寒冷|喫煙|潰瘍|知らせ|受診/]] },
      { key: 'nephritis', re: /ループス腎炎|(?<!盂)腎炎|蛋白尿/, label: 'ループス腎炎', source: [CPK_SRC.ln, CPK_SRC.nanbyo],
        op: [['尿量・尿の性状（泡立ち・血尿）・体重・浮腫・血圧', /尿量|尿の|血尿|体重|浮腫|血圧/], ['尿蛋白・腎機能の検査値', /尿蛋白|蛋白尿|腎機能|Cre|eGFR|検査値/]],
        tp: [['指示された塩分・水分の管理の援助', /塩分|水分|食事/]],
        ep: [['むくみ・尿の変化に気づいたら知らせること、服薬を続けること', /むくみ|浮腫|尿の変化|服薬|内服/]] },
      { key: 'bleeding', re: /出血傾向|出血|紫斑|点状出血/, label: '出血傾向・出血', source: [CPK_SRC.nanbyo, CPK_SRC.sle],
        op: [['出血部位・量、紫斑、血小板・凝固の検査値', /部位|量|紫斑|血小板|凝固|検査値/]],
        tp: [['やわらかい歯ブラシ・電動シェーバーなど出血予防と、出血時の圧迫止血', /歯ブラシ|シェーバー|予防|圧迫|止血/]],
        ep: [['出血したときの対応と受診の目安、自己判断で薬を中止しないこと', /対応|受診|自己判断|中止|知らせ/]] },
      { key: 'anemia', re: /貧血/, label: '貧血', source: [CPK_SRC.nanbyo, CPK_SRC.sle],
        op: [['顔色・めまい・動悸・息切れとHb値', /顔色|めまい|動悸|息切れ|Hb/]],
        tp: [['立ち上がりをゆっくりにする、活動と休息の調整、転倒予防', /ゆっくり|休息|転倒|活動/]],
        ep: [['ふらつき・動悸が強いときは動かず知らせること', /ふらつき|動悸|知らせ|ナースコール/]] },
      { key: 'dyspnea', re: /息切れ|呼吸困難|労作時呼吸/, label: '息切れ', source: [CPK_SRC.nanbyo, CPK_SRC.sle],
        op: [['呼吸数・SpO2・息切れの程度（動作との関係）・胸痛・咳', /呼吸数|SpO2|程度|動作|胸痛|咳/]],
        tp: [['楽な体位と、休息をはさんだ動作の援助', /体位|ファウラー|休息|ゆっくり/]],
        ep: [['動作をゆっくり行うこと、息苦しさが増したらすぐ知らせること', /ゆっくり|知らせ|ナースコール/]] },
      { key: 'pleuritis', re: /胸膜炎|胸水|胸膜痛/, label: '胸膜炎', source: [CPK_SRC.nanbyo, CPK_SRC.sle],
        op: [['深呼吸や咳で強まる胸痛・呼吸数・SpO2・呼吸音・発熱', /胸痛|深呼吸|呼吸数|SpO2|呼吸音|発熱/]],
        tp: [['痛みの少ない体位と、鎮痛・深呼吸の援助', /体位|鎮痛|深呼吸/]],
        ep: [['痛みを我慢せず伝えること、息苦しさが悪化したら知らせること', /我慢|伝え|知らせ/]] },
      { key: 'pericarditis', re: /心外膜炎|心膜炎|心膜液/, label: '心外膜炎', source: [CPK_SRC.pericarditis, CPK_SRC.nanbyo],
        op: [['前かがみで和らぐ胸痛・発熱・脈拍・血圧・息苦しさ', /胸痛|発熱|脈拍|血圧|息苦|前かがみ/]],
        tp: [['安静と楽な体位（前傾位など）・鎮痛の援助', /安静|体位|前傾|鎮痛/]],
        ep: [['胸痛・息苦しさ・動悸が強まったらすぐ知らせること、指示された期間の安静や運動制限', /知らせ|安静|運動|制限/]] },
      { key: 'neuro', re: /神経症状|けいれん|痙攣|しびれ|意識障害|精神症状/, label: '神経症状', source: [CPK_SRC.nanbyo, CPK_SRC.sle],
        op: [['意識レベル・頭痛・けいれん・しびれ・麻痺・気分や言動の変化', /意識|頭痛|けいれん|痙攣|しびれ|麻痺|言動|気分/]],
        tp: [['転倒・けいれん時に備えた安全な環境の調整', /安全|転倒|環境|ベッド柵/]],
        ep: [['症状が出たら知らせること、家族への変化の気づき方', /知らせ|家族|変化/]] },
      { key: 'headache', re: /頭痛/, label: '頭痛', source: [CPK_SRC.nanbyo, CPK_SRC.sle],
        op: [['痛みの部位・程度・持続と、嘔気・発熱・視覚の異常・意識の変化', /部位|程度|持続|嘔気|発熱|視覚|意識/]],
        tp: [['静かで暗い環境での安静と、与薬・効果の確認', /安静|環境|与薬|鎮痛|効果/]],
        ep: [['我慢せず伝えること、強い頭痛やけいれん・意識の変化はすぐ知らせること', /我慢|伝え|知らせ|すぐ/]] },
      { key: 'rash', re: /蝶形紅斑|円板状|頬部紅斑|皮疹/, label: '蝶形紅斑・円板状皮疹', source: [CPK_SRC.nanbyo, CPK_SRC.sle],
        op: [['皮疹の部位・範囲・色調・かゆみや痛み、日光との関係', /部位|範囲|色調|かゆみ|痛み|日光/]],
        tp: [['遮光と、刺激の少ない洗顔・保湿など皮膚の保護', /遮光|保湿|洗顔|保護|刺激/]],
        ep: [['継続した遮光と、皮疹の変化を伝えること', /遮光|継続|変化|伝え|知らせ/]] },
      { key: 'myalgia', re: /筋肉痛|筋痛|筋力低下/, label: '筋肉痛', source: [CPK_SRC.nanbyo, CPK_SRC.sle],
        op: [['痛みの部位・程度、筋力低下、動作との関係、CKなどの検査値', /部位|程度|筋力|動作|CK|検査値/]],
        tp: [['無理のない動作の援助と、休息・鎮痛', /動作|休息|安静|鎮痛|温/]],
        ep: [['無理をせず休むこと、痛みや脱力が強まったら知らせること', /無理|休|知らせ|伝え/]] },
      { key: 'infection', re: /感染リスク|易感染|免疫抑制/, label: '感染リスク', source: [CPK_SRC.nanbyo, CPK_SRC.sle],
        op: [['体温・倦怠感・咳・排尿時痛・皮膚粘膜の変化・WBC/CRP', /体温|倦怠|咳|排尿|皮膚|WBC|CRP/]],
        tp: [['手洗い・口腔ケア・清潔の援助', /手洗い|手指|口腔|清潔/]],
        ep: [['発熱時は自己判断せず連絡すること（感染か病気の再燃かは医師が判断）、自己判断で薬を止めないこと', /発熱|連絡|知らせ|自己判断|中止/]] },
      { key: 'aps', re: /抗リン脂質|血栓|塞栓|DVT/, label: '抗リン脂質抗体・血栓', source: [CPK_SRC.nanbyo, CPK_SRC.sle],
        op: [['下肢の腫脹・痛み・左右差、突然の息苦しさ・胸痛・神経症状', /下肢|腫脹|左右差|息苦|胸痛|神経/]],
        tp: [['早期離床・下肢の運動・弾性ストッキングなどの血栓予防の援助', /離床|運動|弾性|ストッキング|フットポンプ|予防/]],
        ep: [['片側のはれ・痛み、突然の息苦しさや麻痺はすぐ知らせること、抗凝固薬服用中の出血に注意すること', /知らせ|すぐ|受診|出血/]] },
      // ---- v.78 rows
      { key: 'epidural-removal', re: /硬膜外(?:カテーテル)?.{0,6}(?:抜去|抜管|除去)|硬膜外.{0,4}カテ.{0,4}抜去/, label: '硬膜外カテーテル抜去', source: [CPK_SRC78.epidural], ...CPK78_META,
        op: [['抜去時刻と、抗血栓薬の薬剤名・最終投与／再開の時刻', /抜去時刻|時刻|抗血栓|抗凝固|最終投与|再開/], ['穿刺部の出血・背部痛・新規のしびれ／筋力低下・排尿障害', /穿刺部|出血|背部痛|しびれ|筋力|排尿/]],
        tp: [['施設の手順に沿った抜去後の観察と、神経の異常があれば速やかに報告', /手順|抜去後|観察|報告/]],
        ep: [['背中の痛み・しびれ・足の動かしにくさ・排尿のしにくさをすぐ知らせること', /背中|背部痛|しびれ|足|排尿|知らせ/]] },
      { key: 'flomoxef', re: /フルマリン|フロモキセフ/, label: 'フルマリン（フロモキセフ）', source: [CPK_SRC78.pmda], ...CPK78_META,
        op: [['投与直後の呼吸困難・喘鳴・発疹・血圧、体温・感染局所', /呼吸困難|喘鳴|発疹|血圧|体温|感染/], ['便回数・血便・尿量、Cr/BUN・AST/ALT・CBC', /便|血便|尿量|Cr|BUN|AST|ALT|CBC|検査値/]],
        tp: [['アレルギー歴の照合・投与速度の確認、異常時は中止して報告', /アレルギー|速度|中止|報告/]],
        ep: [['呼吸の苦しさ・発疹・強い下痢や血便を知らせること', /呼吸|発疹|下痢|血便|知らせ/]] },
      { key: 'oxycodone', re: /オキシコドン|オキシコンチン|オキノーム|オキファスト/, label: 'オキシコドン', source: [CPK_SRC78.pmda, CPK_SRC78.pain], ...CPK78_META,
        op: [['疼痛（投与前後）・レスキュー回数・呼吸数／SpO2・意識／傾眠', /疼痛|痛み|NRS|レスキュー|呼吸数|SpO2|意識|傾眠/], ['悪心・排便・尿閉・転倒', /悪心|嘔気|排便|便秘|尿閉|転倒/]],
        tp: [['鎮痛と副作用をセットで評価し、便秘対策を行う', /副作用|便秘|緩下|排便/]],
        ep: [['自己判断で増量・中止しないこと、他の人に譲らないこと、保管の仕方（追加服用の自己判断も禁止）', /自己判断|増量|中止|譲|保管|追加/]] },
      { key: 'insulin', re: /インスリン/, label: 'インスリン', source: [CPK_SRC78.dm], ...CPK78_META,
        op: [['製剤名・単位・投与時刻（製剤が未特定なら作用時間は推定しない）、血糖・食事摂取量', /製剤|単位|時刻|血糖|摂取量|食事/], ['発汗・振戦・動悸・意識の変化（低血糖症状）', /発汗|振戦|動悸|意識|低血糖/]],
        tp: [['患者・薬剤・単位・タイミングの照合、食事がとれないときは指示を確認', /照合|確認|指示|単位/]],
        ep: [['低血糖症状・自己測定・手技・携帯する糖質・シックデイの対応', /低血糖|自己測定|手技|糖質|シックデイ/]] },
      { key: 'diabetes', re: /糖尿病/, label: '糖尿病', source: [CPK_SRC78.dm], ...CPK78_META,
        op: [['血糖・食事・低血糖症状・口渇／尿量', /血糖|食事|低血糖|口渇|尿量/], ['足の皮膚・感染・腎機能', /足|皮膚|感染|腎機能|Cr|eGFR/]],
        tp: [['食事・内服／注射の確認と、低血糖時の対応の準備', /食事|内服|注射|低血糖|対応/]],
        ep: [['シックデイの対応と、足の観察・血糖測定の習慣', /シックデイ|足|血糖測定|自己測定/]] },
      { key: 'wound-redness', re: /(?:手術創|創部|創).{0,6}(?:発赤|熱感|腫脹)|(?:発赤|熱感).{0,6}(?:手術創|創部)|SSI|創感染/, label: '手術創の発赤（感染評価）', source: [CPK_SRC78.cdc], ...CPK78_META,
        op: [['発赤・熱感・腫脹・疼痛、排液の量・性状・臭い、創の離開、体温（発赤だけで感染と決めず、他の原因も含めて評価）', /発赤|熱感|腫脹|疼痛|排液|離開|体温/]],
        tp: [['手指衛生と創処置、異常があれば報告', /手指|手洗い|創処置|処置|報告/]],
        ep: [['創を清潔に保つこと、発熱・膿のような排液・痛みの悪化があれば受診すること', /清潔|発熱|排液|痛み|受診|知らせ/]] },
      { key: 'dull-pain', re: /鈍痛|突出痛/, label: '鈍痛・突出痛', source: [CPK_SRC78.pain], ...CPK78_META,
        op: [['NRS・部位・性状・安静時／体動時、突出痛・睡眠・ADLへの影響', /NRS|部位|性状|安静|体動|突出痛|睡眠|ADL/], ['鎮痛薬の効果・副作用と、投薬後の再評価', /効果|副作用|再評価/]],
        tp: [['安楽な体位・非薬物的な援助と、再評価', /体位|非薬物|罨法|再評価/]],
        ep: [['痛みを我慢せず伝えること、定時薬とレスキュー薬の役割の違い', /我慢|伝え|知らせ|定時|レスキュー/]] },
      { key: 'gastrectomy', re: /胃全摘|胃切除|幽門側胃/, label: '胃切除後', source: [CPK_SRC78.gastric], ...CPK78_META,
        op: [['バイタル・腹痛・創・ドレーン・呼吸、排ガス・排便・悪心', /バイタル|腹痛|創|ドレーン|呼吸|排ガス|排便|悪心/], ['摂食量・食後症状・体重', /摂食|摂取|食後|体重/]],
        tp: [['早期離床・呼吸ケアと、少量頻回の食事の援助', /離床|呼吸|少量|頻回/]],
        ep: [['食事の方法・体重の測り方・食後症状・受診の目安', /食事|体重|食後|受診/]] },
      { key: 'sigmoid', re: /S状結腸(?:がん|癌)|結腸(?:がん|癌)|大腸(?:がん|癌)/, label: '結腸がん（術後）', source: [CPK_SRC78.colon], ...CPK78_META,
        op: [['排便・血便・腹満・嘔吐、Hb、術後の経過', /排便|血便|腹満|嘔吐|Hb|術後/]],
        tp: [['腹部症状の観察と、排便状況に合わせた援助', /腹部|観察|排便|援助/]],
        ep: [['持続する腹痛・膨満・嘔吐・排便排ガスの停止は早めに申告すること', /腹痛|膨満|嘔吐|排ガス|申告|知らせ/]] },
      { key: 'femoral-neck', re: /大腿骨頸部骨折|大腿骨頚部骨折|大腿骨転子部骨折/, label: '大腿骨近位部骨折', source: [CPK_SRC78.femur], ...CPK78_META,
        op: [['疼痛・患肢の神経血管所見・移動能力・せん妄', /疼痛|痛み|神経|血管|しびれ|移動|せん妄/], ['呼吸・排泄・栄養・創・深部静脈血栓の徴候', /呼吸|排泄|栄養|創|血栓|腫脹/]],
        tp: [['疼痛管理・安全な移乗・早期離床・転倒予防', /疼痛|移乗|離床|転倒/]],
        ep: [['荷重制限・補助具の使い方、再転倒・二次骨折の予防', /荷重|補助具|杖|歩行器|転倒|骨折/]] },
      { key: 'pancreatic-head', re: /膵頭部(?:がん|癌)|膵(?:がん|癌)/, label: '膵頭部がん', source: [CPK_SRC78.pain], ...CPK78_META,
        op: [['黄疸・掻痒・尿便の色・発熱・腹背部痛', /黄疸|掻痒|かゆみ|尿|便の色|発熱|腹痛|背部痛/], ['食欲・体重・血糖・肝胆道系の検査値', /食欲|体重|血糖|AST|ALT|Bil|検査値/]],
        tp: [['疼痛・掻痒・栄養・血糖の援助と、胆道感染が疑われるときの早期報告', /疼痛|掻痒|栄養|血糖|報告/]],
        ep: [['発熱と黄疸・痛みの悪化・食べられないときは申告すること', /発熱|黄疸|痛み|申告|知らせ/]] },
      { key: 'fibroid', re: /子宮筋腫|過多月経/, label: '子宮筋腫（過多月経）', source: [CPK_SRC78.gyn], ...CPK78_META,
        op: [['出血量、Hb／MCV、めまい、排尿症状', /出血量|出血|Hb|MCV|めまい|排尿/]],
        tp: [['立ち上がりをゆっくりにするなど貧血時の安全の援助', /ゆっくり|転倒|安全|休息/]],
        ep: [['出血が多いとき・ふらつきが強いときは知らせること', /出血|ふらつき|めまい|知らせ|受診/]] },
      { key: 'hypertension', re: /(?<!妊娠)高血圧/, label: '高血圧症', source: [CPK_SRC78.htn], ...CPK78_META,
        op: [['血圧と測定条件、起立時の症状、服薬、体重・浮腫（単回の高値で診断としない）', /血圧|測定|起立|服薬|内服|体重|浮腫/]],
        tp: [['降圧薬による血圧低下（起立性低血圧）と転倒の予防', /起立|転倒|ゆっくり|ふらつき/]],
        ep: [['服薬を続けること、家庭血圧の測り方、ふらつきを知らせること', /服薬|内服|家庭血圧|ふらつき|知らせ/]] },
      { key: 'dyslipidemia', re: /脂質異常症|高脂血症|高コレステロール/, label: '脂質異常症', source: [CPK_SRC78.lipid], ...CPK78_META,
        op: [['食事・運動・服薬と、検査値の推移（一律の目標値は用いない）', /食事|運動|服薬|内服|検査値|推移/]],
        tp: [['食事・運動の継続を支える援助', /食事|運動|援助/]],
        ep: [['食事・運動・服薬の継続の意味を本人の生活に合わせて説明すること', /食事|運動|服薬|内服|継続/]] },
      { key: 'cataract', re: /白内障/, label: '白内障手術', source: [CPK_SRC78.eye], ...CPK78_META,
        op: [['視力の変化・眼痛・発赤・分泌物、転倒、点眼', /視力|眼痛|発赤|分泌物|転倒|点眼/]],
        tp: [['点眼の確認と転倒予防の援助', /点眼|転倒/]],
        ep: [['急な視力低下や強い眼痛があればすぐ連絡すること、点眼の方法', /視力|眼痛|連絡|知らせ|点眼/]] }
    ];
    // v.79 ingestion of docs/research-notes/2026-10-15-sitewide.md. No source gating: unnamed sources carry the provenance label below.
    // Every row has source, edition, checked, next. Wording stays conditional; rows are reference suggestions, never diagnoses.
    const CPK_PROV79 = '深層調査 2026-10-15（出典未確認）';
    const CPK79_META = { edition: '2026-10-15 深層調査メモ（docs/research-notes/2026-10-15-sitewide.md）', checked: '2026-10-15', next: '2027-10' };
    const CPK_JUDGE = ['悪化・改善とみなす基準（いつ・何をもって）を決めて記録すること', /基準|悪化|改善|目標値|いつ|経時|推移/];
    const cp79 = (key, re, label, source, op, tp, ep) => ({ key, re, label, source: source.length ? source : [CPK_PROV79], ...CPK79_META, op, tp, ep });
    const CPK_ROWS_79 = [
      // ---- Part A rows skipped in v.78
      cp79('liver-meta', /肝転移/, '肝転移', [],
        [['倦怠感・食欲／体重・右上腹部痛・黄疸・浮腫／腹水・意識変化', /倦怠|食欲|体重|右上腹部|黄疸|浮腫|腹水|意識/], ['AST/ALT/ALP/γ-GTP/ビリルビン/Alb/凝固', /AST|ALT|ALP|GTP|ビリルビン|Bil|Alb|凝固|検査値/]],
        [['疼痛・栄養・皮膚・腹水に対する症状緩和の援助（原発性肝癌の知識は流用しない）', /疼痛|栄養|皮膚|腹水|緩和|援助/]],
        [['黄疸・腹部膨満・意識の変化・出血しやすさを報告すること', /黄疸|腹部|膨満|意識|出血|報告|知らせ/]]),
      cp79('peritoneal', /腹膜播種/, '腹膜播種', [],
        [['腹囲・腹満・疼痛・悪心嘔吐・食事量・排便排ガス・尿量・体重・脱水', /腹囲|腹満|疼痛|悪心|嘔吐|食事量|摂取|排便|排ガス|尿量|体重|脱水/]],
        [['少量頻回などは指示に応じて行い、閉塞が疑われるときは経口摂取を促さず報告する（播種があれば必ず腹水・腸閉塞とは判断しない）', /少量|指示|経口|閉塞|報告/]],
        [['嘔吐の増加・排便排ガスの停止・腹満の急な増加を報告すること', /嘔吐|排便|排ガス|腹満|報告|知らせ/]]),
      cp79('old-mi', /陳旧性心筋梗塞|陳旧性MI/, '陳旧性心筋梗塞', ['日本循環器学会 安定冠動脈疾患GL'],
        [['胸部症状・呼吸困難・浮腫・体重・脈拍の不整・血圧・活動耐容能・処方薬（急性心筋梗塞とは決めつけず、新規の胸痛・呼吸困難は別に評価）', /胸部|胸痛|呼吸困難|浮腫|体重|脈|血圧|活動|処方|内服/]],
        [['心負荷に配慮した活動の支援と、二次予防薬の服薬確認', /活動|負荷|二次予防|服薬|内服/]],
        [['新規の胸痛・呼吸困難は自己判断せず早めに申告すること', /胸痛|呼吸困難|自己判断|申告|知らせ/]]),
      // ---- Part B: cross-cutting areas
      cp79('postop-complication', /無気肺|術後肺炎|術後合併症|深部静脈血栓|肺塞栓|肺血栓|DVT|イレウス|腸閉塞|術後せん妄/, '急性期術後合併症（無気肺・肺炎・SSI・イレウス・せん妄・DVT/PE）', ['日本循環器学会2025 PE/DVT GL'],
        [['呼吸数・SpO2・呼吸音・咳痰（麻酔・疼痛→浅呼吸→無気肺・肺炎）', /呼吸数|SpO2|呼吸音|痰|咳/], ['下肢の腫脹・痛み・左右差、突然の呼吸困難（不動→血栓）', /下肢|腫脹|左右差|呼吸困難|胸痛/], ['創部・排ガス・腹満・悪心（創→感染、麻酔→腸運動低下）、意識・見当識（せん妄）', /創|排ガス|腹満|悪心|意識|見当識/]],
        [['疼痛管理を行いながら深呼吸・咳嗽・早期離床・弾性ストッキング等を援助する', /深呼吸|咳|離床|弾性|疼痛/]],
        [['深呼吸・咳の方法と、下肢の腫れ・突然の息苦しさをすぐ知らせること', /深呼吸|咳|下肢|息苦|知らせ/]]),
      cp79('heart-failure', /心不全/, '心不全', ['日本循環器学会／日本心不全学会 2025改訂'],
        [['呼吸困難・体重・浮腫・体液量（水分出納）・活動耐容能・服薬・増悪の兆候', /呼吸困難|体重|浮腫|水分|出納|活動|服薬|内服|増悪/]],
        [['塩分・水分の管理、活動と休息の調整、服薬の確認', /塩分|水分|活動|休息|服薬|内服/]],
        [['毎日の体重測定、むくみ・息苦しさの悪化の兆候、服薬の継続をまとめて説明すること', /体重|むくみ|浮腫|息苦|服薬|内服|増悪/]]),
      cp79('copd', /COPD|慢性閉塞性肺疾患/, 'COPD', ['日本呼吸器学会 COPD GL第6版2022'],
        [['息切れの程度・活動との関係・SpO2・呼吸数・痰（息切れ→活動制限→廃用→耐容能低下の循環）', /息切れ|活動|SpO2|呼吸数|痰/]],
        [['口すぼめ呼吸・動作の工夫・段階的な活動とリハビリの援助', /口すぼめ|動作|段階|リハ|活動/]],
        [['息切れ時の対処と、増悪（痰の増加・発熱）を知らせること', /息切れ|対処|増悪|痰|発熱|知らせ/]]),
      cp79('ckd', /CKD|慢性腎臓病|腎機能低下|腎不全/, '慢性腎臓病', ['日本腎臓学会 CKD診療ガイド2024／GL2023'],
        [['eGFR・蛋白尿・血圧・電解質・貧血・体液状態（尿量・浮腫・体重）', /eGFR|蛋白尿|血圧|電解質|K|貧血|尿量|浮腫|体重/], ['薬物の排泄への影響（腎機能と薬剤の関係）', /薬|排泄|腎機能/]],
        [['指示された塩分・水分・たんぱくの管理の援助', /塩分|水分|たんぱく|食事/]],
        [['血圧・体重の自己管理と、腎臓に負担のある薬を自己判断で使わないこと', /血圧|体重|自己判断|薬/]]),
      cp79('stroke', /脳梗塞|脳出血|脳卒中|くも膜下/, '脳卒中', ['脳卒中治療GL2021（改訂2025）'],
        [['意識・運動麻痺・嚥下・構音・認知・排泄・転倒の危険', /意識|麻痺|嚥下|構音|認知|排泄|転倒/]],
        [['誤嚥・転倒の予防、早期からのリハビリと日常動作の援助', /誤嚥|転倒|リハ|離床|援助/]],
        [['再発予防（血圧・服薬・生活習慣）と、症状が出たらすぐ知らせること', /再発|血圧|服薬|内服|知らせ|受診/]]),
      cp79('parkinson', /パーキンソン/, 'パーキンソン病', ['日本神経学会 2018（鮮度要確認）'],
        [['運動症状（振戦・固縮・歩行）に加え、嚥下・便秘・起立性低血圧・睡眠などの非運動症状', /振戦|固縮|歩行|嚥下|便秘|起立性|睡眠/]],
        [['服薬時刻の確認、転倒・誤嚥の予防、排便の援助', /服薬|内服|時刻|転倒|誤嚥|排便/]],
        [['薬を決まった時間に続けること、立ちくらみ・むせを知らせること', /時間|続け|立ちくらみ|むせ|知らせ/]]),
      cp79('cancer-fatigue', /悪液質|(?:がん|癌).{0,8}倦怠|倦怠.{0,8}(?:がん|癌)|がん関連疲労/, 'がんに伴う倦怠感・悪液質', ['国立がん研究センター'],
        [['倦怠感の原因候補を横断して確認（疼痛・貧血・不眠・栄養状態・筋力低下・感染・脱水・電解質異常・悪液質・不安）', /疼痛|貧血|不眠|栄養|筋力|感染|脱水|電解質|悪液質|不安/]],
        [['休息と活動の配分、原因に応じた症状緩和と栄養の援助', /休息|活動|配分|栄養|緩和/]],
        [['エネルギーの温存の工夫と、つらさを我慢せず伝えること', /温存|工夫|我慢|伝え|知らせ/]]),
      cp79('opioid-set', /オピオイド|麻薬性鎮痛|モルヒネ|フェンタニル|トラマドール/, 'オピオイド使用時の副作用セット', ['日本緩和医療学会 がん疼痛の薬物療法GL2020'],
        [['疼痛だけでなく、便秘・悪心・鎮静（傾眠）・呼吸（数・SpO2）を必ず一緒に確認', /便秘|排便|悪心|嘔気|鎮静|傾眠|呼吸数|SpO2/]],
        [['便秘対策・制吐・転倒予防を鎮痛とセットで行う', /便秘|緩下|制吐|転倒/]],
        [['副作用（眠気・吐き気・便秘）を我慢せず伝えること、自己判断で増減しないこと', /副作用|眠気|吐き気|便秘|自己判断|伝え/]]),
      cp79('geriatric-drug', /高齢者.{0,10}(?:薬|転倒|多剤)|ポリファーマシー|多剤併用|ベンゾジアゼピン|睡眠薬|眠剤|せん妄/, '高齢者の薬剤・転倒・せん妄', ['日本老年医学会 高齢者の安全な薬物療法GL2025'],
        [['薬剤数・睡眠薬／鎮静薬・降圧薬・利尿薬と、ふらつき・起立時症状・認知・夜間の状態', /薬剤|睡眠薬|鎮静|降圧|利尿|ふらつき|起立|認知|夜間/]],
        [['転倒予防（環境・移動介助・夜間のトイレ）と、薬の見直しの相談', /転倒|環境|介助|トイレ|見直し|相談/]],
        [['薬の飲み方・ふらつきの知らせ方、ナースコールの使い方', /薬|ふらつき|知らせ|ナースコール/]]),
      cp79('pediatric-asthma', /小児喘息|小児気管支喘息/, '小児喘息', ['JPGL2023'],
        [['年齢別の正常値（呼吸数・脈拍）・喘鳴・咳・SpO2・発達段階・生活への影響', /呼吸数|脈拍|喘鳴|咳|SpO2|年齢|発達|生活/]],
        [['発作時の体位・吸入の援助と、発達段階に合わせた関わり', /体位|吸入|発達|関わり/]],
        [['家族への教育（発作の見分け方・吸入・環境整備・受診の目安）', /家族|発作|吸入|環境|受診/]]),
      cp79('psychiatric', /うつ病|統合失調症|不安障害|精神科|抑うつ|幻覚|妄想/, '精神状態の看護（症状から診断名を逆推定しない）', [],
        [['気分・思考・睡眠・安全（自傷他害の危険）・社会機能・コミュニケーション（診断名は医師が判断し、症状から逆推定しない）', /気分|思考|睡眠|安全|自傷|社会|コミュニケーション/]],
        [['安全な環境と信頼関係をつくる関わり、睡眠・休息の援助', /安全|信頼|関わり|傾聴|睡眠|休息/]],
        [['不安や困りごとを話してよいこと、服薬の意味と継続', /話し|相談|服薬|内服|不安/]]),
      cp79('drug-class', /降圧薬|利尿薬|抗凝固薬|ステロイド|睡眠薬|眠剤|抗血小板薬/, '薬の分類（薬剤→作用→有害事象→観察）', [],
        [['薬剤名を直接1つの項目に結ばず、「作用→起こりうる有害事象→観察項目」の順に確認（降圧薬：血圧低下・ふらつき、利尿薬：脱水・電解質、抗凝固薬：出血、ステロイド：感染・血糖、睡眠薬：転倒・せん妄）', /作用|有害事象|副作用|血圧|ふらつき|脱水|電解質|出血|感染|血糖|転倒|せん妄/]],
        [['与薬前後の観察と、有害事象が出たときの報告', /与薬|観察|報告/]],
        [['薬の目的と副作用、自己判断で中止しないこと', /目的|副作用|自己判断|中止/]]),
      // ---- common nursing problems: cause chain + OP/TP/EP + commonly missed points
      cp79('activity-intolerance', /活動耐性|耐容能低下/, '活動耐性低下', [],
        [['HR・BP・RR・SpO2・息切れ・疲労・活動量（安静時だけで判断しない。労作時と回復時間も見る）', /HR|脈|BP|血圧|RR|呼吸数|SpO2|息切れ|疲労|労作|活動量/], CPK_JUDGE],
        [['段階的な活動と休息の配分、リハビリとの連携', /段階|休息|リハ/]],
        [['負荷の調整と、症状が出たら中止して知らせること', /負荷|中止|知らせ/]]),
      cp79('infection-general', /感染リスク|術後感染|易感染/, '感染リスク（一般）', [],
        [['体温・局所の徴候・WBC・デバイスの刺入部（発熱だけを監視しない）', /体温|局所|発赤|WBC|刺入部|デバイス|カテーテル/], CPK_JUDGE],
        [['手指衛生と、創・デバイスの管理', /手指|手洗い|創|デバイス|管理/]],
        [['感染の徴候を自分で観察し、気づいたら知らせること', /徴候|観察|知らせ|気づ/]]),
      cp79('fall-risk', /転倒/, '転倒リスク', [],
        [['歩行・筋力・視力・起立時症状・薬剤（鎮静薬・降圧薬など。薬剤と起立性低血圧を見落とさない）', /歩行|筋力|視力|起立|薬剤|鎮静|降圧/], CPK_JUDGE],
        [['環境の整備と移動の介助', /環境|整備|介助|ベッド柵/]],
        [['ナースコールの使い方と補助具の使用', /ナースコール|補助具|杖|歩行器/]]),
      cp79('pressure-injury', /褥瘡/, '褥瘡リスク', [],
        [['皮膚・圧迫やずれ・湿潤・栄養・可動性（皮膚だけで栄養を見落とさない）', /皮膚|圧迫|ずれ|湿潤|栄養|可動/], CPK_JUDGE],
        [['体位の工夫と除圧、皮膚の管理', /体位|除圧|体圧|皮膚|スキンケア/]],
        [['体位変換の必要性と、皮膚の変化を知らせること', /体位変換|変化|知らせ/]]),
      cp79('nutrition-deficit', /栄養摂取|低栄養|栄養不足|栄養障害/, '栄養摂取不足', [],
        [['摂取量・体重・嚥下・悪心・口腔（Alb単独で判定しない）', /摂取|体重|嚥下|悪心|口腔/], CPK_JUDGE],
        [['食形態と症状の調整、栄養士など多職種との連携', /食形態|形態|症状|栄養士|多職種/]],
        [['少量頻回など食べ方の工夫', /少量|頻回|工夫/]]),
      cp79('urinary-disorder', /排尿障害|尿閉|尿失禁|残尿|排尿困難/, '排尿障害', [],
        [['尿量・回数・残尿感・膀胱症状（尿量だけで評価しない）', /尿量|回数|残尿|膀胱|症状/], CPK_JUDGE],
        [['排尿しやすい環境と、必要時の測定', /環境|測定|導尿|プライバシー/]],
        [['水分のとり方と排尿記録', /水分|記録|排尿日誌/]]),
      cp79('pain-general', /疼痛|急性痛|慢性痛/, '疼痛（一般）', ['日本緩和医療学会 がん疼痛の薬物療法GL2020'],
        [['強度（NRS）に加え、部位・性状・日常生活への影響', /NRS|強度|部位|性状|影響|ADL|睡眠/], ['投薬後の再評価（再評価が抜けやすい）', /再評価|投薬後|効果/]],
        [['薬物・非薬物の援助と再評価', /薬物|非薬物|体位|罨法|再評価/]],
        [['痛みを早く伝えること、薬の使い方', /早|伝え|申告|知らせ|使い方|レスキュー/]]),
      cp79('anxiety', /不安/, '不安', [],
        [['不安の内容・強さ・睡眠・理解度・支えとなる人（「不安あり」で終わらせない）', /内容|強さ|程度|睡眠|理解|支え|家族/], CPK_JUDGE],
        [['傾聴と情報の整理、意思決定の支援', /傾聴|情報|意思決定/]],
        [['質問や相談の仕方を伝えること', /質問|相談|聞|伝え/]]),
      // ---- perioperative timeline (events, not day counts)
      cp79('periop-timeline', /周術期|術前|麻酔覚醒|麻酔後|離床開始|初回離床|経口(?:摂取)?再開|食事再開|飲水開始|創経過|退院移行|退院準備/, '周術期の時期（出来事ごとの観察）', [],
        [['術前：基礎疾患・抗凝固／抗血小板薬・栄養・血糖・感染・呼吸機能・ADL', /基礎疾患|抗凝固|抗血小板|栄養|血糖|感染|呼吸機能|ADL/], ['麻酔直後〜早期：気道・呼吸・循環・意識・疼痛・出血・悪心嘔吐・尿量', /気道|呼吸|循環|意識|疼痛|出血|悪心|嘔吐|尿量/], ['離床開始期：疼痛・起立時の変化・呼吸状態・DVT・転倒・せん妄', /起立|呼吸|DVT|血栓|転倒|せん妄/], ['経口摂取再開期：嚥下・悪心・腸蠕動・排ガス排便・摂取量・血糖', /嚥下|悪心|蠕動|排ガス|排便|摂取|血糖/], ['創経過観察期：発赤・熱感・腫脹・排液・離開・発熱', /発赤|熱感|腫脹|排液|離開|発熱/], ['退院移行期：ADL・服薬・創管理・食事・再受診の徴候・自己管理能力', /ADL|服薬|内服|創管理|食事|受診|自己管理/]],
        [['時期は日数ではなく、離床・食事再開・創の経過などの出来事で区切って援助を選ぶ', /離床|食事|創|経過|出来事|時期/]],
        [['退院後の服薬・創の管理・食事・再受診の目安を、自己管理できる形で説明すること', /服薬|創|食事|受診|自己管理/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_79);

    // v.100 (docs/research-notes/2026-10-16-insulin-diabetes.md): 中耳炎・インスリン皮下注射・セルフケア・診断名・在宅療法・嘔吐下痢症・インスリン・DKA・血糖自己測定。
    // 各行の scope は適用範囲（その外には使わない）。出典欄が「未確認」の行は由来を明示する。数値の基準はこの回答にないため足さない。
    const CPK_PROV100 = '深層調査 2026-10-16d（出典未確認）';
    const CPK100_META = { edition: '2026-10-16d 深層調査メモ（docs/research-notes/2026-10-16-insulin-diabetes.md）', checked: '2026-10-16', next: '2027-10' };
    const cp100 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source: [...source, CPK_PROV100], scope, ...CPK100_META, op, tp, ep });
    const CPK_ROWS_100 = [
      cp100('otitis-media-acute', /(?<!滲出性)(?<!慢性)中耳炎/, '急性中耳炎', ['看護roo!（急性中耳炎, 2018）'], '急性中耳炎のみ。滲出性・慢性中耳炎、外耳炎・内耳炎などの耳疾患には使わない',
        [['体温・耳痛の訴え・鼓膜所見（発赤・膨隆・耳漏）、聴力や言語理解の変化', /体温|耳痛|鼓膜|発赤|膨隆|耳漏|聴力|言語|聞こえ/]],
        [['鎮痛薬・抗菌薬・鼓膜切開排膿は医師の指示に応じて行い、安静と安眠の環境を整える', /鎮痛|抗菌|切開|指示|安静|安眠/]],
        [['服薬を続けること、耳の清潔（入浴時に水が入らないように）、高熱や耳漏が増えたときは受診すること', /服薬|内服|清潔|入浴|水|高熱|耳漏|受診/]]),
      cp100('insulin-injection-technique', /インスリン.{0,8}(?:皮下)?注射|自己注射|ペン型注射器|サイトローテーション|注射部位(?:の)?ローテーション/, 'インスリン皮下注射（手技）', ['日本糖尿病協会『インスリン自己注射ガイド』(2014)', '岸田裕治「インスリンの副作用と注意点」(2026)'], 'インスリンの皮下注射に限る。他の注射や経口療法には使わない',
        [['血糖値と低血糖の徴候（冷汗・手の震え・動悸）、注射部位の皮膚所見', /血糖|低血糖|冷汗|震え|動悸|注射部位|皮膚/]],
        [['器具の準備、目盛りと投与量の確認、針は使い捨てにして速やかに捨てる、注射部位を替える（サイトローテーション）', /器具|目盛り|投与量|針|廃棄|サイトローテーション|部位/]],
        [['注射の手技とサイトローテーションを患者・家族に伝えること、低血糖時はブドウ糖など糖分をとる対処', /手技|サイトローテーション|低血糖|ブドウ糖|糖分/]]),
      cp100('self-care-chronic', /セルフケア|(?:糖尿病|インスリン|血糖).{0,20}自己管理|自己管理.{0,20}(?:糖尿病|インスリン|血糖)/, 'セルフケア（自己管理が必要な慢性疾患）', ['中村伸枝編著『1型糖尿病のこどもと家族の生活 改訂3版』(2022)'], '1型糖尿病など自己管理が必要な慢性疾患。精神発達の障害などでセルフケアが難しい場合は個別に判断する',
        [['血糖測定や注射など自己管理の行動と理解度、心理的な抵抗や不安', /血糖測定|注射|自己管理|理解|抵抗|不安/]],
        [['できることに参加してもらい自立を促し、達成したことを認める', /参加|自立|褒|認め|意欲/]],
        [['注射・測定・食事の方法と大切さ、低血糖時の対処と緊急連絡先、親には見守りと支援のポイント', /注射|測定|食事|低血糖|連絡先|見守り|支援/]]),
      cp100('diagnosis-explained', /診断名.{0,10}(?:説明|告知|理解|伝え)|病名.{0,6}(?:説明|告知)/, '診断名の説明と理解', [], '特定の疾病に限らない。この行は出典が未確認で、因果の鎖はない。診断名そのものからは判定しない',
        [['患者・家族の診断名の理解度と、動揺や拒否感などの様子', /理解|動揺|拒否|不安|受け止め/]],
        [['診断の内容を分かりやすく説明し、不安には共感して支える', /説明|不安|共感|支え/]],
        [['診断名の意味・経過・治療の必要性を伝え、質問に答える', /意味|経過|治療|質問/]]),
      cp100('home-therapy', /在宅療法|在宅療養|退院後.{0,10}(?:自宅|在宅).{0,10}(?:インスリン|注射|血糖|療養|継続)/, '在宅療法（退院後の自宅での治療・管理）', [], '退院後に自宅で療養する患者。入院中の治療や通院だけの管理には使わない。この行は出典が未確認で、因果の鎖はない',
        [['自宅での生活（血糖の記録・服薬や注射の状況・家族の支援）', /生活|血糖|記録|服薬|注射|家族|支援/]],
        [['退院計画に沿って治療・検査を続け、訪問看護や外来の受診を調整する', /退院計画|治療|検査|訪問看護|外来/]],
        [['家庭でのインスリンの投与方法・低血糖時の対応・自己管理の計画、生活リズムの整え方', /インスリン|投与|低血糖|自己管理|生活リズム/]]),
      cp100('viral-gastroenteritis', /嘔吐下痢症|ウイルス性胃腸炎|急性胃腸炎|ロタウイルス|ノロウイルス/, '嘔吐下痢症（ウイルス性胃腸炎）', ['信愛記念病院小児科『「冬の嘔吐下痢症」の家庭看護』（年不明）'], '主にウイルス性胃腸炎。細菌性下痢症・食中毒など他の原因は別に扱う',
        [['嘔吐・下痢の量、摂取した水分量、尿量、脱水の徴候（皮膚乾燥・眼球陥凹・体重減少）、バイタルサイン', /嘔吐|下痢|水分|尿量|脱水|皮膚|眼球|体重|バイタル|体温/]],
        [['経口補水液などで水分と電解質を補う、解熱剤・制吐剤は医師の指示に応じて行う、手洗いなど感染予防', /補水|水分|電解質|解熱|制吐|指示|手洗い|感染/]],
        [['こまめな水分補給と食事を少しずつ戻す方法、手洗いなどの感染予防、ぐったりする・尿が減るときは早めに受診すること', /水分|食事|離乳食|手洗い|ぐったり|尿量|受診/]]),
      cp100('insulin-therapy', /インスリン/, 'インスリン療法', ['岸田裕治「インスリンの副作用と注意点」(2026)', '日本糖尿病学会『糖尿病治療ガイドライン2024』'], 'インスリン療法を行っているときのみ。経口血糖降下薬だけの2型糖尿病や、インスリンを使っていない人には使わない',
        [['血糖値と、低血糖・高血糖の徴候（冷や汗・震え・動悸）、注射部位の皮膚の状態（紅斑・硬結）', /血糖|低血糖|高血糖|冷や?汗|震え|動悸|注射部位|皮膚|紅斑|硬結/]],
        [['指示どおりの量を決められた時刻に投与する、緊急時に備えてブドウ糖などを用意する', /指示|投与|時刻|ブドウ糖|緊急/]],
        [['作用時間と低血糖の症状、低血糖時の応急対処、注射部位の替え方、血糖自己測定の大切さ', /作用|低血糖|応急|部位|血糖自己測定|血糖測定/]]),
      cp100('dka', /ケトアシドーシス|\bDKA\b|クスマウル|アセトン臭/, '糖尿病性ケトアシドーシス（DKA）', ['日本糖尿病学会『糖尿病診療ガイドライン2024』', '「ポンコツ看護師の勉強ログ」(2025)'], '1型糖尿病などインスリン欠乏による急性合併症。高血糖高浸透圧症候群（HHS）や乳酸アシドーシスは別の病態として扱う',
        [['血糖値・尿ケトン体・血液ガス・電解質（特にカリウム）の動き、呼吸の様式（クスマウル呼吸）、意識レベル', /血糖|ケトン|血液ガス|pH|電解質|カリウム|K値|呼吸|クスマウル|意識/]],
        [['輸液・インスリンの持続静注・カリウムの補正は医師の指示に応じて行う', /輸液|インスリン|カリウム|補正|指示/]],
        [['インスリンの中断・不足が原因になること、発熱や感染のとき（シックデイ）の自己管理、脱水や傾眠が見られたら早く受診すること', /インスリン|中断|不足|シックデイ|脱水|傾眠|受診/]]),
      cp100('smbg', /血糖(?:自己)?測定|自己血糖測定|SMBG/, '血糖自己測定', [], '血糖の自己管理が必要な患者（インスリン療法中など）。追加提案であり、出典は示されていない',
        [['測定の実施状況・記録・手技', /測定|記録|手技/]],
        [['測定する時間と記録のしかたを一緒に確認する', /測定|時間|記録/]],
        [['測定の方法と記録のしかた、低血糖・高血糖を早く見つけるための目的', /測定|記録|低血糖|高血糖/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_100);
    // v.211: 川崎病を中心とした再利用可能な看護アセスメント知識（調査メモ 2026-10-29）。出典は版・頁を未確認のため「頁未確認」と明記。看護の一般的な観点であり、診断・治療適応を決めるものではない。
    const CPK_META211 = { edition: '2026-10-29 川崎病を中心とした調査メモ', checked: '2026-10-29', next: '2027-10' };
    const cpk211 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source: [...source, '調査メモ 2026-10-29（出典の版・頁は未確認）'], scope, ...CPK_META211, op, tp, ep });
    const CPK_ROWS_211 = [
      cpk211('admission-plan-child', /入院予定|予定入院|入院期間/, '入院予定（小児の生活・家族への影響）', ['AAP Patient- and Family-Centered Care and the Pediatrician\'s Role 2012', '日本小児科学会「入院しているこどもの家族の付き添いに関する見解」2024'],
        '「入院予定」は疾患所見ではなく、日課・家族関係・遊び・学習・睡眠が一時的に変わることを示す背景情報。小児を中心に疾患を問わず使う。成人では遊び・発達より就労・役割・自己決定を重視する。「約○週間」だけから安静度や重症度を推定しない。4（姿勢）は安静指示や活動制限があるときだけ足す',
        [['入院前の日課・睡眠・遊び・セルフケアの力、分離不安、家族が付き添えるか、処置への理解と反応', /日課|睡眠|遊び|セルフケア|分離|付き添い|処置|理解/]],
        [['家族の参加を促し、家庭に近い生活リズムを可能な範囲で保つ。年齢に合う遊び・気晴らしを取り入れ、処置の前に予告して苦痛を減らす', /家族|生活リズム|遊び|気晴らし|予告|処置/]],
        [['入院期間は「予定」で病状により変わること、1日の流れ、検査・処置、家族が参加できるケアを、児と家族に発達段階に合わせて説明する', /予定|流れ|検査|処置|家族|説明/]]),
      cpk211('exam-child', /心エコー|造影|鎮静下?(?:での)?検査|採血|MRI|CT検査|検査(?:前|後|の説明|を受)/, '検査（目的・侵襲・前処置で分類）', ['Royal Children\'s Hospital Minimising distress in healthcare setting', 'AAP Child Life Services 2014'],
        '「検査」の語だけでは特定の欲求に固定せず、目的・侵襲性・前処置・結果の影響で分類する。語だけで異常や重症度は判断しない。9（安全）・10（不安・意思表示）・14（理解）が基本で、絶食なら2、排泄の検査なら3、活動制限なら4、夜間検査や不安で眠れなければ5を足す',
        [['検査の目的・侵襲の程度、絶食・鎮静・造影の有無、バイタル、疼痛、不安、児と保護者の理解、検査後の出血・アレルギー・意識状態', /目的|侵襲|絶食|鎮静|造影|バイタル|疼痛|不安|理解|出血|アレルギー|意識/]],
        [['年齢に合う事前説明、可能なら家族の同席、気そらしや楽な姿勢の工夫、検査前後の指示の確認と安全確認', /説明|家族|同席|気そらし|姿勢|指示|安全/]],
        [['何を調べる検査か、痛みや所要の手順、検査後に注意する症状を、短くやさしく説明する', /検査|痛み|手順|症状|説明/]]),
      cpk211('pruritus-sleep', /(?:掻痒|かゆ|痒)[^。]{0,24}(?:眠|睡眠|熟睡|覚醒)|(?:眠|睡眠|熟睡|覚醒)[^。]{0,24}(?:掻痒|かゆ|痒)/, '睡眠パターン混乱（かゆみによる睡眠の妨げ）', ['AASM Recommended Amount of Sleep for Pediatric Populations 2016', '日本皮膚科学会 皮膚瘙痒症診療ガイドライン2020（頁未確認）'],
        '掻痒が睡眠を妨げていると確認できるときに使い、川崎病に限らない。原因が薬疹・肝胆道・腎・アレルギー・感染などのときは原因別の評価を足す。急性の発疹に慢性掻痒症の治療をそのまま当てはめない。睡眠時間は年齢別（3〜5歳は24時間で10〜13時間が一般的な目安）',
        [['掻痒の部位・強さ・時間帯、発疹・乾燥・掻破痕・感染の徴候、入眠時刻、夜間の覚醒回数、総睡眠時間、昼間の眠気・不機嫌、薬との関係', /掻痒|かゆ|発疹|乾燥|掻破|入眠|覚醒|睡眠|眠気|不機嫌|薬/]],
        [['原因の治療を優先し、室温・寝具を暑くしすぎない、爪を短く保つ、刺激の少ない衣類にする、乾燥があれば処方に沿って保湿する、夜間の処置はまとめて睡眠を妨げない', /治療|室温|寝具|爪|衣類|保湿|夜間|処置/]],
        [['掻かないよう叱るのではなく、悪化因子・スキンケア・処方薬の使い方を説明する。眠らせる目的だけで鎮静性の薬を自己使用しない', /叱|悪化|スキンケア|処方|鎮静/]]),
      cpk211('kawasaki-cardiac', /冠動脈|心合併症|冠動脈病変|心筋炎/, '川崎病の心合併症（冠動脈病変）のリスク', ['日本循環器学会/日本小児循環器学会 2020年改訂版 川崎病心臓血管後遺症の診断と治療に関するガイドライン', 'AHA Update on Diagnosis and Management of Kawasaki Disease 2024 (Circulation 150:e481-e500)', '日本川崎病学会 川崎病診断の手引き 改訂第6版 2019'],
        '川崎病および冠動脈病変のある既往に使う。冠動脈病変なしの児と巨大瘤が残る児を同じリスクにしない。フォローの頻度・運動制限・抗血栓療法は最大径/Z-score、退縮・残存、狭窄・虚血で異なるため一律にしない。「IVIG不応関連因子（乳児、CRP高値、低Alb、低Na、血小板低値、高ビリルビン、好中球増多など）があれば必ず瘤になる」とはしない',
        [['心拍数・リズム・血圧・呼吸数・SpO2・心音、末梢冷感・毛細血管再充満、浮腫、尿量、活気・顔色・冷汗・胸部症状・失神・意識の変化', /心拍|リズム|血圧|呼吸|SpO2|心音|冷感|再充満|浮腫|尿量|活気|顔色|冷汗|胸|失神|意識/],
         ['心電図、心エコーの冠動脈Z-score・左室機能・僧帽弁逆流・心膜液、必要時BNP/NT-proBNP・炎症反応を経時的に確認する', /心電図|心エコー|Z|左室|僧帽弁|心膜|BNP|炎症|CRP/]],
        [['処方されたIVIG・抗血小板薬を確実に実施して副作用を見る、循環に負担をかけない安静・活動の調整、脱水を避ける、検査と外来フォローを確実につなぐ', /IVIG|グロブリン|抗血小板|アスピリン|安静|活動|脱水|検査|外来|フォロー/]],
        [['冠動脈に異常がなくても指定期間のフォローが必要なこと、異常があれば重症度別に長期管理が必要なことを説明する（経過観察の目安は発症後1・2・6か月、1年、5年。主治医の指示を優先）', /フォロー|経過観察|外来|受診|長期|1か月|6か月|1年|5年/]]),
      cpk211('kawasaki-med-safety', /アスピリン|グロブリン|IVIG|ベニロン/, 'IVIG・アスピリン治療後の服薬安全と予防接種', ['日本小児循環器学会 川崎病急性期治療のガイドライン2020年改訂版 S1.18-S1.20', '日本小児科学会「ワクチン接種に注意が必要な場合」2025'],
        'アスピリン・大量IVIGを実際に受けた小児に使う。生ワクチンの延期期間は製剤・量・ワクチンの種類・最新の接種指針で確認し、すべてのワクチンを一律6か月延期する規則にはしない',
        [['鼻出血・歯肉出血・紫斑・黒色便・腹痛・嘔吐、肝機能、発熱時の感染症状、予防接種歴', /出血|紫斑|黒色便|腹痛|嘔吐|肝機能|発熱|感染|予防接種/]],
        [['処方量・期間を確認し、自己中断や市販の解熱鎮痛薬の追加を避けるよう医師・薬剤師と調整する。予防接種歴を退院支援に組み込む', /処方|期間|自己中断|解熱鎮痛|薬剤師|予防接種|退院/]],
        [['インフルエンザ・水痘が疑われるときは早く受診してアスピリンを続けてよいか医師に確認する。大量IVIG後の生ワクチンの時期は、接種医へ治療歴を必ず伝える', /インフルエンザ|水痘|受診|アスピリン|生ワクチン|接種|治療歴/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_211);
    // v.212: 術後経過・周産期・発達段階・慢性疾患と生活の両立（一般的な看護知識。出典の版・頁は未確認。診断・治療適応を決めるものではない）
    const CPK_META212 = { edition: '2026-10-29 知識取り込み（版・頁未確認）', checked: '2026-10-29', next: '2027-10' };
    const cpk212 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source: [...source, '出典の版・頁は未確認'], scope, ...CPK_META212, op, tp, ep });
    const CPK_ROWS_212 = [
      cpk212('postop-gi-course', /胃(?:切除|全摘)|幽門側|大腸切除|結腸切除|直腸切除|肝切除|膵(?:頭十二指腸|切除)|消化管手術/, '消化器手術後の経過（時期別の観察）', ['日本外科学会・各術式の周術期管理の一般的な成書', 'ERAS Society ガイドライン'],
        '消化器の大きな手術後に使う。時期は目安で、術式・併存症・ERASの有無で変わる。縫合不全は胃切除で術後4〜5日以降、大腸・肝膵手術で5〜7日頃に出やすい。腸管麻痺・イレウスは術直後〜1週、術後肺炎は数日以内、静脈血栓は術中・術後の安静時にリスクがある。「何日目だから異常」と日数だけで判断しない。腹腔鏡など低侵襲手術では回復が早く観察の指標も異なる。小児・重い免疫不全・極端な肥満は個別評価。生活指導の細部は術式ごとに主治医の指示を優先する',
        [['術後の時期（術後何日目か）、バイタル、疼痛、腹部症状（腹痛・腹部膨満・嘔気）、排ガス・排便、ドレーン排液の量と性状、創部、呼吸音・痰・SpO2、下肢の腫脹・疼痛、離床の進み具合', /術後|バイタル|疼痛|腹痛|膨満|嘔気|排ガス|排便|ドレーン|排液|創部|呼吸音|痰|SpO2|下肢|離床/],
         ['発熱・頻脈・腹痛の増強・排液の混濁や便・胆汁様への変化は縫合不全などの徴候として早く報告する', /発熱|頻脈|腹痛|排液|混濁|縫合不全/]],
        [['早期離床と深呼吸・排痰で肺炎と深部静脈血栓を防ぐ、疼痛を和らげて動けるようにする、経口摂取は医師の指示で段階的に進めて腹部症状を確認する、ドレーン・創部・ストーマの管理、下肢挙上・弾性ストッキングなどの血栓予防', /離床|深呼吸|排痰|肺炎|血栓|疼痛|経口|摂取|ドレーン|創部/]],
        [['退院後に気をつける症状（発熱・腹痛・嘔吐・創部の発赤や排膿・排便の変化）と、受診の目安、食事・活動・入浴の再開の時期を医師の指示に沿って説明する。食事は原則制限なしで、ゆっくり噛み腹八分目、脂っこいものや繊維の多いものは術後しばらく控える。重労働・腹筋運動は避け、職場復帰は術後1〜3か月が目安。旅行はトイレの確認と診療情報の携帯、ストーマでは装具の予備を用意する', /症状|発熱|腹痛|嘔吐|創部|排便|受診|食事|活動|入浴/]]),
      cpk212('postop-dumping', /ダンピング|胃切除後症候群|胃全摘|幽門側胃切除/, '胃切除後の食事とダンピング症候群', ['日本胃癌学会 胃切除後障害の一般的な解説'],
        '胃切除後に使う。早期ダンピングは術後1〜4週目頃から食後すぐ〜30分ほど（めまい・冷汗）、後期ダンピングは食後2〜3時間ほどに出る目安。時期・症状は個人差が大きく、すべての患者に同じ制限を当てはめない',
        [['食後の症状（動悸・冷汗・めまい・腹痛・下痢・脱力）と出現時間、摂取量、体重の変化、血糖が下がるような症状', /動悸|冷汗|めまい|腹痛|下痢|脱力|摂取|体重|低血糖/]],
        [['少量を回数多くゆっくり食べる、食後しばらく横になる、水分は食事と時間をあける、一度に糖分の多いものをとらない', /少量|回数|ゆっくり|横|水分|糖分/]],
        [['症状が出たときの対処、食べ方の工夫、体重や栄養状態の確認、退院後も続ける理由を説明する', /症状|対処|食べ方|体重|栄養|説明/]]),
      cpk212('puerperal-course', /産褥|子宮復古|悪露|後陣痛|会陰(?:切開|裂傷|縫合)|分娩後/, '産褥期の正常な経過と逸脱の観察', ['産婦人科診療ガイドライン 産科編', '母性看護学の一般的な成書'],
        '正常な分娩後の産婦に使う。子宮復古は約6週で非妊時に近づく目安。悪露は赤色（1〜4日）→淡血色（5〜10日）→白色・黄褐色（約2〜4週）と移る目安で、後陣痛は産褥1〜3日目に経産婦・授乳時に強い。会陰創は約2週で表面が治癒する目安。乳房は産後3〜5日で初乳から成熟乳へ移る。排便は2〜3日以内の再開が目安。妊娠中の希釈性貧血は産褥期に正常化する。悪露は、量・臭い・凝血塊や発熱を併せて見る。帝王切開・合併症のある産婦は経過が異なり、一律には当てはめない。多胎、産褥高血圧・HELLP症候群なども別に扱う。父親・祖父母の育児参加や家事分担を促して家庭環境を整える（5睡眠・10コミュニケーション・14学び：母親役割の獲得）',
        [['子宮底の高さと硬さ、悪露の量・色・臭い・凝血塊、後陣痛、会陰創部の腫脹・疼痛・離開、バイタル、排尿・排便、乳房の状態、休息と睡眠', /子宮底|硬さ|悪露|臭い|凝血|後陣痛|会陰|創部|バイタル|排尿|排便|乳房|睡眠/],
         ['大量出血、子宮の弛緩、発熱、悪臭のある悪露は産後出血や感染の可能性として早く報告する', /出血|弛緩|発熱|悪臭|感染/]],
        [['子宮収縮を促す（授乳、排尿、必要時に子宮底の輪状マッサージ）、会陰の清潔と疼痛の緩和、貧血や疲労への配慮、休息の確保', /子宮収縮|授乳|排尿|マッサージ|会陰|清潔|疼痛|貧血|休息/]],
        [['悪露の経過、受診が必要な症状（出血の増加・発熱・強い腹痛）、授乳・育児と休息の調整、産後の過ごし方を説明する', /悪露|受診|出血|発熱|腹痛|授乳|育児|休息/]]),
      cpk212('newborn-early-course', /新生児|生理的体重減少|新生児黄疸|早期母子接触|母乳(?:育児|栄養)/, '新生児の早期経過（体重・黄疸・哺乳）', ['新生児学・母性看護学の一般的な成書', '日本新生児成育医学会の診療指針'],
        '正常な経過の新生児に使う。生後数日で出生体重の約10%（文献により5〜10%）が減る生理的体重減少、体温・呼吸は24時間後に安定、初排尿・初排便は生後1〜2日以内、生理的黄疸のピークは2〜3日目という目安があり、それを超える減少・強い黄疸・哺乳不良は個別に評価する。早産・低出生体重児は基準が異なる',
        [['体重の推移（出生体重からの減少率）、哺乳の回数・量・吸着、排尿・排便の回数、黄疸の出現時期と程度、体温、呼吸、活気、皮膚の状態', /体重|減少|哺乳|吸着|排尿|排便|黄疸|体温|呼吸|活気|皮膚/]],
        [['授乳を支える（早期接触、頻回授乳、吸着の確認）、保温、臍の清潔、母子が一緒に過ごせるよう調整する', /授乳|接触|吸着|保温|臍|清潔|母子/]],
        [['授乳のしかた、体重減少が正常な範囲にあること、黄疸や哺乳不良のときの受診の目安を家族に説明する', /授乳|体重|黄疸|哺乳|受診/]]),
      cpk212('postpartum-mental', /産後うつ|マタニティブルー|EPDS|エジンバラ|産後の(?:不安|気分|抑うつ)|育児不安/, '産後の気分・不安のスクリーニングと支援', ['エジンバラ産後うつ病自己評価票（EPDS）の一般的な利用法', '産婦人科診療ガイドライン 産科編'],
        '産後の産婦に使う。産後3〜10日頃のマタニティブルーは一過性が多く、2週間以上続く抑うつ・不安・睡眠障害は産後うつを疑い受診につなぐ。点数だけで診断せず、結果は医師・助産師・保健師と共有する。自傷や死にたい気持ちの言葉があれば同日に医師へ報告する',
        [['気分の落ち込み、涙もろさ、不安、イライラ、睡眠（赤ちゃんが寝ていても眠れないか）、食欲、育児への自信、家族の支援、EPDSなどの質問票の結果', /気分|落ち込み|涙|不安|イライラ|睡眠|食欲|育児|自信|支援|EPDS/]],
        [['気持ちを否定せずに聞く、休息と睡眠を確保できるよう家族と調整する、地域の産後ケア・保健師につなぐ、必要時に医師へ相談する', /聞く|休息|睡眠|家族|産後ケア|保健師|相談/]],
        [['気分の波は産後によくあること、つらさが続くときは我慢せず相談してよいこと、相談先を伝える', /気分|産後|つらさ|相談/]]),
      cpk212('development-stage', /乳児期|幼児期|学童期|思春期|青年期|成人期|老年期|発達段階|発達課題/, '年齢帯ごとの発達段階と看護の視点', ['エリクソンの発達段階論', '小児看護学・老年看護学の一般的な成書'],
        '年齢帯の目安に基づく一般的な視点。新生児は呼吸・哺乳・排泄の安定と抱っこ・母乳、乳児（0〜1歳）は信頼感の形成・離乳食・運動発達・安全環境、幼児（1〜6歳）は言葉・模倣遊び・トイレとセルフケアの自立・叱らず褒める関わり、学童（6〜12歳）はルール理解と自尊感情・生活習慣の健康教育、思春期（12〜18歳）は身体像の変化・自我の確立・仲間関係・慢性疾患の自己管理、成人期は就労・育児を病気があってもできる範囲で続ける支援、高齢期は転倒・ADL維持・生活の質。思春期の自己管理は「手技の習熟・目的の理解・結果の解釈・行動の判断・生活での実行・援助の要請」の6段階に分けて見る（糖尿病は血糖自己測定、てんかんは発作の前兆の把握）。幼児の遊びは13（余暇）と14（学び）に、成人・高齢者は9（安全）・5（睡眠）に関わる。個人差が大きく、年齢だけで発達の遅れや異常を判断しない。小児の検査値・バイタル・薬の量は年齢別の基準で見る',
        [['年齢と発達段階に合う生活（睡眠・食事・遊び・学習・仕事）、セルフケアの力、できることとできないこと、家族や周囲の支え、発達の遅れを疑う所見', /年齢|発達|睡眠|食事|遊び|学習|仕事|セルフケア|家族|支え/]],
        [['発達段階に合った関わり方を選ぶ（乳幼児は家族と一緒に・遊びで、学童は理由を説明して参加を促す、思春期は本人の意思を尊重して自己管理を一緒に進める、高齢者は残っている力を生かす）', /発達|家族|遊び|説明|参加|思春期|意思|自己管理|高齢|力/]],
        [['年齢に合わせた言葉と方法で説明し、本人と家族の双方に確認する', /年齢|言葉|説明|本人|家族/]]),
      cpk212('chronic-life-balance', /NYHA|慢性心不全|COPD|慢性閉塞性|気管支喘息|慢性腎臓病|CKD|透析|てんかん|介護負担|Zarit/, '慢性疾患と生活の両立（セルフマネジメント）', ['各疾患の診療ガイドラインの一般的な内容', 'Zarit介護負担尺度（日本語版）'],
        '長く付き合う病気の人に使う。運動は原則禁止ではなく安全な範囲で続ける。心不全はNYHA分類で運動許容度を見てリハビリを導入、糖尿病は血糖モニタリング下で歩行などを行い低血糖を管理、COPD・喘息は呼吸リハビリと誘因（花粉・ペットなど）の回避、腎不全・透析は透析日程と水分・塩分、CKDは蛋白制限食、てんかんは睡眠不足・飲酒などの誘因と飲み忘れの防止。就労・学業は主治医と相談して続け、旅行は病状の安定を確認し薬・手帳・診療情報を携帯する。小児の慢性疾患は母親への依存が強くなりやすく、段階的な自立教育が要る。家族は援助役から本人への役割移行を促す。NYHA分類などの重症度分類は疾患ごとに基準が違い、疾患をまたいで読み替えない。数値の目標・制限（塩分・水分・運動）は医師の指示を優先し、一律に当てはめない。介護者の負担も評価の対象に含める',
        [['症状と日常生活への影響（息切れ・疲れ・発作の頻度など）、重症度の分類、服薬・自己測定・食事・運動・受診の続けられ方、仕事や学校や家庭の役割、家族や介護者の負担', /症状|息切れ|疲|発作|重症度|NYHA|服薬|測定|食事|運動|受診|仕事|学校|役割|家族|介護/]],
        [['本人の生活に合わせた目標を一緒に決める、症状が悪くなる前の兆候（体重増加・息切れの増加など）に気づけるようにする、負担になりすぎない方法を探す、介護者への支援につなぐ', /目標|兆候|体重|息切れ|負担|介護者|支援/]],
        [['病気とうまく付き合うための毎日のこと（服薬・測定・食事・運動）、悪化の兆候と受診の目安、使える社会資源を本人と家族に説明する', /服薬|測定|食事|運動|悪化|受診|社会資源|説明/]])
      ,cpk212('lab-reference-scope', /基準(?:値|範囲)|共用基準|検査値の(?:変動|解釈)/, '検査値の基準範囲の使い方（年齢・性別・病態・薬剤）', ['日本臨床検査標準協議会（JCCLS）共用基準範囲', '各施設の検査基準値'],
        '成人の一般的な基準範囲で、小児・新生児・妊婦・高齢者には当てはめず、それぞれの基準で見る。Hb・RBC・ALT・クレアチニンは男女で基準が違う。施設・機器で基準が異なり、重症度の閾値は基準範囲より広い。治療目標値（HbA1c<7%など）は一般の基準範囲と別。検査値は患者の基本的欲求そのものではなく判断材料なので、関連する欲求の通常のタグ（例：肝酵素→2、尿→3）で扱い、検査値だけで欲求の充足・未充足を決めない',
        [['検査値の単位・性別・年齢・施設基準との比較、経時変化、変動させる薬剤（ステロイドで血糖↑、利尿薬でK↓、ワルファリンでPT-INR↑など）や病態（糖尿病、腎不全でCre・BUN↑、肝疾患でAST・ALT↑、炎症でWBC・CRP↑）', /単位|性別|年齢|基準|経時|薬|ステロイド|利尿|ワルファリン|糖尿|腎|肝|炎症/]],
        [['異常値は医療者へ連携し、食事・薬剤・脱水など変動要因を確認して調整する', /異常|連携|食事|薬|脱水|変動/]],
        [['検査値が示す意味と、治療目標値に近づいているかを本人にわかる言葉で伝える', /検査値|意味|目標/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_212);

    // v.179: rows from the app-wide knowledge research (2026-10). General conditions only; sources with unconfirmed pages are marked 頁未確認. Doctor-ordered actions stay 「指示に従う」.
    const CPK_ROWS_RESEARCH = [
      cp100('mi', /心筋梗塞|急性冠症候群|ACS/, '急性冠症候群（心筋梗塞）', ['日本循環器学会「急性冠症候群ガイドライン」（頁未確認）'], '成人の急性冠症候群。非心原性の胸痛には使わない。高齢者・糖尿病・女性では胸痛がないこともあり、胸痛なしを否定の根拠にしない',
        [['胸部症状、意識、血圧・脈拍・SpO2、心電図変化、冷汗、尿量、肺うっ血', /胸部|意識|血圧|脈拍|SpO2|心電図|冷汗|尿量|うっ血/]],
        [['急性期の安静度・モニタリング・処置を指示どおり確実に行い、不安を和らげる', /安静|モニタ|処置|不安|指示/]],
        [['服薬、禁煙、再発の徴候、危険因子の管理', /服薬|禁煙|再発|徴候|危険因子/]]),
      cp100('angina', /狭心症/, '狭心症', ['日本循環器学会 虚血性心疾患関連ガイドライン（頁未確認）'], '狭心症。新規・増悪・安静時に続く痛みは慢性安定狭心症の扱いにせず急性冠症候群の評価へ分ける',
        [['誘因、持続時間、安静との関係、呼吸・循環、心電図、処方薬の使用状況', /誘因|持続|安静|呼吸|循環|心電図|処方/]],
        [['症状時は活動を中止して安全を確保し、処方された発作時の治療に対応する', /活動|中止|安全|発作|処方/]],
        [['発作時の行動、増悪のパターン、服薬と危険因子の管理', /発作|増悪|服薬|危険因子/]]),
      cp100('af', /心房細動/, '心房細動', ['日本循環器学会 不整脈関連ガイドライン（頁未確認）'], '心房細動。洞性不整脈など他の不整脈には使わない。抗凝固の適応は個別の評価による',
        [['脈拍数と不整、血圧、動悸などの症状、心不全の所見、神経症状、抗凝固薬と出血の徴候', /脈拍|不整|血圧|動悸|心不全|神経|抗凝固|出血/]],
        [['転倒と出血を防ぎ、循環の状態に応じて活動を支える', /転倒|出血|循環|活動/]],
        [['服薬を続けること、脳卒中や出血の警告症状', /服薬|脳卒中|出血|警告/]]),
      cp100('aortic-dissection', /大動脈解離/, '大動脈解離', ['日本循環器学会 大動脈疾患関連ガイドライン（頁未確認）'], '大動脈解離。慢性期・術後の安定期には急性期の安静を固定して使わない',
        [['突然の胸背部痛、左右の血圧・脈拍差、意識・神経症状、末梢循環、尿量', /胸背部|血圧|脈拍|左右|意識|神経|末梢|尿量/]],
        [['急性期は不要な負荷を避け、迅速な処置・搬送・モニタリングを支える', /負荷|処置|搬送|モニタ/]],
        [['慢性期の血圧管理と再受診の徴候', /血圧|再受診|徴候/]]),
      cp100('pad', /閉塞性動脈硬化|末梢動脈疾患|間欠性跛行/, '下肢閉塞性動脈硬化症（末梢動脈疾患）', ['日本循環器学会 末梢動脈疾患ガイドライン2022（頁未確認）'], '下肢の動脈の慢性虚血。静脈性浮腫や神経障害性の痛みとは区別する',
        [['皮膚の色・温度、痛み、歩ける距離、創傷、末梢循環、喫煙', /皮膚|温度|疼痛|歩行|創|末梢|喫煙/]],
        [['足を保護し、処方された運動や創の管理を支える', /足|保護|運動|創/]],
        [['禁煙、足の観察（フットチェック）、創や安静時の痛みの早期相談', /禁煙|フットチェック|創|相談/]]),
      cp100('dvt', /深部静脈血栓|DVT|肺血栓塞栓|肺塞栓/, '深部静脈血栓症', ['日本循環器学会「肺血栓塞栓症・深部静脈血栓症・肺高血圧症に関するガイドライン」2025年改訂版（頁未確認）'], '下肢の腫れだけで血栓と断定しない。心不全・蜂窩織炎・リンパ浮腫なども考える',
        [['左右差のある腫れ・痛み・皮膚の所見、呼吸困難、胸痛、SpO2、抗凝固薬と出血', /腫|疼痛|皮膚|呼吸|胸痛|SpO2|抗凝固|出血/]],
        [['指示された離床・弾性ストッキング・抗凝固の管理を安全に支える', /離床|弾性|抗凝固|指示/]],
        [['呼吸困難・胸痛などの緊急の徴候、服薬と出血の徴候', /呼吸困難|胸痛|緊急|服薬|出血/]]),
      cp100('asthma-adult', /(?<!小児)(?<!小児気管支)(?:気管支)?喘息/, '気管支喘息（成人）', ['日本アレルギー学会『喘息予防・管理ガイドライン2024』（頁未確認）'], '成人の喘息。COPD・心不全・過換気による息苦しさには自動で使わない。重い増悪は緊急の評価に切り替える',
        [['息苦しさ、会話できるか、呼吸数、SpO2、喘鳴、誘因、吸入の手技', /息苦|会話|呼吸数|SpO2|喘鳴|誘因|吸入/]],
        [['呼吸しやすい姿勢を整え、処方された発作時の治療を支える', /姿勢|発作|処方/]],
        [['吸入の手技、きちんと続けること、増悪時の行動計画', /吸入|手技|増悪|行動/]]),
      cp100('lung-cancer', /肺がん|肺癌/, '肺がん', ['日本肺癌学会『肺癌診療ガイドライン2025年版』（頁未確認）'], '成人の肺がん。小児の腫瘍には使わない。薬物療法・放射線では治療ごとの観察を足す',
        [['呼吸の症状、痛み、栄養、全身状態（PS）、治療の副作用、心理面と意思決定', /呼吸|疼痛|栄養|PS|副作用|心理|意思決定/]],
        [['症状を和らげ、活動と栄養を支え、治療ごとの副作用に対応する', /症状|活動|栄養|副作用/]],
        [['発熱や呼吸の悪化など報告の目安、治療計画の理解', /発熱|呼吸|報告|治療計画/]]),
      cp100('pneumothorax', /気胸/, '気胸', ['日本呼吸器学会 呼吸器疾患情報（頁未確認）'], '自然気胸・外傷性・術後で管理が異なる',
        [['突然の胸痛、呼吸状態、SpO2、血圧、左右の呼吸音、皮下気腫、胸腔ドレーンの排気と接続', /胸痛|呼吸|SpO2|血圧|呼吸音|皮下気腫|ドレーン/]],
        [['安静度とドレーンの管理を指示どおり安全に保つ', /安静|ドレーン|指示/]],
        [['再発の徴候と受診の行動', /再発|徴候|受診/]]),
      cp100('tb', /結核/, '肺結核', ['日本呼吸器学会 結核関連資料・結核研究所情報（頁未確認）'], '結核の既往だけで感染性があるとは判定しない。感染性は今の病態と検査で決める',
        [['咳・痰・発熱、栄養、服薬の状況、副作用、感染性の評価結果', /咳|痰|発熱|栄養|服薬|副作用|感染性/]],
        [['必要な空気感染対策を行い、服薬を支え、心理・社会面を支援する', /空気感染|服薬|心理|社会/]],
        [['治療を最後まで続けること、感染対策、副作用の相談', /治療|完遂|感染対策|副作用/]]),
      cp100('sas', /睡眠時無呼吸/, '睡眠時無呼吸症候群', ['日本呼吸器学会『睡眠時無呼吸症候群の診療ガイドライン2020』（頁未確認）'], '不眠・睡眠不足と同一にしない',
        [['いびき、無呼吸、日中の眠気、夜間の目覚め、CPAPの使用状況、運転など安全', /いびき|無呼吸|眠気|CPAP|運転/]],
        [['機器の装着と皮膚トラブル、睡眠環境を支える', /機器|装着|皮膚|睡眠環境/]],
        [['機器を続けること、強い眠気のときの事故の予防', /継続|眠気|事故/]]),
      cp100('gastric-cancer', /胃がん|胃癌|胃全摘|胃切除/, '胃がん', ['国立がん研究センターがん情報サービス「胃がん」'], '胃全摘・部分切除・内視鏡治療で課題が異なる',
        [['食事の量、体重、嘔吐、便の色、Hb、術後の症状、治療の副作用', /摂取|体重|嘔吐|便|Hb|術後|副作用/]],
        [['個別の栄養指示（少量分割など）、術後の離床と痛みの管理を支える', /栄養|分割|離床|疼痛/]],
        [['食事の調整、体重の変化、出血や通過障害の徴候', /食事|体重|出血|通過障害/]]),
      cp100('cirrhosis', /肝硬変/, '肝硬変', ['日本肝臓学会・日本消化器病学会『肝硬変診療ガイドライン2020 改訂第3版』（頁未確認）'], '代償期と非代償期で優先度が大きく異なる',
        [['体重、腹囲、浮腫、尿量、意識・見当識、便、出血、Alb・PT・Na・腎機能', /体重|腹囲|浮腫|尿量|意識|見当識|便|出血|Alb|PT|Na|腎機能/]],
        [['指示された栄養・水分の管理、転倒と出血の予防、皮膚のケア', /栄養|水分|転倒|出血|皮膚/]],
        [['増悪の徴候、薬と受診を続けること', /増悪|徴候|服薬|受診/]]),
      cp100('hcc', /肝がん|肝細胞癌|肝細胞がん|肝癌/, '肝細胞がん', ['日本肝臓学会『肝細胞癌診療ガイドライン2025年版』（頁未確認）'], '転移性の肝腫瘍には肝細胞がんの治療の流れを使わない。背景の肝疾患と肝予備能をあわせて見る',
        [['肝機能、腹水、栄養、痛み、治療部位と副作用、意識', /肝機能|腹水|栄養|疼痛|副作用|意識/]],
        [['治療ごとの安静、穿刺部の管理、栄養を支える', /安静|穿刺|栄養/]],
        [['肝疾患の管理と再発のフォロー', /肝疾患|再発|フォロー/]]),
      cp100('cholelithiasis', /胆石|胆嚢炎|胆管炎/, '胆石症', ['日本消化器病学会『胆石症診療ガイドライン2021』（頁未確認）'], '症状のない胆石には急性胆嚢炎の扱いをしない',
        [['痛み、発熱、黄疸、吐き気、便と尿の色、炎症の所見', /疼痛|発熱|黄疸|嘔気|便|尿|炎症/]],
        [['急性期は指示された絶食・輸液・処置を支え、痛みを和らげる', /絶食|輸液|処置|疼痛/]],
        [['再発の徴候、退院後の食生活は個別の指示に従うこと', /再発|徴候|食生活/]]),
      cp100('pancreatitis', /急性膵炎/, '急性膵炎', ['日本消化器病学会等の膵炎診療ガイドライン（版・頁未確認）'], '慢性膵炎には急性期の扱いを固定して使わない',
        [['痛み、循環・呼吸、尿量、腹部症状、水分出納、炎症・腎機能・電解質', /疼痛|循環|呼吸|尿量|腹部|水分|炎症|腎機能|電解質/]],
        [['輸液などの指示の実施、安全な鎮痛と体位、重症化の監視', /輸液|鎮痛|体位|重症/]],
        [['原因に応じた再発予防は退院時に個別に説明する', /再発予防|原因|退院/]]),
      cp100('ibd', /潰瘍性大腸炎|クローン病|炎症性腸疾患/, '炎症性腸疾患（潰瘍性大腸炎・クローン病）', ['難病情報センター「潰瘍性大腸炎」「クローン病」（頁未確認）'], '感染性腸炎を除かずに、炎症性腸疾患の再燃と決めない。潰瘍性大腸炎とクローン病で病変の広がりと合併症が異なる',
        [['便の回数と血便、腹痛、体温、体重、栄養、水分、Hb・CRP、薬の副作用', /便|血便|腹痛|体温|体重|栄養|水分|Hb|CRP|副作用/]],
        [['排泄しやすい環境、皮膚のケア、栄養と休息を支える', /排泄|皮膚|栄養|休息/]],
        [['再燃の徴候、服薬、感染症との区別を含む受診の目安', /再燃|服薬|感染|受診/]]),
      cp100('ileus', /イレウス|腸閉塞/, 'イレウス（腸閉塞）', ['日本消化器病学会 消化器疾患教育資料（頁未確認）'], '便秘だけをイレウスと判定しない',
        [['痛みの性質、腹部膨満、嘔吐、排便・排ガス、腸蠕動、循環、尿量', /疼痛|膨満|嘔吐|排便|排ガス|蠕動|循環|尿量/]],
        [['誤嚥を防ぎ、指示された減圧・絶食・輸液を管理する', /誤嚥|減圧|絶食|輸液/]],
        [['術後・癒着性の再発の徴候', /再発|徴候/]]),
      cp100('appendicitis', /虫垂炎/, '虫垂炎', ['日本消化器病学会 消化器疾患教育資料（頁未確認）'], '右下腹部痛だけでは診断しない。婦人科・泌尿器の疾患も考える',
        [['腹痛の部位と変化、発熱、吐き気、腹膜刺激の所見、循環', /腹痛|発熱|嘔気|腹膜|循環/]],
        [['急性腹症として指示された絶食・輸液・手術準備を支える', /絶食|輸液|手術|準備/]],
        [['術後の創・発熱・腹痛の悪化の報告', /創|発熱|腹痛|報告/]]),
      cp100('hyperthyroid', /甲状腺機能亢進|バセドウ|Basedow/, '甲状腺機能亢進症', ['日本内分泌学会・日本甲状腺学会 Basedow病関連情報（頁未確認）'], 'TSHの低値だけで原発性の甲状腺機能亢進症と断定しない',
        [['体温、脈拍、体重、食欲、発汗、睡眠、精神状態、薬の副作用', /体温|脈拍|体重|食欲|発汗|睡眠|精神|副作用/]],
        [['休息、環境の温度、栄養を支える', /休息|温度|栄養/]],
        [['服薬を続けること、発熱や咽頭痛など薬の有害事象の報告', /服薬|発熱|咽頭痛|報告/]]),
      cp100('hypothyroid', /甲状腺機能低下|橋本病/, '甲状腺機能低下症', ['日本内分泌学会「甲状腺機能低下症」患者向け情報（頁未確認）'], '中枢性ではTSHの解釈が異なる。妊娠・小児は別の基準で評価する',
        [['体温、脈拍、体重、浮腫、便通、活動・認知、TSH・FT4', /体温|脈拍|体重|浮腫|便通|認知|TSH|FT4/]],
        [['転倒の予防、保温、活動と休息の調整', /転倒|保温|活動|休息/]],
        [['服薬の方法と定期検査', /服薬|定期検査/]]),
      cp100('cushing', /クッシング/, 'クッシング症候群', ['日本内分泌学会 クッシング症候群情報（頁未確認）'], '肥満や糖尿病だけでは判定しない。薬剤性ではステロイドを自己判断で中止しない',
        [['血圧、血糖、体重、皮膚、感染、筋力と転倒、精神状態', /血圧|血糖|体重|皮膚|感染|筋力|転倒|精神/]],
        [['皮膚の損傷・感染・転倒を防ぐ', /皮膚|感染|転倒/]],
        [['薬剤性ではステロイドを自己判断で中止しないこと', /ステロイド|自己判断|中止/]]),
      cp100('gout', /痛風|高尿酸血症/, '痛風', ['『高尿酸血症・痛風の治療ガイドライン 第3版』2018（頁未確認）'], '症状のない高尿酸血症と痛風発作は同じではない。急な単関節炎では感染性関節炎も考える',
        [['痛みの部位、腫れ、歩行、尿酸値、腎機能、関連する薬や飲酒', /疼痛|腫脹|歩行|尿酸|腎機能|薬|飲酒/]],
        [['患部を保護し、安全な移動と処方薬の使用を支える', /患部|移動|処方/]],
        [['長期の尿酸管理と生活習慣の理解', /尿酸|生活習慣/]]),
      cp100('hemodialysis', /血液透析|維持透析|シャント/, '血液透析', ['日本透析医学会ガイドライン群（頁未確認）'], '腹膜透析とは管理が異なる。目標は残腎機能・心機能で個別にする',
        [['透析前後の体重、血圧、浮腫、呼吸、K、Hb、アクセスのスリル・感染・出血', /体重|血圧|浮腫|呼吸|K|Hb|スリル|感染|出血/]],
        [['アクセスを守り、処方された除水・食事・水分の管理を支える', /アクセス|シャント|除水|食事|水分/]],
        [['アクセスの観察、服薬・食事・水分、透析を休まないこと', /アクセス|服薬|食事|水分|透析/]]),
      cp100('nephrotic', /ネフローゼ/, 'ネフローゼ症候群', ['日本腎臓学会 ネフローゼ症候群診療ガイドライン（頁未確認）'], '成人と小児で原因・治療が異なる。心不全・肝硬変の浮腫とは原因が違う',
        [['体重、浮腫、尿量・尿蛋白、Alb、腎機能、血栓・感染の徴候（小児は毎日の体重、血圧、腹痛、ステロイドの副作用、成長）', /体重|浮腫|尿量|尿蛋白|Alb|腎機能|血栓|感染|血圧|成長/]],
        [['皮膚の保護、体液の管理、転倒・血栓の予防、感染予防、学校生活の支援', /皮膚|体液|転倒|血栓|感染|学校/]],
        [['薬物治療と感染の徴候、体重の変化、尿・体重・薬の管理', /薬|感染|体重|尿/]]),
      cp100('bph', /前立腺肥大/, '前立腺肥大症', ['日本泌尿器科学会 診療ガイドライン一覧（頁未確認）'], '排尿困難＝前立腺肥大と決めない。神経因性膀胱や前立腺がんも考える',
        [['排尿の回数、尿の勢い、残尿感、夜間頻尿、尿閉、血尿、薬による立ちくらみ', /排尿|尿勢|残尿|夜間|尿閉|血尿|立ちくらみ/]],
        [['排尿しやすい環境を整え、夜間の転倒を防ぐ', /排尿|環境|転倒/]],
        [['尿が出ない・発熱・血尿のときの相談', /尿閉|発熱|血尿|相談/]]),
      cp100('prostate-cancer', /前立腺がん|前立腺癌/, '前立腺がん', ['国立がん研究センターがん情報サービス「前立腺がん」'], '前立腺肥大症と同一にしない。症状のない早期では症状の有無で進行度を判定できない',
        [['排尿、痛み、骨の症状、治療の副作用、心理面と性機能への影響', /排尿|疼痛|骨|副作用|心理|性機能/]],
        [['排尿ケア、痛みと活動の支援', /排尿|疼痛|活動/]],
        [['治療の選択の理解、フォローを続けること', /治療|選択|フォロー/]]),
      cp100('bladder-cancer', /膀胱がん|膀胱癌/, '膀胱がん', ['国立がん研究センターがん情報サービス「膀胱がん」'], '血尿だけでは膀胱がんと断定しない',
        [['血尿、尿量、排尿時の痛み、閉塞、感染、術後の尿路・ストーマ', /血尿|尿量|排尿痛|閉塞|感染|ストーマ/]],
        [['尿路・ストーマのケア、出血と感染の観察', /尿路|ストーマ|出血|感染/]],
        [['再発のフォローと尿路の管理', /再発|フォロー|尿路/]]),
      cp100('sah', /くも膜下出血/, 'くも膜下出血', ['日本脳卒中学会『脳卒中治療ガイドライン2021〔改訂2025〕』（頁未確認）'], '術後の早期離床は状態と手順で行われるため、長期の絶対安静を固定しない',
        [['意識、瞳孔、神経症状、頭痛、嘔吐、血圧、呼吸', /意識|瞳孔|神経|頭痛|嘔吐|血圧|呼吸/]],
        [['急性期の処置・安静度・嚥下の安全を病期に合わせて行う', /処置|安静度|嚥下/]],
        [['安定後の再発予防とリハビリ', /再発予防|リハビリ/]]),
      cp100('epilepsy', /てんかん|痙攣発作|けいれん発作/, 'てんかん', ['日本てんかん学会「てんかんのガイドライン」（頁未確認）'], '失神・低血糖・熱性けいれんをてんかんと自動で判定しない',
        [['発作の開始時刻・持続・意識・左右差、呼吸と顔色、回復の過程、誘因と服薬', /発作|時刻|持続|意識|左右差|呼吸|顔色|誘因|服薬/]],
        [['危険物を除き、気道を妨げず安全を確保し、無理に抑えない', /危険物|気道|安全|抑/]],
        [['服薬、睡眠、発作の記録、長引く発作のときの個別の緊急計画', /服薬|睡眠|記録|緊急/]]),
      cp100('als', /筋萎縮性側索硬化|ALS/, '筋萎縮性側索硬化症（ALS）', ['日本神経学会『ALS診療ガイドライン2023』・難病情報センター（頁未確認）'], '進行の速さ・認知や行動の症状・呼吸補助の選択は個人差が大きい',
        [['呼吸、嚥下、体重、筋力、ADL、分泌物、意思伝達の手段、介護者の負担', /呼吸|嚥下|体重|筋力|ADL|分泌|意思伝達|介護/]],
        [['呼吸・嚥下・体位・意思伝達の支援を多職種で調整する', /呼吸|嚥下|体位|意思伝達|多職種/]],
        [['将来の支援機器や意思決定を、本人の価値観に沿って段階的に共有する', /支援機器|意思決定|価値観/]]),
      cp100('ms', /多発性硬化症|視神経脊髄炎/, '多発性硬化症', ['日本神経学会『多発性硬化症・視神経脊髄炎スペクトラム障害診療ガイドライン2023』（頁未確認）'], '視神経脊髄炎などは治療が異なるため一括にしない',
        [['神経症状の新しい出現と悪化、疲労、歩行、視覚、排尿、感染、治療の副作用', /神経|疲労|歩行|視覚|排尿|感染|副作用/]],
        [['疲労を考えた活動の配分、転倒と排泄の支援', /疲労|活動|転倒|排泄/]],
        [['再発の徴候と治療を続けること', /再発|治療/]]),
      cp100('bipolar', /双極性障害|双極症|躁状態|躁病/, '双極性障害（双極症）', ['日本精神神経学会関連 双極症診療ガイドライン2023（頁未確認）'], '躁期と抑うつ期に同じ介入を固定しない',
        [['睡眠、活動、食事、会話、衝動性、自傷他害のおそれ、服薬と副作用', /睡眠|活動|食事|会話|衝動|自傷|服薬|副作用/]],
        [['刺激を調整し、安全を確保し、規則的な生活を支える', /刺激|安全|規則/]],
        [['病相の早期のサイン、服薬、睡眠のリズム', /病相|サイン|服薬|睡眠/]]),
      cp100('eating-disorder', /摂食障害|摂食症|神経性やせ|神経性過食/, '摂食障害（摂食症）', ['日本精神神経学会誌 摂食障害に関する総説（頁未確認）'], '体重だけで重症度を判断しない。再栄養では医療の管理下で再栄養症候群のリスクを評価する',
        [['摂食行動、体重の推移、循環、電解質、脱水、自己誘発嘔吐、精神状態', /摂食|体重|循環|電解質|脱水|嘔吐|精神/]],
        [['非批判的な治療関係を保ち、栄養治療と身体管理をチームで行う', /治療関係|栄養|身体管理|チーム/]],
        [['身体のリスクと治療の目標を段階的に共有する', /リスク|目標|共有/]]),
      cp100('oa-knee', /変形性膝関節症|変形性関節症/, '変形性膝関節症', ['日本整形外科学会 患者向け整形外科シリーズ（頁未確認）'], '急性の炎症性関節炎・骨折・感染性関節炎は別に評価する',
        [['痛み、歩き方、可動域、ADL、転倒歴、補助具', /疼痛|歩|可動域|ADL|転倒|補助具/]],
        [['安全な移動、痛みと活動のバランス、指示された運動を支える', /移動|疼痛|運動/]],
        [['運動を続けること、補助具の安全な使い方', /運動|補助具/]]),
      cp100('ra', /関節リウマチ/, '関節リウマチ', ['日本リウマチ学会『関節リウマチ診療ガイドライン2024』（頁未確認）'], '変形性関節症とは病態も薬も異なる',
        [['痛みと腫れ、朝のこわばり、ADL、発熱・感染、薬の副作用', /疼痛|腫脹|こわばり|ADL|発熱|感染|副作用/]],
        [['関節の保護、活動と休息、補助具', /関節|活動|休息|補助具/]],
        [['服薬、感染の徴候、定期検査', /服薬|感染|検査/]]),
      cp100('lss', /脊柱管狭窄/, '脊柱管狭窄症', ['日本整形外科学会 患者向け「腰部脊柱管狭窄症」（頁未確認）'], '血管性の間欠跛行とは区別する',
        [['痛み、しびれ、歩ける距離、筋力、排尿・排便の変化', /疼痛|しびれ|歩行|筋力|排尿|排便/]],
        [['転倒の予防、補助具と休息の活用', /転倒|補助具|休息/]],
        [['急な筋力低下や膀胱直腸の障害は早く報告すること', /筋力低下|膀胱直腸|報告/]]),
      cp100('osteoporosis', /骨粗鬆症/, '骨粗鬆症', ['日本整形外科学会 患者向け骨粗鬆症情報（頁未確認）'], '骨密度だけで転倒のリスクを代わりに判断しない',
        [['骨折歴、転倒歴、姿勢、歩行、栄養、薬、環境', /骨折|転倒|姿勢|歩行|栄養|薬|環境/]],
        [['転倒を予防し、指示された運動・栄養・薬物療法を続けることを支える', /転倒|運動|栄養|薬/]],
        [['骨折の予防と治療を続けること', /骨折|予防|治療/]]),
      cp100('joint-replacement', /人工関節|人工股関節|人工膝関節|THA|TKA/, '人工関節置換術', ['日本整形外科学会 整形外科・リハビリテーション情報（頁未確認）'], '脱臼予防の肢位をすべての人工関節に一律にしない。手術のアプローチと医師・理学療法士の指示を優先する',
        [['痛み、創、発熱、末梢循環、下肢の腫れ、歩行、排泄', /疼痛|創|発熱|末梢循環|腫|歩行|排泄/]],
        [['術式ごとの禁忌の肢位と荷重の指示を確認し、早期リハビリを支える', /禁忌|肢位|荷重|リハビリ/]],
        [['創と感染、補助具、動作の制限', /創|感染|補助具|動作/]]),
      cp100('leukemia', /白血病/, '白血病', ['日本血液学会『造血器腫瘍診療ガイドライン 第4版（2026年版）』（頁未確認）'], '急性・慢性、骨髄性・リンパ性で治療とリスクが異なる',
        [['体温、感染の徴候、出血、Hb・好中球・血小板、口腔粘膜、栄養', /体温|感染|出血|Hb|好中球|血小板|口腔|栄養/]],
        [['感染と出血を防ぎ、口腔と皮膚のケアを行う', /感染|出血|口腔|皮膚/]],
        [['発熱や出血のときの行動', /発熱|出血|行動/]]),
      cp100('lymphoma', /悪性リンパ腫|リンパ腫/, '悪性リンパ腫', ['日本血液学会 造血器腫瘍診療ガイドライン（頁未確認）'], 'リンパ節の腫れだけで悪性リンパ腫と判断しない。診断には病理検査が必要',
        [['リンパ節、発熱、体重、痛み、血算、感染、治療の副作用', /リンパ節|発熱|体重|疼痛|血算|感染|副作用/]],
        [['感染を予防し、症状を和らげる', /感染|症状/]],
        [['発熱や治療の副作用の報告', /発熱|副作用|報告/]]),
      cp100('breast-cancer', /乳がん|乳癌/, '乳がん', ['国立がん研究センターがん情報サービス「乳がん」'], 'センチネルリンパ節生検のみと腋窩郭清では上肢の管理の程度が異なる',
        [['創、痛み、上肢の動き、腫れ、皮膚、薬の副作用、心理・性・就労', /創|疼痛|上肢|腫|皮膚|副作用|心理|就労/]],
        [['術後の運動、創と皮膚のケア、意思決定の支援', /運動|創|皮膚|意思決定/]],
        [['再診と症状の報告、治療を続けること', /再診|報告|治療/]]),
      cp100('palliative', /緩和ケア|終末期|ターミナル/, '緩和ケア', ['国立がん研究センターがん情報サービス「緩和ケア」'], 'がんに限らず、治癒をめざす治療をやめた後だけのものでもない',
        [['痛み、呼吸困難、吐き気、便秘、不眠、不安、せん妄、家族の負担、本人の価値観', /疼痛|呼吸困難|嘔気|便秘|不眠|不安|せん妄|家族|価値観/]],
        [['症状を和らげ、意思決定と家族のケアを支える', /症状|意思決定|家族/]],
        [['利用できる支援・薬・相談窓口', /支援|薬|相談/]]),
      cp100('chemo', /化学療法|抗がん薬|抗癌剤|抗がん剤/, '化学療法（抗がん薬治療）', ['国立がん研究センター 集学的治療情報（頁未確認）'], '「化学療法」という語だけで副作用を決めない。薬ごとの毒性を分け、免疫チェックポイント阻害薬では免疫関連の副作用を足す',
        [['血算、発熱、出血、吐き気、便通、口腔、皮膚、臓器別の検査、投与部位', /血算|発熱|出血|嘔気|便通|口腔|皮膚|臓器|投与部位/]],
        [['感染・粘膜・栄養・排泄・血管外漏出の対策', /感染|粘膜|栄養|排泄|漏出/]],
        [['薬ごとに、いつ・何を報告するか', /報告|発熱|副作用/]]),
      cp100('radiation', /放射線療法|放射線治療|照射/, '放射線療法', ['国立がん研究センターがん情報サービス「放射線治療と副作用」'], '副作用は全身共通にせず、照射の部位ごとに分ける',
        [['照射野の皮膚、粘膜、嚥下、排便・排尿、疲労を部位ごとに', /照射|皮膚|粘膜|嚥下|排便|排尿|疲労/]],
        [['皮膚と粘膜を保護し、栄養と休息を支える', /皮膚|粘膜|栄養|休息/]],
        [['照射部位に刺激のある製品を自己判断で使わず、施設の指示に従うこと', /刺激|自己判断|指示/]]),
      cp100('sepsis', /敗血症/, '敗血症', ['日本版敗血症診療ガイドライン2024（J-SSCG 2024）（頁未確認）'], '「発熱あり＝敗血症」「発熱なし＝敗血症なし」としない。高齢者・免疫抑制では発熱が目立たないことがある',
        [['体温だけでなく意識、呼吸数、SpO2、血圧、脈拍、尿量、末梢循環、指示された乳酸などの検査', /意識|呼吸数|SpO2|血圧|脈拍|尿量|末梢|乳酸/]],
        [['迅速に報告し、培養・抗菌薬・輸液などの実施を支える', /報告|培養|抗菌薬|輸液/]],
        [['退院後の感染と再増悪の徴候', /感染|再増悪|徴候/]]),
      cp100('ctd', /膠原病|全身性エリテマトーデス|SLE|強皮症|多発性筋炎|皮膚筋炎/, '膠原病（全身性エリテマトーデスなど）', ['日本リウマチ学会ガイドライン一覧・難病情報センター（頁未確認）'], '膠原病という診断名だけで共通の看護問題を自動で付けない。臓器の病変がなければ腎炎などを付けない',
        [['疾患に固有の臓器症状、感染、薬の副作用（発熱、皮膚・関節、尿、浮腫、血圧、神経症状、血算・腎機能）', /臓器|感染|副作用|発熱|皮膚|関節|尿|浮腫|血圧|神経/]],
        [['日光対策、疲労と活動の調整、感染の予防、疼痛と皮膚のケア', /日光|疲労|活動|感染|疼痛|皮膚/]],
        [['再燃と感染の見分け方、服薬を続けること', /再燃|感染|服薬/]]),
      cp100('zoster', /帯状疱疹/, '帯状疱疹', ['日本皮膚科学会 帯状疱疹診療ガイドライン2025（頁未確認）'], '限局性と播種性、免疫が正常な人と不全の人で感染対策を同じにしない',
        [['痛み、皮疹の範囲、眼・耳の周りの病変、発熱、免疫抑制の状態', /疼痛|皮疹|眼|耳|発熱|免疫/]],
        [['皮膚を保護し、痛みを和らげ、病変の範囲に応じた感染対策を行う', /皮膚|疼痛|感染対策/]],
        [['眼の症状や広がりが出たときの早期の相談', /眼|広が|相談/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_RESEARCH);
    // v.180: more rows from the same research (paediatric, perinatal, skin, symptoms). General conditions only; sources with unconfirmed pages are marked 頁未確認. Doctor-ordered actions stay 「指示に従う」.
    const CPK_ROWS_RESEARCH_2 = [
      cp100('congenital-heart', /先天性心疾患/, '先天性心疾患', ['日本小児科学会・小児循環器領域の診療資料（頁未確認）'], '正常な成人のSpO2の目標を、複雑な先天性心疾患すべてに機械的に当てはめない',
        [['SpO2の本人の基準、呼吸、哺乳の時間と量、体重の増え方、発汗、浮腫、疲労', /SpO2|呼吸|哺乳|体重|発汗|浮腫|疲労/]],
        [['少ない負荷で栄養を確保し、休息と術後管理を支える', /栄養|休息|術後/]],
        [['家族へ疾患ごとの警告の徴候を伝えること', /家族|警告|徴候/]]),
      cp100('febrile-seizure', /熱性けいれん|熱性発作/, '熱性けいれん（熱性発作）', ['日本小児神経学会『熱性けいれん（熱性発作）診療ガイドライン2023』（頁未確認）'], '熱のないけいれん・てんかん・中枢神経の感染と同一にしない',
        [['けいれんの開始と持続の時間、全身性か局在性か、呼吸と顔色、意識の回復、発熱の原因', /開始|持続|全身|局在|呼吸|顔色|意識|発熱/]],
        [['安全を確保し、気道を妨げない体位にし、口の中に物を入れない', /安全|気道|体位|口/]],
        [['再発時の時間の計り方と、個別の救急の目安', /再発|時間|救急/]]),
      cp100('kawasaki', /川崎病/, '川崎病', ['日本小児科学会 川崎病診断の手引き改訂情報・日本小児循環器学会「川崎病急性期治療ガイドライン2020」（頁未確認）'], '「疑い」「確定」「鑑別（敗血症・リウマチ熱・スティーブンス・ジョンソン症候群・白血病など）」を分けて扱う。発熱だけで川崎病としない。小児の基準で見る',
        [['発熱の日数と熱型、発疹・眼球結膜充血・口唇や口腔の所見・頸部リンパ節・手足の変化（浮腫・落屑）の出現と消失', /発熱|発疹|結膜|口唇|口腔|リンパ節|落屑|浮腫|手足|四肢/],
         ['脈拍、心雑音、顔色・活気、心エコーの冠動脈の所見（心臓の評価が治療方針に関わる）', /脈拍|心雑音|心エコー|冠動脈|循環|顔色/],
         ['水分・食事の摂取量、口腔の痛み、尿量・尿の回数、体重（脱水の評価）', /水分|摂取|口腔|尿量|体重|脱水|輸液/],
         ['掻痒の程度、夜間の入眠・中途覚醒、機嫌（かゆみによる睡眠の妨げ）', /掻痒|かゆ|睡眠|熟睡|機嫌|眠れ/],
         ['γ-グロブリン投与中・投与後の反応（悪寒・発熱・発疹・頭痛・呼吸の変化）と、投与後の解熱・炎症所見の推移', /グロブリン|投与|解熱|悪寒|頭痛|CRP|炎症/],
         ['アスピリン内服中の出血傾向（鼻出血・皮下出血・黒色便）と胃痛、服薬の確実さ', /アスピリン|出血|黒色便|胃痛|内服|服薬/],
         ['家族（特に母親）の不安の表出、きょうだいの世話の状況と、年齢に合った遊び・関わりの様子', /不安|家族|母親|きょうだい|弟|遊び|関わり/]],
        [['熱による不快（保冷・衣類の調整）と、口腔内の痛みに合う食事・水分の形を本人と一緒に選び、摂取を支える', /保冷|衣類|口腔|水分|食事|摂取|選/],
         ['かゆみを和らげ（爪を短く切る・皮膚を清潔に保つ・冷やす）、眠りやすい環境を整える', /かゆ|爪|皮膚|清潔|冷や|眠り|環境/],
         ['安静が必要な間も、本人の好きな遊び（絵・ぬり絵など）を取り入れ、年齢に合った説明で不安を和らげる', /安静|遊び|絵|説明|不安/]],
        [['心臓の評価（心エコーなど）が続くこと、退院後の外来受診の時期を家族と共有する', /心エコー|外来|受診|退院|フォロー|循環器/],
         ['アスピリン内服中の出血や胃痛の見かた、水痘・インフルエンザなど感染時はすぐ相談すること、γ-グロブリン投与後の予防接種の時期は医師と相談すること', /アスピリン|出血|胃痛|水痘|インフルエンザ|予防接種|相談/],
         ['家族の不安を聞き、病気の経過と見通しを医師の説明と合わせて整理して伝える', /不安|経過|見通し|説明/]]),
      cp100('puerperium', /産褥|褥婦|分娩後/, '産褥', ['『産婦人科診療ガイドライン―産科編2023』（頁未確認）'], '経腟分娩と帝王切開、合併症の有無で項目が異なる',
        [['出血と悪露、子宮復古、体温、創、排尿、乳房、下肢の症状、睡眠と気分', /出血|悪露|子宮|体温|創|排尿|乳房|下肢|睡眠|気分/]],
        [['休息、痛み、授乳と育児、離床を支える', /休息|疼痛|授乳|育児|離床/]],
        [['大量出血・発熱・呼吸困難・強い精神症状などの相談の目安', /出血|発熱|呼吸困難|精神|相談/]]),
      cp100('cesarean', /帝王切開/, '帝王切開', ['『産婦人科診療ガイドライン―産科編2023』（頁未確認）'], '麻酔の方法・緊急か予定か・合併症で観察項目を足す',
        [['出血、子宮復古、創、痛み、呼吸、下肢、排尿、授乳と育児', /出血|子宮|創|疼痛|呼吸|下肢|排尿|授乳|育児/]],
        [['痛みを調整し、安全な離床と育児を支える', /疼痛|離床|育児/]],
        [['創の感染・出血・静脈血栓の徴候', /創|感染|出血|血栓/]]),
      cp100('threatened-preterm', /切迫早産/, '切迫早産', ['『産婦人科診療ガイドライン―産科編2023』（頁未確認）'], '一律の長期の絶対安静をWebサイトから指示しない',
        [['子宮収縮、出血、破水の疑い、痛み、体温、胎児の状態、心理', /収縮|出血|破水|疼痛|体温|胎児|心理/]],
        [['指示された安静度と治療を守り、安全と心理を支える', /安静|治療|安全|心理/]],
        [['破水・出血・収縮の増加などの報告', /破水|出血|収縮|報告/]]),
      cp100('uterine-cancer', /子宮頸がん|子宮体がん|子宮がん|子宮癌/, '子宮がん', ['日本婦人科腫瘍学会『子宮頸癌治療ガイドライン2022年版』『子宮体がん治療ガイドライン2023年版』（頁未確認）'], '子宮頸がんと子宮体がんは別の疾患として分け、単一の流れにしない',
        [['出血、痛み、排尿・排便、貧血、治療の副作用、性・妊孕性・心理', /出血|疼痛|排尿|排便|貧血|副作用|性|妊孕|心理/]],
        [['出血・治療の副作用・意思決定を支える', /出血|副作用|意思決定/]],
        [['フォローと治療後の症状', /フォロー|治療後/]]),
      cp100('ovarian-cancer', /卵巣がん|卵巣癌|卵管癌/, '卵巣がん', ['日本婦人科腫瘍学会『卵巣がん・卵管癌・腹膜癌治療ガイドライン2025年版』（頁未確認）'], '良性の卵巣腫瘍にはがんの看護を使わない',
        [['腹囲、摂取、排便、呼吸、痛み、下肢の腫れ、治療の副作用', /腹囲|摂取|排便|呼吸|疼痛|下肢|副作用/]],
        [['栄養・症状・術後の活動を支える', /栄養|症状|術後|活動/]],
        [['再発・静脈血栓・治療の副作用の徴候', /再発|血栓|副作用|徴候/]]),
      cp100('burn', /熱傷|やけど/, '熱傷', ['日本皮膚科学会 熱傷診療ガイドライン2023（頁未確認）'], '広範囲の熱傷の輸液量を一律に示さない。小児は体表面積の評価も成人と異なる',
        [['気道と呼吸、熱傷の面積と深さ、痛み、循環、尿量、体温、創', /気道|呼吸|面積|深度|疼痛|循環|尿量|体温|創/]],
        [['気道を優先し、清潔と創の保護、保温、指示された輸液・鎮痛を行う', /気道|清潔|創|保温|輸液|鎮痛/]],
        [['創・感染・瘢痕のケア', /創|感染|瘢痕/]]),
      cp100('cellulitis', /蜂窩織炎|蜂巣炎/, '蜂窩織炎', ['日本皮膚科学会 感染症・皮膚疾患関連診療資料（頁未確認）'], '深部静脈血栓・静脈うっ滞・接触皮膚炎による赤みと腫れと区別する',
        [['赤みの範囲、熱感、腫れ、痛み、体温、全身状態、入り口になる創', /発赤|熱感|腫脹|疼痛|体温|全身|創/]],
        [['患部を保護し、皮膚を清潔にし、抗菌薬の治療を支える', /患部|清潔|抗菌薬/]],
        [['急に広がる・高熱・全身の悪化のときの早期の相談', /拡大|高熱|悪化|相談/]]),
      cp100('fever', /発熱|高熱|微熱/, '発熱（症状）', ['J-SSCG 2024 等（頁未確認）'], '発熱の有無だけで感染・敗血症を肯定も否定もしない。免疫抑制・高齢では目立たないことがある',
        [['体温の推移、悪寒、循環・呼吸、意識、感染の徴候、水分、免疫抑制の状態', /体温|悪寒|循環|呼吸|意識|感染|水分|免疫/]],
        [['安楽と水分の管理を病態に合わせる', /安楽|水分/]],
        [['免疫抑制や化学療法中は、発熱時の連絡の基準を個別の指示と合わせること', /免疫|化学療法|連絡/]]),
      cp100('nausea-vomiting', /嘔気|悪心|嘔吐|吐き気/, '嘔気・嘔吐（症状）', ['国立がん研究センター 治療副作用・緩和ケア情報（頁未確認）'], '抗がん薬治療中以外にも、消化器・中枢神経・薬剤・妊娠・代謝などの原因を探す',
        [['回数・量・性状、血が混じるか、腹痛、意識、摂取、尿量、薬', /回数|量|性状|血|腹痛|意識|摂取|尿量|薬/]],
        [['誤嚥を防ぎ、口腔のケア、補水と制吐治療を支える', /誤嚥|口腔|補水|制吐/]],
        [['続く・血が混じる・意識が悪いときの報告', /続|血|意識|報告/]]),
      cp100('constipation', /便秘/, '便秘', ['国立がん研究センター 緩和ケア情報等（頁未確認）'], '腸閉塞が疑われるときは、通常の便秘の介入を先にしない',
        [['最後の排便、便の性状、腹部、食事と水分、活動、薬、排便の習慣', /排便|便|腹部|食事|水分|活動|薬/]],
        [['食事・水分・活動・排便の環境を整え、処方薬を適切に使う', /食事|水分|活動|環境|処方/]],
        [['自己判断で下剤を増やしたり減らしたりし続けないこと', /下剤|自己判断/]]),
      cp100('diarrhea', /下痢|水様便/, '下痢（症状）', ['日本小児科学会 胃腸炎関連情報・炎症性腸疾患関連情報（頁未確認）'], '感染性と非感染性を分ける。止瀉薬を一律に勧めない',
        [['回数と性状、血便、発熱、腹痛、摂取、尿量、薬、感染の曝露', /回数|性状|血便|発熱|腹痛|摂取|尿量|薬|曝露/]],
        [['水分・排泄・皮膚のケアと感染対策を行う', /水分|排泄|皮膚|感染対策/]],
        [['血便・脱水・高熱のときの受診の目安', /血便|脱水|高熱|受診/]]),
      cp100('edema', /浮腫|むくみ/, '浮腫（症状）', ['肝硬変・ネフローゼ・心血管ガイドラインを横断した一般化（頁未確認）'], '「浮腫＝水分が多い」と決めない。心・腎・肝・静脈・リンパ・薬など原因が多い',
        [['左右差、部位、圧痕、体重、呼吸、尿量、Alb・腎肝機能、薬', /左右|部位|圧痕|体重|呼吸|尿量|Alb|腎|肝|薬/]],
        [['皮膚を保護し、体液を管理し、原因ごとの治療を支える', /皮膚|体液|治療/]],
        [['急な片脚の腫れ・呼吸困難などの報告', /片脚|腫|呼吸困難|報告/]]),
      cp100('insomnia', /不眠|眠れない|入眠困難|中途覚醒|早朝覚醒/, '不眠', ['日本呼吸器学会SAS資料等を踏まえた症状横断のルール（頁未確認）'], '睡眠時無呼吸・躁状態・せん妄が疑われるときは、単純な不眠として扱わない',
        [['睡眠時間だけでなく、眠気、昼寝、痛み、夜間の排尿、薬、呼吸のイベント', /睡眠|眠気|昼寝|疼痛|排尿|薬|呼吸/]],
        [['環境・昼夜のリズム・症状を整える', /環境|リズム|症状/]],
        [['睡眠薬だけに頼らない睡眠の衛生', /睡眠薬|衛生/]]),
      cp100('aspiration', /誤嚥|嚥下障害|むせ/, '誤嚥（嚥下障害）', ['脳卒中ガイドライン・厚生労働省の事故予防資料（頁未確認）'], '「むせがない＝誤嚥がない」としない。食止めや形態の変更は評価と指示に基づく',
        [['咳、湿った声、食事中の呼吸の変化、SpO2、意識、口腔、姿勢、肺炎の既往', /咳|嗄声|呼吸|SpO2|意識|口腔|姿勢|肺炎/]],
        [['嚥下の評価結果に従う食形態・姿勢・口腔ケア', /嚥下|食形態|姿勢|口腔/]],
        [['家族も含めて安全な食事の方法をそろえること', /家族|食事|方法/]]),
      cp100('dehydration', /脱水/, '脱水', ['小児胃腸炎・透析・腎疾患・検査基準を横断した一般化（頁未確認）'], '心不全・腎不全では、「脱水の疑い＝自由に飲んでよい」としない',
        [['摂取と排出、体重、口腔、尿量、血圧・脈拍、意識、Na・Cr', /摂取|排出|体重|口腔|尿量|血圧|脈拍|意識|Na|Cr/]],
        [['原因と心・腎の機能を確認したうえで補水を支える', /原因|心|腎|補水/]],
        [['飲水量を一律にせず、個別の目標を確認すること', /飲水|個別|目標/]]),
      cp100('consciousness-disorder', /意識障害|意識レベル低下|意識混濁|JCS|GCS/, '意識障害', ['日本脳卒中学会 ほか（頁未確認）'], '「眠そう」「認知症だから」で説明を終えない。急なふだんからの変化を重く見る',
        [['意識レベルと変化した時刻、気道・呼吸・循環、瞳孔と左右差、血糖、体温、薬、外傷', /意識|時刻|気道|呼吸|循環|瞳孔|血糖|体温|薬|外傷/]],
        [['気道・呼吸・循環と安全の確保を優先し、迅速に報告する', /気道|呼吸|循環|安全|報告/]],
        [['原因が分かってからの再発予防', /原因|再発予防/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_RESEARCH_2);
    // v.287: high-alert drugs. General condition: the drug (ingredient/brand/class) is recorded.
    const CPK_META287 = { edition: 'v.287 知識取り込み（2026-11-28にWeb資料を確認）', checked: '2026-11-28', next: '2027-10' };
    const cpk287 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source, scope, ...CPK_META287, op, tp, ep });
    const CPK_ROWS_287 = [
      cpk287('warfarin', /ワルファリン|ワーファリン/, 'ワルファリン服用中の観察と指導', ['PMDA ワルファリンカリウム錠 電子添文（ワルファリンK錠「F」2025年11月改訂 第3版）'],
        'ワルファリンを使っているときに使う。PT-INRの目標範囲は人ごとに違う。中止・再開・拮抗は医師の指示による',
        [['出血の徴候（皮下・粘膜の出血、血尿、黒色便、頭痛や意識の変化）と、PT-INRの推移・指示された目標範囲、Hb', /出血|血尿|黒色便|頭痛|意識|INR|Hb/],
         ['食事量や下痢、肝機能の変化、併用薬の開始・中止（抗菌薬・抗真菌薬・NSAIDs・抗血小板薬など）', /食事|下痢|肝|併用|抗菌|抗真菌|NSAID|抗血小板|薬/]],
        [['指示どおりの服薬を確認し、併用薬の変化や食事がとれない状態は医師・薬剤師と共有する。転倒やけがを防ぐ', /服薬|併用|薬剤師|医師|食事|転倒|けが/]],
        [['納豆・クロレラ・青汁を避けること、自己判断で中止しないこと（血栓のおそれ）、抜歯や手術の前や他の医療機関では服用を伝えること、出血時の受診の目安を説明する', /納豆|クロレラ|青汁|中止|抜歯|手術|手帳|伝え|受診|出血/]]),
      cpk287('doac', /DOAC|直接(?:作用型)?経口抗凝固薬|エドキサバン|リクシアナ|アピキサバン|エリキュース|リバーロキサバン|イグザレルト|ダビガトラン|プラザキサ/, '直接経口抗凝固薬（DOAC）服用中の観察と指導', ['PMDA リバーロキサバンOD錠 適正使用ガイド（2025年12月）', 'PMDA エドキサバン（リクシアナ）医薬品リスク管理計画書', 'PMDA 経口抗凝固薬の使用上の注意の改訂（急性腎障害）'],
        'DOACを使っているときに使う。用量の基準・休薬と再開・飲み忘れの対応は薬ごとに違うため、その薬の添付文書と指示で確認する',
        [['出血の徴候（皮下・粘膜の出血、血尿、黒色便、頭痛や意識の変化）と貧血。凝固検査の値だけで判断しない', /出血|血尿|黒色便|頭痛|意識|貧血|Hb/],
         ['腎機能・尿量、年齢・体重、血圧、併用薬（抗血小板薬・NSAIDs・SSRIなど）', /腎|尿|eGFR|CLcr|年齢|体重|血圧|併用|抗血小板|NSAID|SSRI/],
         ['硬膜外麻酔・腰椎穿刺と重なるときは、背部痛・下肢のしびれや脱力・排尿の異常（穿刺部の血腫）', /硬膜外|腰椎穿刺|背部痛|しびれ|脱力|麻痺|排尿|血腫/]],
        [['手術や侵襲のある検査の前は、最後に飲んだ時刻と休薬・再開の指示を確認して共有する。転倒を防ぐ', /手術|検査|最終|休薬|再開|指示|転倒/]],
        [['出血や貧血の症状が出たら知らせること、飲み忘れたときの対応を薬ごとの指示で確認すること、市販の痛み止めを使う前に相談すること、受診時に服用を伝えることを説明する', /出血|飲み忘れ|市販|痛み止め|相談|伝え|知らせ/]]),
      cpk287('digoxin', /ジゴキシン|ジゴシン|ジギタリス/, 'ジゴキシン服用中の観察（中毒の早期発見）', ['PMDA ジゴキシン電子添文（ジゴシン錠・散 2026年3月改訂 第2版）'],
        'ジゴキシンを使っているときに使う。血中濃度の判定は採血の時期と施設の基準で確認し、症状だけで中毒と決めない',
        [['食欲不振・悪心・嘔吐・下痢、黄色や緑色に見えるなどの見え方の変化、めまい・錯乱・せん妄', /食欲|悪心|嘔吐|下痢|視覚|黄|緑|見え|めまい|錯乱|せん妄/],
         ['脈拍数とリズム（高度の徐脈・不整）、心電図、血清K・Mg・Ca、腎機能、甲状腺機能、血中濃度、年齢と併用薬', /脈|徐脈|不整|心電図|K|カリウム|Mg|Ca|腎|甲状腺|濃度|併用/]],
        [['中毒が疑われる症状や脈の変化は、次の投与の前に医師へ報告する。利尿薬の追加などの併用薬の変化を共有する', /報告|中毒|脈|投与|併用|利尿/]],
        [['吐き気・食欲低下・見え方の変化・脈の乱れがあれば知らせること、他で処方された薬や市販薬を伝えることを説明する', /吐き気|食欲|見え|脈|知らせ|市販|薬/]]),
      cpk287('lithium', /炭酸リチウム|リーマス|リチウム(?!イオン|電池)/, '炭酸リチウム服用中の観察（中毒の予防）', ['PMDA 医薬品適正使用のお願い No.7 炭酸リチウム（2012年9月）'],
        '炭酸リチウムを使っているときに使う。血中濃度は服薬前の値（トラフ値）で確認し、減量・休薬は医師が判断する',
        [['食欲低下・悪心・嘔吐・下痢、振戦、眠気、錯乱、ふらつきや話しにくさ、発熱・発汗', /食欲|悪心|嘔吐|下痢|振戦|ふるえ|傾眠|眠気|錯乱|ふらつき|呂律|発熱|発汗/],
         ['血中濃度の測定時期と値、食事・水分の摂取量、脱水、腎機能、併用薬（NSAIDs・利尿薬・ACE阻害薬・ARB・メトロニダゾール）', /濃度|食事|水分|脱水|腎|NSAID|利尿|ACE|ARB|メトロニダゾール|併用/]],
        [['水分や食事がとれないとき、併用薬が増えたとき、中毒の初期症状があるときは速やかに報告し、血中濃度の確認につなげる', /水分|食事|併用|初期症状|中毒|報告|濃度/]],
        [['水分・食事不足や脱水で中毒が起こりうること、初期症状が出たら受診すること、他院の処方や市販の痛み止めに注意することを本人と家族に説明する', /水分|脱水|中毒|受診|市販|痛み止め|家族/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_287);
    // 2026-11-26: older-adult cognition, electrolyte disorders, family and social background (general conditions only; wording is conditional).
    const CPK_META_1126 = { edition: '2026-11-26 追加（各行の出典の版）', checked: '2026-11-26', next: '2027-10' };
    const cp1126 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source, scope, ...CPK_META_1126, op, tp, ep });
    const CPK_ROWS_1126 = [
      cp1126('dementia', /認知症(?!高齢者の日常生活自立度)|アルツハイマー型|レビー小体型|行動・心理症状|BPSD/, '認知症（行動・心理症状を含む）', ['富士通総研 認知症の行動・心理症状や身体合併症対応など循環型の医療介護等の提供のあり方に関する調査研究事業（厚生労働省 老健事業, 2016）', '日本麻酔科学会 高齢者における術後せん妄の予防と治療のプラクティカルガイド（初版 2024）', '厚生労働省「認知症の人の日常生活・社会生活における意思決定支援ガイドライン（第2版）」（令和7年3月）', '令和6年度厚生労働科学特別研究「かかりつけ医・認知症サポート医のためのBPSDに対応する向精神薬使用ガイドライン（第3版）」', '日本神経学会の認知症診療ガイドライン公開資料 degl_2017_03（版名は未確認。2026-11-29確認）'], '認知症の記録がある場合。急な意識・注意の変化はせん妄などを別に評価し、認知症だけで説明しない',
        [['行動や気分の変化が出る時間・場面・きっかけと、ふだんの様子との違い', /時間|場面|きっかけ|ふだん|行動|変化/],
         ['痛み・発熱・便秘・脱水・睡眠などの身体の要因（訴えに加えて表情・発声・体の動きも見る）', /痛み|疼痛|発熱|便秘|脱水|睡眠|表情|身体/],
         ['抗精神病薬・睡眠薬などを使っている場合は、過鎮静・血圧低下・ふらつき・飲み込みの変化・便秘（新しい失禁で気づくこともある）', /過鎮静|傾眠|血圧|ふらつき|嚥下|飲み込|便秘|失禁/]],
        [['薬より先に、身体の不調への対応と、環境の調整・関わり方の工夫を検討する', /身体|環境|関わり|工夫/],
         ['入院などの環境の変化が負担になることを考え、なじみのある習慣や物を取り入れて多職種で支える', /環境の変化|習慣|なじみ|多職種/],
         ['本人が意思を形にして伝えられるよう、分かりやすい説明と落ち着いた場を整え、表明された意思を多職種と家族で共有する（意思決定能力がないと決めつけない）', /意思|分かりやす|意向/]],
        [['家族へ症状の背景と予防的な関わりを伝え、負担が大きくなる前に相談できる先を共有すること', /家族|背景|予防|負担|相談/]]),
      cp1126('delirium', /せん妄/, 'せん妄', ['日本麻酔科学会 高齢者における術後せん妄の予防と治療のプラクティカルガイド（初版 2024）'], '主に高齢者の術後せん妄の資料に基づく。術後以外では原因を別に評価する。離脱せん妄は別の管理が必要',
        [['急な発症と日内の変動、注意の向けにくさ、思考の混乱、意識レベルの変化（決められた評価尺度で繰り返し確認し、活動が低下する型を見落とさない）', /急|変動|注意|混乱|意識|CAM|評価尺度/],
         ['誘因（痛み・脱水・感染・低酸素・薬・尿閉・便秘・睡眠の乱れ・電解質の異常）', /誘因|痛み|脱水|感染|低酸素|薬|尿閉|便秘|睡眠|電解質/]],
        [['誘因を取り除く対応を医師・薬剤師などと行う', /誘因|原因|医師|薬剤師/],
         ['眼鏡・補聴器の使用、日付や予定の見える化、早期離床、食事と水分、夜間の睡眠を支える', /眼鏡|補聴器|日付|予定|離床|水分|睡眠/]],
        [['起こる可能性がある場合は、本人・家族へあらかじめ症状の例と対応を説明すること', /家族|説明|症状/]]),
      cp1126('hyperkalemia', /高カリウム血症|高[KＫ]血症/, '高カリウム血症', ['MSDマニュアル プロフェッショナル版「高カリウム血症」（2023年改訂）'], '血清Kが高いと記録された場合。溶血などによる見かけの高値もあるため、値の確認と治療は指示に従う',
        [['心電図の変化（T波の尖り・PRの延長・QRSの幅の広がりなど）と脈の乱れ、力の入りにくさ（無症状のこともある）', /心電図|T波|QRS|不整脈|脈|脱力|筋力/],
         ['腎機能・尿量と、Kを上げることがある薬（ACE阻害薬・ARB・カリウム保持性利尿薬・NSAIDsなど）、K製剤や輸液、採血時の溶血の有無', /腎|尿量|ACE|ARB|利尿|NSAIDs|輸液|溶血/]],
        [['心電図の変化や高い値は速やかに報告し、指示された治療・再検査・食事の調整を行う', /報告|指示|治療|再検査|食事/]],
        [['脱力や動悸があればすぐ知らせること、市販薬やサプリメントを使う前に相談すること', /脱力|動悸|知らせ|市販薬|サプリ|相談/]]),
      cp1126('hyponatremia', /低ナトリウム血症|低Na血症|低[NＮ][aａ]血症/, '低ナトリウム血症', ['MSDマニュアル プロフェッショナル版「低ナトリウム血症」（2023年改訂・2024年更新）'], '血清Naが低いと記録された場合。水分の制限か補充かは体液量と原因で異なるため、一律に決めない',
        [['意識・性格の変化・眠気・頭痛・けいれんの有無とNa値の推移', /意識|眠気|傾眠|頭痛|けいれん|Na/],
         ['体液量（体重・水分出納・浮腫・脱水の徴候）と、嘔吐・下痢、利尿薬・向精神薬などの薬、輸液', /体重|出納|浮腫|脱水|嘔吐|下痢|利尿|薬|輸液/]],
        [['指示された水分量・輸液を守り、採血の予定と結果を確認する（急な補正は神経の障害を起こすことがある）', /指示|水分|輸液|採血|補正/],
         ['ふらつきや意識の変化に備えて転倒と誤嚥を防ぐ', /転倒|誤嚥|安全/]],
        [['水分のとり方は指示の量に合わせること、補正の後も話しにくさ・飲み込みにくさ・手足の力の入りにくさが出たら知らせること', /水分|話し|飲み込み|脱力|知らせ/]]),
      cp1126('caregiver-burden', /介護負担|介護疲れ|老老介護|認認介護|介護離職|ダブルケア|レスパイト/, '家族介護者の負担', ['厚生労働省 家族介護者支援マニュアル（介護者本人の人生の支援）'], '家族などが介護を担う、または担う予定の場合。介護者を介護力としてだけ見ず、本人の生活も支える',
        [['担っている介護の内容、介護者の心身の健康と睡眠、仕事との両立', /介護の内容|健康|睡眠|疲労|仕事|両立/],
         ['相談相手や手伝う人の有無、孤立、経済的な不安、ほかの家族の育児・介護、今後の希望', /相談|協力|孤立|経済|育児|希望/]],
        [['介護者の話を聞き、地域包括支援センター・介護支援専門員・医療ソーシャルワーカーなどにつなぐ', /傾聴|地域包括|ケアマネ|介護支援専門員|ソーシャルワーカー|MSW/]],
        [['利用できる介護サービス、家族介護支援の事業、介護者の集まりなどの相談先', /サービス|事業|集まり|相談先|制度/]]),
      cp1126('discharge-difficulty', /独居|一人暮らし|ひとり暮らし|身寄りがない|退院支援|退院調整|(?:要介護|介護)認定.{0,6}(?:未申請|申請していない)|ヤングケアラー/, '退院に向けた生活背景（独居・支援者・制度）', ['中央社会保険医療協議会 入退院支援の資料（2023年12月。入退院支援加算の退院困難な要因）'], '退院後の生活に支援が必要になりうる場合。独居だけで退院が難しいとは決めない',
        [['入院前の生活とADL、同居の有無にかかわらず必要な介護を受けられる状況か、退院後に必要な医療処置', /入院前|ADL|同居|介護|医療処置|生活/],
         ['要介護認定の申請と利用中のサービス、経済的な困りごと、子どもが家族の介護を担っていないか', /認定|サービス|経済|ヤングケアラー|子ども/]],
        [['早い時期に本人・家族と面談し、退院支援の担当者を含む多職種で話し合う', /面談|多職種|カンファレンス|退院支援|連携/]],
        [['退院後に使える制度・サービスと相談窓口、困ったときの連絡先', /制度|サービス|窓口|連絡先/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_1126);
    // v.284: hypokalemia, hypoglycemia, anaphylaxis. Sources read on 2026-11-26; general nursing adaptation, not clinically reviewed.
    const CPK_ROWS_284 = [
      cp1126('hypokalemia', /低カリウム血症|低[KＫ]血症/, '低カリウム血症', ['MSDマニュアル プロフェッショナル版「低カリウム血症」（2024年6月更新）', '厚生労働省「重篤副作用疾患別対応マニュアル 低カリウム血症」（平成30年6月）'], '血清Kが低いと記録された場合。補充の量・濃度・速度は指示と施設の基準に従う（静注のカリウム製剤は急速に投与しない）',
        [['血清Kの推移、筋力低下・脱力、呼吸の状態、腸の動きと腹部膨満、脈の乱れ・心電図', /血清K|K値|カリウム値|筋力|脱力|呼吸|腸|膨満|脈|心電図/],
         ['嘔吐・下痢・胃液の排液と、利尿薬・下剤・甘草・グリチルリチンを含む漢方薬や製剤、副腎皮質ステロイド、インスリンなどKを下げることがあるもの、ジゴキシンの使用', /嘔吐|下痢|排液|利尿|下剤|甘草|漢方|ジゴキシン/]],
        [['指示されたカリウム補充を確実に行い（内服は胃腸の症状、点滴は濃度と速度を確認）、脱力があるときは転倒を防ぐ', /補充|内服|点滴|濃度|速度|転倒/]],
        [['脱力・動悸が出たら知らせること、下剤・漢方薬・市販薬を自己判断で増やさないこと', /脱力|動悸|知らせ|下剤|漢方|市販薬/]]),
      cp1126('hypoglycemia', /低血糖/, '低血糖', ['厚生労働省 重篤副作用疾患別対応マニュアル「低血糖」（2023年改定の案として公開された版）'], '低血糖の記録やリスクがある場合。インスリン・経口血糖降下薬以外の薬や、食事がとれないことでも起こりうる。数値の目安と薬の対応は個別の指示に従う',
        [['冷汗・動悸・手の震え・空腹感などと、眠気・いつもと違う言動・意識の変化。高齢者や繰り返す人は前触れが目立たないことがあるため、疑えば血糖を測る', /冷汗|動悸|震え|空腹|眠気|言動|意識|血糖/],
         ['食事の量と時間、嘔吐・下痢、運動、飲酒、肝臓・腎臓の働き、使っている薬と開始・変更', /食事|嘔吐|下痢|運動|飲酒|肝|腎|薬/]],
        [['意識があり飲み込めるときは指示や手順に沿ってブドウ糖などをとり、血糖を再び測る。意識がない・飲み込めないときは口に入れず、直ちに応援を呼び指示の処置につなぐ。回復後も再び下がることがあるため観察を続ける', /ブドウ糖|再測定|応援|報告|飲み込|再び/]],
        [['症状と対処、ブドウ糖の携帯（α-グルコシダーゼ阻害薬を使う人はブドウ糖）、食事がとれない日の対応を本人と家族に確認する', /ブドウ糖|携帯|症状|対処|シックデイ|家族/]]),
      cp1126('anaphylaxis', /アナフィラキシー/, 'アナフィラキシー', ['厚生労働省 重篤副作用疾患別対応マニュアル「アナフィラキシー」（改定版。発行年月は確認できず）'], 'アナフィラキシーの発生・既往・リスクがある場合。皮膚の症状がないこともある。薬の投与と処置は医師の指示と施設の緊急時の手順に従う',
        [['原因になりうる薬（抗菌薬・造影剤・NSAIDs・抗がん薬・血液製剤など）や食べ物・ラテックスの既往と、投与の開始直後からの変化（急速に進むことがある）', /既往|アレルギー|抗菌薬|造影剤|投与|開始/],
         ['かゆみ・じんま疹、声のかすれ・咳・喘鳴・息苦しさ、血圧・脈拍・SpO2、腹痛・嘔吐、不安感や意識の変化', /かゆ|じんま疹|嗄声|喘鳴|呼吸|血圧|脈|SpO2|腹痛|嘔吐|意識/]],
        [['疑ったら原因の薬を止めて直ちに応援を呼び、仰向けで下肢を上げた姿勢を基本にして（呼吸の状態にも合わせる）、指示と緊急時の手順に沿うアドレナリン筋肉注射・酸素・輸液につなぐ', /中止|応援|仰臥|仰向け|下肢|アドレナリン|酸素|輸液/]],
        [['原因（疑い）を記録して本人・家族と医療者で共有し、受診時に伝えること。自己注射薬が処方された場合は使い方と使った後の受診を確認すること', /原因|共有|伝え|自己注射|エピペン|受診/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_284);
    // v.285: oncologic emergencies, GI bleeding, hepatic encephalopathy, financial hardship. Sources checked by search on 2026-11-27; general nursing adaptation, not clinically reviewed.
    const CPK_META_285 = { edition: '2026-11-27 追加（各行の出典の版）', checked: '2026-11-27', next: '2027-10' };
    const cpk285 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source, scope, ...CPK_META_285, op, tp, ep });
    const CPK_ROWS_285 = [
      cpk285('febrile-neutropenia', /発熱性好中球減少|好中球(?:数)?(?:の)?(?:減少|低下)|骨髄抑制|(?<![A-Za-z])FN(?![A-Za-z])/, '好中球減少・発熱性好中球減少症', ['日本臨床腫瘍学会『発熱性好中球減少症（FN）診療ガイドライン』（Minds掲載。版・頁は未確認）'], '抗がん薬治療などで好中球が減っている、または減ると予想される場合。発熱や抗菌薬の基準は施設と主治医の指示に合わせる',
        [['体温と好中球数の推移、抗がん薬の投与日からの日数。炎症の所見が目立たないまま重くなることがある', /体温|発熱|好中球|投与|日数/],
         ['血圧・脈拍・呼吸・意識の変化と、口腔・肛門周囲・皮膚・カテーテル挿入部・呼吸器・尿路の症状', /血圧|脈拍|呼吸|意識|口腔|肛門|皮膚|カテーテル|咳|排尿/]],
        [['発熱があれば速やかに報告し、指示された血液培養などの検査と抗菌薬を遅れずに行えるようにする', /報告|培養|抗菌薬/],
         ['手指衛生と口腔・皮膚・陰部の清潔を支え、直腸での検温や坐薬・浣腸は避けて指示を確認する', /手指|口腔|清潔|直腸|坐薬|浣腸/]],
        [['手洗い・口腔ケアの方法と、発熱や寒気が出たときの連絡先・連絡の目安を本人と家族に確認する', /手洗い|口腔|発熱|寒気|連絡/]]),
      cpk285('hypercalcemia', /高カルシウム血症|高[CＣ][aａ]血症/, '高カルシウム血症', ['MSDマニュアル プロフェッショナル版「高カルシウム血症」（版・更新月は未確認）'], '高Ca血症の記録がある場合。悪性腫瘍・副甲状腺の病気・ビタミンD製剤など原因で対応が異なる。輸液量や薬は心臓・腎臓の状態と医師の指示に合わせる',
        [['血清Ca（アルブミン値とあわせて）の推移、眠気・混乱などの意識の変化、脱力、脈の乱れ・心電図', /血清Ca|Ca値|カルシウム値|アルブミン|意識|傾眠|混乱|脱力|脈|心電図/],
         ['口渇・多尿・水分摂取量・尿量・腎機能、食欲不振・悪心・便秘と、活性型ビタミンD製剤・カルシウム製剤・サイアザイド系利尿薬の使用', /口渇|多尿|水分|尿量|腎|食欲|悪心|便秘|ビタミンD|カルシウム製剤|サイアザイド/]],
        [['指示された輸液・薬を行って水分の出入りと呼吸・浮腫を確かめ、意識の変化や脱力があるときは転倒を防ぐ', /輸液|水分|出入|呼吸|浮腫|転倒/]],
        [['口渇・尿の増加・便秘の悪化・いつもと違う眠気に気づいたら知らせること、サプリメントを含め使用中の製剤を伝えること', /口渇|尿|便秘|眠気|サプリ|知らせ/]]),
      cpk285('gi-bleeding', /消化管出血|吐血|(?<!硬膜|皮)下血(?!腫)|黒色便|タール便/, '消化管出血', ['MSDマニュアル プロフェッショナル版「消化管出血の概要」（版・更新月は未確認）'], '消化管出血の記録や疑いがある場合。鉄剤などでも便が黒くなるため色だけで決めない。出血の部位と治療は医師の評価による',
        [['血圧・脈拍（起き上がったときの変化を含む）、顔色・冷汗・意識・尿量、Hbの推移（出血の直後は下がりが目立たないことがある）', /血圧|脈|起立|顔色|冷汗|意識|尿量|Hb/],
         ['吐いた物や便の色（鮮血・コーヒー残渣様・黒色）と量・回数、抗凝固薬・抗血小板薬・NSAIDs・ステロイドの使用', /吐血|下血|黒色|コーヒー|便|抗凝固|抗血小板|NSAIDs|ステロイド/]],
        [['出血が続く・循環が不安定なときは直ちに応援を呼んで報告し、嘔吐時は横向きで誤嚥を防ぎ、指示された絶食・輸液・内視鏡の準備を支える', /報告|応援|側臥|横向き|誤嚥|絶食|輸液|内視鏡/],
         ['ふらつきがあるときは起き上がりや移動に付き添う', /ふらつき|起き上が|移動|付き添/]],
        [['黒い便・吐血・めまいがあれば知らせること、鎮痛薬の市販薬使用や抗血栓薬の中断を自己判断で行わないこと', /黒い便|黒色便|吐血|めまい|市販薬|自己判断|中断/]]),
      cpk285('hepatic-encephalopathy', /肝性脳症|高アンモニア血症/, '肝性脳症', ['MSDマニュアル プロフェッショナル版「門脈大循環性脳症」（版・更新月は未確認）', '日本消化器病学会・日本肝臓学会『肝硬変診療ガイドライン2020（改訂第3版）』（頁未確認）'], '肝硬変などの肝疾患で肝性脳症やアンモニア高値が記録された場合。意識の変化は低血糖や頭蓋内の病気など他の原因も確かめる。たんぱく質の量は指示に合わせる',
        [['意識・見当識・昼夜の逆転・性格や言動の変化、羽ばたき振戦。アンモニア値だけで程度を決めない', /意識|見当識|昼夜|言動|振戦|アンモニア/],
         ['誘因となりうる便秘・消化管出血・感染・脱水・利尿薬や電解質の異常・鎮静薬や睡眠薬', /便秘|出血|感染|脱水|利尿|電解質|鎮静|睡眠薬/]],
        [['指示されたラクツロースなどの薬を行い、排便の回数と性状を確かめて下痢と脱水にも注意する', /ラクツロース|排便|便|下痢|脱水/],
         ['意識の変化がある間は転倒・転落と誤嚥を防ぐ', /転倒|転落|誤嚥|安全/]],
        [['排便の調整と服薬を続けること、眠りの乱れやいつもと違う言動を家族が気づいたら相談すること、自動車の運転は主治医に確認すること', /排便|服薬|眠|言動|家族|運転/]]),
      cpk285('financial-hardship', /経済的(?:な)?(?:不安|困難|問題|負担|困窮|心配)|(?:医療費|治療費|入院費).{0,10}(?:心配|不安|払え|困)|生活費.{0,8}(?:心配|不安|困)|生活困窮/, '経済的な困りごと（医療費・生活費）', ['厚生労働省「医療ソーシャルワーカー業務指針」（経済的問題の解決、調整援助）', '厚生労働省「高額療養費制度を利用される皆さまへ」（自己負担の上限額は改定されるため最新版を確認）'], '医療費や生活費の心配が記録された場合。使える制度は年齢・加入する保険・所得で異なり、看護師だけで可否を判断しない',
        [['何に困っているか（医療費・生活費・仕事や収入の変化）と本人・家族の受け止め', /医療費|生活費|仕事|収入|休職|受け止め|心配/],
         ['費用を理由にした受診・服薬・治療の中断や控え、利用中の制度と相談の有無', /受診|服薬|中断|控え|制度|相談/]],
        [['本人の意向を確かめて医療ソーシャルワーカーなどの相談窓口につなぎ、必要な情報を多職種で共有する', /ソーシャルワーカー|MSW|相談|窓口|多職種|共有/]],
        [['高額療養費制度などの相談先があることと、費用の心配で治療を自己判断でやめる前に相談することを伝える', /高額療養費|制度|相談|自己判断/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_285);
    // v.286 (2026-11-27): general condition is an indwelling urinary catheter, any disease or age group.
    const cp286 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source, scope, edition: 'v.286', checked: '2026-11-27', next: '2027-10', op, tp, ep });
    const CPK_ROWS_286 = [
      cp286('urinary-catheter', /尿道(?:留置)?カテーテル|膀胱留置カテーテル|尿(?:路)?(?:留置)?カテーテル|CAUTI/, '尿道留置カテーテル（尿路感染の予防）', ['大阪大学医学部附属病院 感染管理マニュアル「尿道留置カテーテル関連尿路感染予防対策」（2025年6月版）', '鹿児島大学病院「尿路カテーテル関連感染防止対策」（発行年月未確認）'], '尿道に留置している間。抜去後・間欠的導尿のみの場合は留置中の管理を使わない。無症状でも感染を否定せず、尿の細菌だけで治療が必要とは判断しない',
        [['留置が必要な理由と期間、体温、尿の量・性状、下腹部や陰部の痛み・腫れ', /必要|適応|期間|体温|尿量|性状|混濁|痛|腫/]],
        [['毎日留置の必要性を確認して早期の抜去を相談する。閉鎖式を保ち、採尿はサンプルポートから行う。採尿バッグは膀胱より低くして床に付けず、管の屈曲や圧迫を避ける', /抜去|必要性|閉鎖|サンプルポート|バッグ|屈曲|圧迫/], ['尿を捨てる前後は手指衛生と手袋を用い、排液口を床や回収容器に触れさせない', /手指衛生|手袋|排液口/]],
        [['管を引っ張らない・接続を外さないこと、バッグを膀胱より高くしないこと、痛みや尿の変化を伝えること', /引っ張|接続|バッグ|痛|尿/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_286);
    // v.288 (2026-11-28): general conditions are infection site (lung, kidney/bladder), acute kidney injury, and systemic NSAID use.
    const cp288 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source, scope, edition: 'v.288', checked: '2026-11-28', next: '2027-10', op, tp, ep });
    const MSD_CAP = 'MSDマニュアル プロフェッショナル版「市中肺炎」（2025年1月更新）';
    const MSD_UTI = 'MSDマニュアル プロフェッショナル版「細菌性尿路感染症」（2024年9月更新）';
    const MSD_AKI = 'MSDマニュアル プロフェッショナル版「急性腎障害（AKI）」（2024年3月更新）';
    const MHLW_AKI = '厚生労働省 重篤副作用疾患別対応マニュアル「急性腎障害（急性尿細管壊死）」（2018年6月改定）';
    const CPK_ROWS_288 = [
      cp288('pneumonia', /(?<!間質性|術後)肺炎(?!球菌|.{0,4}(?:予防|リスク|の可能性|のおそれ))/, '肺炎（呼吸状態の観察と悪化の早期発見）', [MSD_CAP, '日本呼吸器学会「成人肺炎診療ガイドライン2017 ポケット版」（2024年版は本文未確認。2026-11-29確認）'],
        '肺炎があるときに使う。間質性肺炎・術後肺炎は別の行や指示で確認する。重症度の点数（CURB-65など）や治療の場は医師が判断する',
        [['呼吸数・SpO2・呼吸の苦しさ、咳と痰、胸の痛み、体温・脈拍・血圧', /呼吸数|SpO2|呼吸困難|息苦し|咳|痰|胸痛|体温|脈|血圧/],
         ['意識の変化や混乱（高齢者は熱が出ないまま意識の変化で現れることがある）、食事と水分の量、吐き気・下痢', /意識|混乱|錯乱|せん妄|食事|水分|悪心|嘔吐|下痢/]],
        [['呼吸数の増加・SpO2や血圧の低下・意識の変化は速やかに報告する。指示された酸素と抗菌薬を確実に行い、治療を始めた後も症状と熱の経過を追う', /報告|酸素|抗菌薬|経過|解熱|呼吸/], ['口腔ケアを続け、誤嚥の危険を評価して食事や姿勢の工夫につなげる', /口腔ケア|誤嚥|姿勢/]],
        [['息苦しさや胸の痛みが強くなったら知らせること、禁煙と勧められる予防接種について主治医と相談することを説明する', /息苦し|胸|知らせ|禁煙|予防接種|ワクチン/]]),
      cp288('pyelonephritis-uti', /腎盂腎炎|尿路感染(?!.{0,4}(?:予防|リスク|の可能性|のおそれ))|(?<!出血性|間質性)膀胱炎/, '尿路感染症・腎盂腎炎', [MSD_UTI],
        '尿路感染があるときに使う。尿道留置カテーテルの管理はカテーテルの行を使う。高齢者・神経因性膀胱・カテーテル留置中は排尿の症状がないことがある',
        [['頻尿・排尿時の痛み・尿意切迫・尿の濁りや血尿、下腹部痛、発熱・悪寒、背中や脇腹の痛み、吐き気・嘔吐', /頻尿|排尿|尿意|混濁|血尿|下腹部|発熱|悪寒|背部|腰|側腹|悪心|嘔吐/],
         ['意識の変化・せん妄、血圧・脈拍（敗血症の徴候）、水分摂取と尿量、残尿や尿が出にくい様子', /意識|せん妄|血圧|脈|敗血症|水分|尿量|残尿|尿閉/]],
        [['尿培養などの検体は指示を確認して抗菌薬の開始前に採る。高熱や血圧低下、意識の変化は速やかに報告し、治療開始後も熱が続くときは共有する', /培養|検体|抗菌薬|報告|血圧|意識|熱/]],
        [['抗菌薬は指示された期間を守ること、水分の制限がなければ水分をとり尿を我慢しないこと、発熱や背中の痛みがあれば知らせることを説明する', /抗菌薬|水分|我慢|発熱|背中|痛み|知らせ/]]),
      cp288('acute-kidney-injury', /急性腎障害|急性腎不全|(?<![A-Za-z])AKI(?![A-Za-z])/, '急性腎障害（尿量・体液・電解質の観察）', [MSD_AKI, MHLW_AKI],
        '急性に腎機能が下がったときに使う。慢性腎臓病の長期の管理は別の行を使う。水分・塩分・カリウム・たんぱくの制限量と透析は医師の指示による。尿量が減らない場合もある',
        [['尿量と水分の出入り、体重、むくみ、呼吸の苦しさ・呼吸音。尿量が保たれていても否定せず、回復期の多尿にも注意する', /尿量|水分出納|出入|体重|むくみ|浮腫|呼吸|多尿/],
         ['血清クレアチニン・BUN・K・Naなどの推移、脈の乱れ・脱力、吐き気・食欲低下、意識の変化。急に変化している間はeGFRの値だけで判断しない', /クレアチニン|Cr|BUN|カリウム|K|Na|不整脈|脱力|悪心|食欲|意識|eGFR/]],
        [['原因になりうる脱水や薬（NSAIDs・ACE阻害薬・ARB・一部の抗菌薬・造影剤など）を確認して医師・薬剤師と共有し、尿量の減少・急な体重増加・呼吸の苦しさ・脈の乱れは速やかに報告する', /脱水|薬|薬剤師|医師|報告|尿量|体重|呼吸|不整脈/]],
        [['尿の量の変化やむくみ、だるさがあれば知らせること、水分や食事の指示を守ること、市販の痛み止めは使う前に相談することを説明する', /尿|むくみ|だるさ|知らせ|水分|食事|市販|痛み止め|相談/]]),
      cp288('nsaids', /(?:NSAIDs?|非ステロイド性(?:抗炎症|消炎鎮痛)薬|ロキソプロフェン|ロキソニン|ジクロフェナク|ボルタレン|インドメタシン)(?!.{0,4}(?:テープ|パップ|ゲル|ローション|軟膏|点眼))/, 'NSAIDs（非ステロイド性抗炎症薬）使用中の腎臓の副作用の観察', [MHLW_AKI, MSD_AKI],
        'NSAIDsを内服・注射・坐剤で使っているときに使う。貼り薬や塗り薬だけの場合は使わない。この行は腎臓の副作用を扱う。胃腸などほかの副作用は添付文書で確認する',
        [['尿量の減少、むくみ・まぶたの腫れ、急な体重増加、だるさ、食欲低下・嘔吐・下痢、発熱・発疹、血清クレアチニン・BUN・Kの推移', /尿量|むくみ|浮腫|まぶた|体重|だるさ|倦怠|食欲|嘔吐|下痢|発熱|発疹|クレアチニン|BUN|K/],
         ['脱水や食事量の低下、高齢、もともとの腎臓・心臓・肝臓の病気、併用薬（ACE阻害薬・ARB・利尿薬など）', /脱水|食事|高齢|腎|心|肝|併用|ACE|ARB|利尿/]],
        [['水分や食事がとれないとき、尿が減ったときは、続けて使うかを医師へ確認する', /水分|食事|尿|医師|確認|中止|継続/]],
        [['尿が減る・むくむ・だるいなどがあれば知らせること、市販薬を含めて使っている痛み止めを医師・薬剤師へ伝えることを説明する', /尿|むくみ|だるい|知らせ|市販|痛み止め|薬剤師/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_288);
    // v.289: 輸血・経管栄養チューブ・中心静脈カテーテル。公開資料の本文（抜粋）で確認した範囲だけを書く。
    const CPK_META289 = { edition: '2026-11-28 知識追加（公開資料を確認。臨床レビュー未実施）', checked: '2026-11-28', next: '2027-10' };
    const cp289 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source, scope, ...CPK_META289, op, tp, ep });
    const CPK_ROWS_289 = [
      cp289('blood-transfusion', /輸血(?!歴|拒否)/, '輸血（副作用の観察と取り違えの防止）', ['厚生労働省 輸血療法の実施に関する指針（平成17年9月、令和2年3月一部改正）'],
        '輸血を行う、または行った直後の場面。過去の輸血歴だけの記録には使わない。中止後の治療は医師の指示による',
        [['輸血前の体温・血圧・脈拍（可能ならSpO2）、開始後5分間はベッドサイドで血管痛・不快感・胸痛・腹痛を観察し、15分ころに再び観察する', /輸血前|開始後|5分|15分|血管痛|胸痛|腹痛/], ['発熱・じんましん・呼吸困難・低酸素・頻脈・血圧の変化・尿の色（終了後も続けて見る）', /発熱|じんましん|蕁麻疹|呼吸|SpO2|頻脈|血圧|尿の?色|血尿/]],
        [['患者氏名・血液型・製造番号・有効期限・交差適合試験・放射線照射を、2人で読み合わせて照合し、記録する', /照合|読み合わせ|血液型|製造番号|有効期限|交差/], ['副作用が疑われるときは直ちに輸血を止めて報告し、輸血セットの交換と輸液への切り替えを指示に沿って行う', /中止|止め|報告|セット|切り替え/]],
        [['息苦しさ・寒気・かゆみ・痛みなどがあればすぐ知らせること。必要性とリスクの説明と同意を確認する', /知らせ|息苦し|寒気|かゆ|同意|説明/]]),
      cp289('enteral-tube', /経管栄養|経鼻(?:経管)?栄養|栄養チューブ|胃(?:瘻|ろう)|PEG(?![A-Za-z-])/, '経管栄養のチューブ（経鼻・胃瘻）の安全', ['PMDA医療安全情報 No.42 経鼻栄養チューブ取扱い時の注意について 2014', 'PMDA医療安全情報 No.43 胃瘻チューブ取扱い時のリスク 2014', 'MSDマニュアル家庭版「チューブ栄養（経管栄養）」（2024年10月更新。2026-11-29確認）'],
        '経管栄養のチューブがあるとき。経鼻の項目と胃瘻の項目は使っている方法に合わせて選ぶ。栄養の内容・量・速度は指示に従い、この行では決めない',
        [['経鼻：注入の前に、挿入の長さ・固定のマーク・たわみ・抜けかけを確認する', /挿入(?:の)?長|マーク|たわみ|抜け|固定/], ['胃瘻：腹痛・発熱・冷汗・顔色・呼吸の速さ、チューブが抵抗なく動くか、固定具の締まり具合', /腹痛|発熱|冷汗|顔色|呼吸|抵抗|固定具/], ['注入中と注入後の咳・呼吸の変化、腹部の張り・嘔吐・下痢と、体重・血糖・電解質・水分の出入り', /咳|呼吸の変化|腹部の張|膨満|嘔吐|下痢|体重|血糖|電解質|水分/]],
        [['経鼻：挿入後は複数の方法で胃内にあることを確認する（気泡音だけで判断しない）', /複数|pH|胃内|位置の確認|気泡音/], ['胃瘻：交換の後は胃内にあることを確認してから注入し、固定具を締めすぎない（造設の早期と低栄養では瘻孔の損傷に注意）', /交換|胃内|締め|瘻孔/], ['注入中と注入後1〜2時間は指示に合わせて上半身を起こす（起こしていても誤嚥は起こりうる）', /上半身|上体|頭側|挙上|座位/]],
        [['チューブがずれた・抜けかけた、腹痛や息苦しさがあるときは、注入を続けずに知らせることを本人・家族に伝える', /ずれ|抜け|知らせ|腹痛|息苦し/]]),
      cp289('central-line', /中心静脈(?:カテーテル|ライン|栄養)|CVカテーテル|(?<![A-Za-z])(?:CVC|PICC)(?![A-Za-z])/, '中心静脈カテーテル（血流感染の予防）', ['大阪大学医学部附属病院 感染管理マニュアル 血管内留置カテーテル関連血流感染防止対策 2019', '同「カテーテル関連血流感染防止策」（2025年6月版。2026-11-29確認）', '鹿児島大学病院 中心静脈ライン関連血流感染の資料（年版の記載なし）', 'CDC 血管内留置カテーテル関連感染予防ガイドライン2011（公開ページ2024年更新）'],
        '中心静脈カテーテルがあるとき。交換の間隔は自施設の手順を確認する。末梢の点滴と透析シャントには使わない',
        [['挿入部の発赤・腫れ・痛み・浸出液、固定の状態、ドレッシングによるかぶれ、挿入の長さを毎日確認して記録する', /挿入部|刺入部|発赤|腫脹|浸出|固定|かぶれ|長さ/], ['発熱や全身状態の変化（カテーテル関連の血流感染を考える）', /発熱|体温|全身状態|悪寒/]],
        [['ドレッシングと輸液ラインは自施設の手順の間隔で交換し、接続部の開放を少なくする', /ドレッシング|ライン|交換|接続|清潔/], ['挿入部や接続部に触れる前は手指衛生を行い、接続部はアルコール綿でこすって消毒してから使う', /手指衛生|消毒/], ['カテーテルが必要かを繰り返し確認し、不要になれば早く抜けるよう医師と相談する', /必要性|抜去|相談/]],
        [['挿入部の痛み・赤み・はがれや新しい違和感、寒気や熱があれば知らせることを伝える', /痛み|赤み|はがれ|違和感|寒気|熱|知らせ/], ['カテーテルと挿入部を水に浸さないことを伝える', /水に|浸/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_289);
    // v.290: drug-class rows (diuretic, systemic corticosteroid, antipsychotic). General condition = drug class; sources were read on 2026-11-28.
    const CPK_META290 = { edition: '2026-11-28 出典確認（Web）', checked: '2026-11-28', next: '2027-10' };
    const cp290 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source, scope, ...CPK_META290, op, tp, ep });
    const CPK_ROWS_290 = [
      cp290('corticosteroid', /副腎皮質ステロイド|ステロイド(?:薬|剤|内服|療法|治療|パルス|投与|を?服用)|経口ステロイド|プレドニゾロン|プレドニン|デキサメタゾン|メチルプレドニゾロン/, '副腎皮質ステロイドの全身投与',
        ['プレドニン錠5mg 添付文書（PMDA、2026年3月改訂 第6版）'],
        '一般条件：副腎皮質ステロイドの内服・注射。外用薬や吸入薬だけの場合には使わない。量の変更は指示による',
        [['感染の徴候、血糖、血圧、体重とむくみ、眠れなさや気分の変化、胃の痛みや黒い便、見え方、骨や関節の痛み', /感染|血糖|血圧|体重|不眠|気分|便|視力|見え|骨|関節/]],
        [['感染を予防し、飲み忘れや中断がないか確認する。飲めないときは早く医師に報告する', /感染予防|手洗い|飲み忘れ|中断|報告/]],
        [['自己判断で急にやめないこと（発熱・だるさ・食欲低下・ショックなどが起こるおそれ）', /自己判断|急にやめ|中止/],
          ['水痘や麻疹の人との接触を避けて疑いがあれば受診すること、生ワクチンは接種の前に主治医へ相談すること', /水痘|麻疹|ワクチン|受診/]]),
      cp290('loop-diuretic', /利尿(?:薬|剤)|フロセミド|ラシックス|アゾセミド|ダイアート|トラセミド/, '利尿薬の使用（体液・電解質）',
        ['フロセミド錠 添付文書（PMDA、2023年9月改訂版・2026年2月改訂版）'],
        '一般条件：利尿薬を使う人。確認した出典はフロセミドのもので、カリウムを保つ利尿薬などは各薬の添付文書を確認する。水分や塩分の量は個別の指示による',
        [['尿量、体重、血圧と立ちくらみ・めまい、脱水の徴候、Na・Kと腎機能、ジギタリス製剤の併用', /尿量|体重|血圧|めまい|脱水|Na|K|カリウム|ジゴキシン/]],
        [['立ち上がりとトイレの移動を安全に整える。下痢や嘔吐があるときは早く報告する', /立ち上が|トイレ|転倒|下痢|嘔吐/]],
        [['めまいやふらつきがあるときはゆっくり動くこと、運転や高い所の作業に注意すること', /めまい|ふらつ|ゆっくり|運転/]]),
      cp290('antipsychotic', /抗精神病薬|クエチアピン|リスペリドン|オランザピン|ハロペリドール|アリピプラゾール|ペロスピロン|ブレクスピプラゾール/, '抗精神病薬の使用（過鎮静・転倒・嚥下）',
        ['厚生労働科学研究班『かかりつけ医・認知症サポート医のためのBPSDに対応する向精神薬使用ガイドライン 第3版』', '日本神経学会『認知症疾患診療ガイドライン2017』第3章'],
        '一般条件：抗精神病薬を使う人。確認した出典は認知症のある高齢者への使用が対象。薬の名前だけで病名や症状を決めない。開始・減量・中止は医師の指示による',
        [['日中の眠気や過鎮静、動きの遅さ・こわばり、ふらつきと転倒、むせと飲み込み、立ちくらみ、便秘・尿の出にくさ、血糖', /眠気|過鎮静|こわばり|ふらつ|転倒|むせ|嚥下|立ちくらみ|便秘|尿|血糖/]],
        [['起き上がりや移動、食事の場面の安全を整え、変化があれば早く報告して、続ける必要性の見直しにつなげる', /安全|移動|食事|報告|見直し/]],
        [['本人と家族に、眠気・ふらつき・むせが出たら知らせるよう伝える', /眠気|ふらつ|むせ|知らせ|伝え/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_290);
    // v.291: drugs with delayed serious harm (magnesium oxide, methotrexate, oral bisphosphonate) and C. difficile infection. General condition = drug or confirmed infection class; sources were read on 2026-11-29.
    const CPK_META291 = { edition: '2026-11-29 出典確認（Web）', checked: '2026-11-29', next: '2027-10' };
    const cp291 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source, scope, ...CPK_META291, op, tp, ep });
    const CPK_ROWS_291 = [
      cp291('magnesium-oxide', /酸化マグネシウム|酸化Mg|マグミット|マグラックス/, '酸化マグネシウムの使用（高マグネシウム血症）',
        ['酸化マグネシウム製剤の製造販売会社『酸化マグネシウム製剤 適正使用に関するお願い －高マグネシウム血症－』（PMDA掲載、2020年8月改訂）', 'PMDA掲載 使用上の注意改訂指示（酸化マグネシウム、2015年10月の掲載資料、本文に日付なし）'],
        '一般条件：酸化マグネシウムを使う人。特に高齢者、腎障害、便秘症、長期の服用。腎機能が正常でも起こりうる。薬の名前だけで高マグネシウム血症と決めない',
        [['吐き気・嘔吐、立ちくらみ、脈の遅さ、血圧、皮膚の赤み、力の入りにくさ、だるさ、眠気、血清Mg値と腎機能、排便の状況', /嘔気|吐き気|嘔吐|立ちくらみ|脈|徐脈|血圧|脱力|倦怠|傾眠|眠気|Mg|マグネシウム|腎|排便/]],
        [['排便の状況を共有し、続ける必要性と量の見直し、血清Mgの確認につなげる。症状があれば早く報告し、服用は指示を確認する', /排便|見直し|血清|報告|指示/]],
        [['本人と家族に、吐き気・脈の遅さ・力の入りにくさ・強い眠気が出たら、服用を止めてすぐ受診するよう伝える', /吐き気|脈|脱力|力|眠気|受診/]]),
      cp291('methotrexate', /メトトレキサート|メソトレキセート|リウマトレックス|メトレート|(?<![A-Za-z])MTX(?![A-Za-z])/, 'メトトレキサートの使用（服用日の取り違えと副作用）',
        ['リウマトレックスカプセル2mg 添付文書（PMDA、2026年3月改訂 第4版）', '日本医療機能評価機構 医療安全情報 No.2（2007年1月）'],
        '一般条件：メトトレキサートを使う人。確認した出典は関節リウマチなどに週単位で使う製剤。がんの治療の用法には当てはめない。量・曜日・休薬は指示と添付文書で確認する',
        [['服用する曜日・回数と休薬の日が指示どおりか、発熱・のどの痛み・咳・息切れ・口内炎・だるさ・出血、下痢や腹痛、尿量と水分摂取、血算・肝機能・腎機能', /曜日|休薬|服用|発熱|咽頭|咳|息切れ|口内炎|倦怠|出血|下痢|腹痛|尿量|水分|血算|WBC|肝|腎/]],
        [['入院時は服用の曜日と休薬の日を確認して共有し、毎日の薬にならないようにする。食事や水分がとれないときは早く医師に報告する', /曜日|休薬|連日|水分|食事|報告/]],
        [['決められた曜日と回数を守り、飲み間違いや発熱・咳・息切れ・口内炎・強いだるさがあればすぐ連絡するよう伝える', /曜日|回数|飲み間違|発熱|咳|息切れ|口内炎|連絡/],
          ['妊娠の希望や可能性があるとき（男女とも）は、事前に主治医へ相談すること', /妊娠|避妊|挙児/]]),
      cp291('oral-bisphosphonate', /ビスホスホネート|ビスフォスフォネート|アレンドロン酸|ボナロン|フォサマック|リセドロン酸|アクトネル|ミノドロン酸|ボノテオ|リカルボン/, 'ビスホスホネートの使用（飲み方と口の中の管理）',
        ['厚生労働省 医薬品・医療機器等安全性情報 No.272（2010年9月）', 'ミノドロン酸錠の患者向け服用説明（くすりの適正使用協議会サイト掲載、2022年6月作成）'],
        '一般条件：ビスホスホネートを使う人。飲み方は確認した飲み薬（ミノドロン酸）の説明で、薬と剤形ごとに違うため各薬の添付文書を確認する。注射薬には飲み方の項目を使わない',
        [['飲み方と飲んだ後の姿勢を守れるか、飲み込みの状態、胸やけや飲み込むときの痛み、歯ぐきの腫れや痛み・あごのしびれ、歯科の受診予定、太ももや付け根の痛み', /服用|姿勢|嚥下|胸やけ|胸痛|歯|あご|顎|しびれ|歯科|大腿|太もも/]],
        [['口の中を清潔に保つ援助をする。抜歯などの歯科治療の予定があれば、医師と歯科で情報を共有する', /口腔|清潔|抜歯|歯科|共有/]],
        [['起きてすぐ飲食の前にコップ1杯（約180mL）の水でかまずに飲み、30分は横にならず飲食や他の薬を避けること（薬ごとの指示を確認する）', /起床|水|30分|横にならない|服用/],
          ['歯科を受診するときは使っている薬を伝え、あごや歯ぐきの異常があれば早く受診すること', /歯科|顎|あご|歯ぐき|受診/]]),
      cp291('cdiff-infection', /クロストリディ?オイデス・?ディフィシル|クロストリジウム・?ディフィシル|ディフィシル感染|偽膜性(?:大)?腸炎|CD(?:トキシン|毒素).{0,4}陽性|(?<![A-Za-z])CDI(?![A-Za-z])(?!.{0,6}(?:陰性|否定|なし|予防))/, 'クロストリディオイデス・ディフィシル感染症',
        ['日本化学療法学会・日本感染症学会『Clostridioides difficile 感染症診療ガイドライン2022』（本文の病態の節と消毒の背景を確認）', '日本環境感染学会『Clostridioides difficile 感染対策ガイド』（2022年9月）を扱ったサラヤ発行の座談会記事（2023年。ガイド本文は未確認）'],
        '一般条件：この感染症の診断か検査陽性の記録がある人。下痢や抗菌薬の使用だけでは当てはめない。隔離の開始と解除は施設の感染対策の決まりに従う',
        [['下痢の回数と便の性状（ブリストルスケール）、腹痛、腹部の張り、発熱、水分の出入りと脱水の徴候、抗菌薬の使用', /下痢|便|ブリストル|腹痛|膨満|発熱|水分|脱水|抗菌薬/]],
        [['施設の決まりに沿って接触予防策を行い、ケアの後は石けんと流水で手を洗う（芽胞にはアルコールが効きにくい）', /接触予防|手洗い|石けん|流水|手袋|ガウン/],
          ['環境の消毒は、芽胞に有効な薬（次亜塩素酸ナトリウムなど）を施設の決まりに沿って使う。肛門周りの皮膚を保護し、水分の管理を支える', /消毒|次亜塩素酸|皮膚|水分/]],
        [['本人と家族に石けんと流水の手洗いを伝え、腹痛の悪化・腹部の張り・発熱があれば知らせてもらう', /手洗い|腹痛|張り|発熱|知らせ/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_291);
    // v.292: SGLT2 inhibitors, metformin, heat illness, cardiac catheterization. Points are limited to what the listed sources state (checked 2026-11-29); doctor-ordered actions stay 「指示に従う」.
    const CPK292_META = { edition: '2026-11-29 公開資料の確認', checked: '2026-11-29', next: '2027-10' };
    const cpk292 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source, scope, ...CPK292_META, op, tp, ep });
    const CPK_ROWS_292 = [
      cpk292('sglt2-inhibitor', /SGLT-?2阻害(?:薬|剤)|ダパグリフロジン|エンパグリフロジン|カナグリフロジン|イプラグリフロジン|ルセオグリフロジン|トホグリフロジン|フォシーガ|ジャディアンス|カナグル|スーグラ|ルセフィ|デベルザ/, 'SGLT2阻害薬',
        ['SGLT2阻害薬の適正使用に関する委員会「SGLT2阻害薬の適正使用に関するRecommendation」（2016年5月）'],
        '一般条件：この薬を使っている人（糖尿病以外の目的を含む）。低血糖の併用の注意は糖尿病の治療中の人に当てはまる。休薬と再開は指示と最新の添付文書で確認する',
        [['体のだるさ・吐き気・嘔吐・体重の減少（血糖が高くなくてもケトアシドーシスのことがある。指示に応じてケトン体を確認する）', /だる|倦怠|悪心|吐き気|嘔吐|体重|ケトン/],
         ['水分の摂取と尿量、脱水の徴候、ヘマトクリット、利尿薬の併用', /水分|尿量|脱水|口渇|Ht|ヘマトクリット|利尿薬/],
         ['排尿時の痛み・頻尿・発熱、陰部のかゆみ、皮膚の発疹（口の中などの粘膜の皮疹を含む）', /排尿|頻尿|発熱|陰部|かゆ|発疹|皮疹|粘膜/],
         ['食事の量（極端な糖質制限の有無）と、インスリンやSU薬との併用時の低血糖', /食事|糖質|低血糖|血糖|インスリン|SU薬/]],
        [['発熱・下痢・嘔吐・食欲がないとき（シックデイ）は、休薬の指示を確認して報告する', /シックデイ|休薬|報告|指示/],
         ['陰部の清潔を支え、感染や皮疹の症状があれば早めに報告する', /清潔|陰部|感染|皮疹|報告/]],
        [['指示に合わせた水分のとり方、シックデイの休薬と連絡の仕方を本人と家族に伝えること', /水分|シックデイ|休薬|連絡/],
         ['だるさ・吐き気・発疹・排尿の症状は早めに知らせること', /だる|吐き気|発疹|排尿|知らせ/]]),
      cpk292('metformin', /メトホルミン|メトグルコ|グリコラン|ビグアナイド/, 'メトホルミン（乳酸アシドーシスの予防）',
        ['ビグアナイド薬の適正使用に関する委員会「メトホルミンの適正使用に関するRecommendation」（2020年3月18日改訂）'],
        '一般条件：この薬を使っている人。まれだが重い乳酸アシドーシスの危険因子を確かめる。中止と再開は医師の指示と最新の添付文書で確認する',
        [['腎機能（eGFR）の推移と、利尿薬・降圧薬（RAS阻害薬）・NSAIDsなど腎機能に影響する薬', /eGFR|腎|利尿薬|RAS|NSAID/],
         ['脱水につながる状態（嘔吐・下痢・食事や水分がとれない）、飲酒の量、心臓・肺・肝臓の状態、手術の予定', /脱水|嘔吐|下痢|食事|水分|飲酒|アルコール|心|肺|肝|手術/]],
        [['ヨード造影剤の検査や手術の前後は、休薬と再開の指示を確認する（再開の前に腎機能の確認が必要なことがある）', /造影|手術|休薬|再開|腎機能|指示/],
         ['脱水やシックデイがあるときは服薬の扱いを確認して報告する', /脱水|シックデイ|服薬|報告/]],
        [['食事や水分がとれない・下痢や嘔吐があるときは服薬を中止して主治医に相談する指示を、本人と必要に応じて家族と確認すること', /シックデイ|下痢|嘔吐|相談|家族/],
         ['水分のとり方と飲酒の注意', /水分|飲酒|アルコール/]]),
      cpk292('heat-illness', /熱中症|熱射病|熱疲労|熱けいれん(?!性)|熱失神/, '熱中症',
        ['日本救急医学会「熱中症診療ガイドライン2024」（本文の前半を確認）'],
        '一般条件：熱中症の診断や疑いの記録がある人。暑い環境の後の高体温や意識の変化でも、ほかの原因を除いて判断するのは医師',
        [['意識の状態、体温（深部体温は指示に応じて）、けいれん、血圧・脈拍', /意識|JCS|GCS|体温|けいれん|血圧|脈拍/],
         ['めまい・立ちくらみ・大量の汗・口の渇き・筋肉痛・こむら返り・頭痛・吐き気・だるさ、水分の摂取と尿量', /めまい|立ちくら|発汗|汗|口渇|筋肉痛|こむら|頭痛|嘔吐|倦怠|水分|尿/],
         ['腎機能・肝機能・血液の固まり方の検査値', /腎|Cr|肝|AST|ALT|凝固|血小板/],
         ['起きた場所と暑さ、冷房の使用、独居、持病と薬（利尿薬・降圧薬・抗精神病薬・抗うつ薬など）', /暑|屋外|冷房|エアコン|独居|持病|薬/]],
        [['涼しい場所で休めるようにし、水分と電解質の補給や体を冷やす治療を指示に沿って支える。意識の障害があればすぐに報告する', /涼し|冷却|冷や|水分|電解質|意識|報告/]],
        [['暑さ指数（WBGT）や熱中症警戒アラートを参考にした予防、冷房の使用と、指示に合わせた水分のとり方を本人と家族に伝えること', /WBGT|暑さ指数|アラート|冷房|エアコン|水分|予防/]]),
      cpk292('cardiac-catheterization', /心臓カテーテル|心カテ(?!ーテル室の見学)|冠(?:動脈|状動脈)造影|(?<![A-Za-z])(?:PCI|CAG)(?![A-Za-z])|経皮的冠(?:動脈|状動脈)(?:インターベンション|形成術)/, '心臓カテーテル検査・治療（合併症の観察）',
        ['MSDマニュアル プロフェッショナル版「心臓カテーテル法」（2024年7月更新）'],
        '一般条件：心臓カテーテルの検査・治療の前後の人。安静の時間・固定・抗血栓薬の扱いは、この出典に定めがないため施設の手順と指示に従う',
        [['穿刺部の出血・血腫・腫れ・拍動するしこり・痛み', /穿刺|出血|血腫|腫脹|腫れ|拍動|疼痛/],
         ['穿刺した側の手足の色・冷たさ・しびれ・脈の触れ方', /末梢|足背動脈|橈骨|冷感|しびれ|色|脈/],
         ['造影剤の反応（じんましん・吐き気・血圧低下・呼吸の変化）と、胸痛・脈の乱れ・神経の症状', /じんましん|蕁麻疹|悪心|血圧|呼吸|胸痛|不整脈|麻痺|意識/],
         ['腎機能（クレアチニン）と尿量（造影後24〜48時間以降の悪化に注意）、腎臓の病気・糖尿病', /Cr|クレアチニン|eGFR|尿量|腎|糖尿病/]],
        [['出血・血腫の増大や手足の冷たさ・脈の減弱があればすぐに報告し、指示に沿って圧迫などを行う', /報告|圧迫|出血|冷感|脈/],
         ['指示された安静と水分・輸液の管理を支える', /安静|水分|輸液|指示/]],
        [['穿刺部の腫れや出血、手足のしびれ、胸の痛み、息苦しさはすぐ知らせること', /穿刺|出血|しびれ|胸|息苦し|知らせ/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_292);
    // v.294 (checked 2026-11-30): home oxygen fire safety and intestinal stoma care. General conditions only.
    const cp294 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source, scope, edition: 'v.294', checked: '2026-11-30', next: '2027-10', op, tp, ep });
    const CPK_ROWS_294 = [
      cp294('home-oxygen-fire', /在宅酸素|(?<![A-Za-z])HOT(?![A-Za-z]).{0,6}(?:導入|使用|療法)|酸素濃縮(?:装置|器)|液化酸素/, '在宅酸素療法（火気の安全）', ['厚生労働省「在宅酸素療法における火気の取扱いについて」（令和8年7月7日更新）'],
        '在宅酸素療法を使っている、または導入予定のとき。火気の安全だけを扱う。流量や吸入時間は医師の指示に従う',
        [['喫煙の習慣と家族の喫煙、調理・暖房など自宅で使う火気、装置と火気の距離', /喫煙|たばこ|火気|調理|暖房|距離/]],
        [['本人と家族の生活に合わせて、装置の周りに火気を置かない配置と過ごし方を一緒に確認する', /火気|配置|確認|家族/]],
        [['酸素の吸入中は喫煙せず、装置の周囲2m以内に火気を置かないこと、取扱説明書と医師の指示どおりに使えば過度に恐れなくてよいことを本人と家族に伝える', /喫煙|2m|火気|取扱説明書|指示/]]),
      cp294('intestinal-stoma', /(?<!尿路)(?:ストーマ|ストマ)(?!.{0,4}(?:閉鎖術後|予定なし))|人工肛門|イレオストミー|コロストミー/, '消化管ストーマ（人工肛門）のケア', ['四国がんセンター『消化管ストーマをつくられる方へ』（2025年5月改訂）', '看護roo!「ストーマケアの基本」（2022年2月）'],
        '消化管ストーマがある、または造設予定のとき。尿路ストーマには使わない。装具の交換間隔や孔の大きさは装具と施設の指導を優先する',
        [['ストーマの色・つや・腫れ・出血（黒ずみや灰色は壊死の可能性があるため早く報告する）', /色|腫れ|出血|黒ずみ|壊死/],
         ['周囲の皮膚（発赤・びらん・かぶれ・ふやけ）、便の性状と量、装具からの漏れ', /皮膚|発赤|びらん|かぶれ|便|漏れ/],
         ['小腸ストーマでは排液の量、水分摂取、尿量などの脱水の徴候', /排液|水分|尿量|脱水/]],
        [['便をためすぎないうちに捨て、面板はやさしくはがして泡でこすらず洗い、ストーマの大きさに合わせて装具を調整する', /捨て|面板|洗|装具/],
         ['本人の受け止めに合わせて、見る・触れる・交換する段階を追い、家族もケアできるよう支える', /受け止め|段階|家族|交換/]],
        [['ストーマの色の変化、止まらない出血、皮膚の異常や漏れが続くときは相談すること、相談できる外来や制度の窓口', /色|出血|皮膚|漏れ|相談/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_294);
    // v.295 (checked 2026-11-30): chest drain, tracheostomy tube, refeeding syndrome, sulfonylurea. General conditions only.
    const cp295 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source, scope, edition: 'v.295', checked: '2026-11-30', next: '2027-10', op, tp, ep });
    const CPK_ROWS_295 = [
      cp295('chest-drain', /胸腔ドレ(?:ーン|ナージ)(?!.{0,4}抜去(?:後|済))|胸腔チューブ(?!.{0,4}抜去(?:後|済))/, '胸腔ドレーン（出血・空気漏れ・チューブの管理）', ['PMDA 医療安全情報 No.60「胸腔ドレーン取扱い時の注意について」（2020年8月）', '看護roo!「胸腔ドレナージ」（照林社『ドレーン・カテーテル・チューブ管理完全ガイド』転載、2015年刊の内容）'],
        '胸腔ドレーンが入っているとき。吸引圧・クランプ・ミルキング・抜去は医師の指示と施設の手順に従う',
        [['呼吸の状態、バイタルサイン、皮下気腫の有無と広がり', /呼吸|バイタル|血圧|脈拍|SpO2|皮下気腫/],
         ['排液の量と性状（血性の排液の増加は出血を考えて早く報告する。凝血で詰まると排液が減ったように見えることがある）', /排液|血性|出血|凝血|閉塞/],
         ['水封室の呼吸性移動とエアリークの有無、刺入部の皮膚、チューブの屈曲・ずれ', /呼吸性移動|エアリーク|刺入部|屈曲|ずれ|固定/]],
        [['排液ボトルを倒さない位置に置き、移動や体位変換の前後でチューブの屈曲・ずれ・接続を確認する', /ボトル|屈曲|ずれ|接続|移動|体位/], ['エアリークや気胸があるときは自己判断でクランプしない。クランプやミルキングは指示と手順に従う', /クランプ|ミルキング|指示|手順/]],
        [['息苦しさ・胸の痛みが強くなる、チューブが引っ張られた・抜けかけたときはすぐ知らせることを本人に伝える', /息苦し|胸の痛み|胸痛|抜け|知らせ/]]),
      cp295('tracheostomy', /気管切開(?!.{0,6}(?:閉鎖(?:後|済)|予定(?:は)?なし|希望しない|しない))|気管(?:切開)?カニューレ|気管切開(?:チューブ|孔)/, '気管切開チューブ（逸脱・閉塞の予防）', ['日本医療安全調査機構 医療事故の再発防止に向けた提言 第4号（2018年6月。CareNetの紹介記事で確認、原典本文は未確認）', 'PMDA 医療安全情報 No.1「気管切開術後1週間のリスク管理」（2012年9月）・No.66「気管切開チューブの取扱い時の注意について（その2）」（2023年10月）'],
        '気管切開があるとき。造設後の早い時期（瘻孔が安定する前）は特に逸脱に注意する。吸引・交換・抜けたときの手順は施設の手順と医師の指示に従う',
        [['呼吸の状態と呼吸音、胸の上がり、SpO2、人工呼吸器の作動の異常', /呼吸|胸郭|胸の上が|SpO2|人工呼吸器/],
         ['チューブの固定の状態と抜けかけ（カフが見える、呼吸状態の異常は逸脱・迷入を疑う）、分泌物の量と性状、吸引の抵抗、出血', /固定|抜けかけ|カフ|逸脱|分泌物|吸引|出血/]],
        [['体位変換や移動では回路の張力がかからないようにし（外せる接続は指示と手順に沿って外す）、必要な人数で1人がチューブを保持する', /体位|移動|回路|張力|保持/], ['抜けかけたチューブは無理に押し込まず、すぐに応援と医師を呼び、決められた気道確保の手順に移る', /押し込|応援|医師|手順|気道確保/], ['内筒のある複管式では、内筒を外した外筒だけを長時間使わない', /内筒|外筒|複管/]],
        [['息苦しさやチューブのずれを感じたときの知らせ方を、声が出せないことに合わせて本人・家族と決める', /知らせ|息苦し|ずれ|合図|伝え方|呼び出し/]]),
      cp295('refeeding-risk', /リフィーディング|再栄養症候群/, 'リフィーディング症候群（栄養を再開するときの電解質の観察）', ['東北大学病院NST 栄養ひろば No.48「リフィーディング症候群」（2021年9月）', '西新潟中央病院 NST NEWS 第108号（2023年9月。英国NICEの基準を引用）'],
        'リフィーディング症候群の危険が指摘されている、または疑われるとき。投与エネルギー量・電解質とビタミンB1の補充は医師の指示に従う',
        [['長い絶食や摂取不足の期間、体重の減り方、BMI、飲酒の状況', /絶食|摂取不足|体重|BMI|飲酒|アルコール/],
         ['栄養の再開後のリン・カリウム・マグネシウムと血糖の推移', /リン|カリウム|マグネシウム|電解質|血糖/],
         ['脈の乱れ、浮腫、呼吸の状態、意識の変化、けいれん', /脈|不整脈|浮腫|呼吸|意識|けいれん|痙攣/]],
        [['栄養は指示された量と速さで始めて段階的に増やし、検査と電解質の補正の予定を多職種で共有する', /指示|速さ|段階|漸増|多職種|NST/]],
        [['急にたくさん食べると体の中の電解質が乱れることがあるため、量を少しずつ増やすことを本人と家族に伝える', /少しずつ|電解質|家族|量/]]),
      cp295('sulfonylurea', /スルホニル尿素|スルホニルウレア|SU(?:薬|剤)|グリメピリド|アマリール|グリクラジド|グリミクロン|グリベンクラミド|オイグルコン/, 'スルホニル尿素薬の使用（低血糖の再発と遷延）', ['厚生労働省 重篤副作用疾患別対応マニュアル「低血糖」（平成23年3月制定、平成30年6月改定。以後の改定は未確認）'],
        'スルホニル尿素薬を使っているとき。用量の変更・中止は医師が判断する',
        [['食事の遅れや量の減少、体調不良の日（シックデイ）、運動、飲酒、腎機能・肝機能、併用薬', /食事|摂取|シックデイ|運動|飲酒|腎|肝|併用/],
         ['冷や汗・動悸・手の震え・強い空腹感と、ぼんやりする・ふだんと違う言動などの意識の変化（高齢者は前触れが目立たないことがある）', /冷や汗|動悸|震え|ふるえ|空腹|意識|言動|ぼんやり/]],
        [['低血糖を疑ったら速やかに血糖を測り、指示に沿って対応する。いったん回復しても再び下がることがあるため観察を続ける', /血糖|指示|再び|再発|観察/]],
        [['症状があるときの糖分のとり方（α-グルコシダーゼ阻害薬を併用中はブドウ糖）、よくならない・口からとれないときは受診すること、家族の対応', /糖分|ブドウ糖|受診|家族/], ['食事がとれない日の薬の扱いを、あらかじめ医師に確認しておくこと', /食事がとれない|シックデイ|薬|医師|確認/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_295);
    // v.296 (checked 2026-11-30): shock, choking, accidental hypothermia, immune checkpoint inhibitors. General conditions only.
    const cp296 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source, scope, edition: 'v.296', checked: '2026-11-30', next: '2027-10', op, tp, ep });
    const CPK_ROWS_296 = [
      cp296('shock', /(?:出血性|敗血症性|心原性|循環血液量減少性|血液量減少性|神経原性|閉塞性|血液分布異常性)ショック(?!.{0,6}(?:なし|ない|否定|既往))|ショック(?:状態|バイタル|指数|の徴候|の兆候|の疑い|のリスク)(?!.{0,4}(?:なし|ない|否定))/, 'ショック（早期発見と急変対応）', ['MSDマニュアル プロフェッショナル版「ショック」（2024年5月改訂、2024年9月更新）'],
        '循環のショックが起きている、または疑われるとき。気持ちの衝撃を表す「ショック」には使わない。輸液・酸素・薬剤は医師の指示と施設の急変時の手順に従う',
        [['意識の変化（ぼんやりする・混乱）、脈の速さと強さ、呼吸の速さ、血圧のふだんの値からの低下（早い時期は血圧が下がらないことがある）', /意識|脈|呼吸|血圧/],
         ['手足の冷たさ・蒼白・湿り、チアノーゼ、毛細血管の再充満の遅れ（敗血症などでは皮膚が温かいことがある）', /冷た|蒼白|湿り|チアノーゼ|毛細血管|皮膚/],
         ['尿量の減少、SpO2、体温、出血や体液の喪失の量、乳酸などの検査値の推移', /尿量|SpO2|体温|出血|喪失|乳酸/]],
        [['疑ったら応援と医師をすぐに呼び、気道と呼吸を確認して、指示に沿った酸素・静脈路の確保と観察の継続を準備する', /応援|医師|気道|呼吸|酸素|静脈路/], ['保温し、飲食は止め、嘔吐があるときは誤嚥しないように顔を横に向ける', /保温|飲食|嘔吐|誤嚥|横/]],
        [['冷や汗、強いだるさ、意識が遠くなる感じがあるときはすぐ知らせることを本人と家族に伝える', /冷や汗|だるさ|意識|知らせ/]]),
      cp296('choking', /気道異物|(?:餅|もち|食物|食べ物|食片|異物)(?:を|が)?(?:のど|喉|気道)?(?:に|を)?(?:詰まら|詰ま(?:り|った|る))|窒息(?:(?:の)?(?:危険|リスク|恐れ|おそれ|既往)(?!.{0,4}(?:なし|ない))|した(?:こと)?|しかけ)/, '窒息（気道異物の予防と対応）', ['日本医師会 救急蘇生法「気道異物除去の手順」（掲載ページに日付なし。救急蘇生法の指針2020に準拠と記載。以後の指針は未確認）'],
        '食物や異物で気道が詰まる危険がある、または起きたとき。食事の形態は嚥下の評価と指示で決める',
        [['食事中のむせ、のみ込み、口に残る食べ物、一口の量と食べる速さ、食べるときの姿勢と覚醒の状態', /むせ|のみ込|口に残|一口|速さ|姿勢|覚醒/],
         ['声が出ない、のどをつかむ仕草、強い咳ができない、顔色の急な変化（窒息のサイン）', /声が出|のどをつか|咳|顔色/]],
        [['反応がある窒息では、応援を呼び、背部叩打を行い、取れなければ腹部突き上げを行う（妊婦と乳児には腹部突き上げをしない）', /背部叩打|腹部突き上げ|応援/], ['反応がなくなったら心肺蘇生を始める。見えない異物を指で探らない', /心肺蘇生|指で探/], ['腹部突き上げをした後は、内臓を傷めていないか医師の診察につなぐ', /診察|内臓/]],
        [['食べやすい形と大きさ、少量ずつよくかんで食べること、食事中は見守ることを本人と家族に伝える', /形|大きさ|少量|かんで|見守/]]),
      cp296('accidental-hypothermia', /(?<!新生児(?:の)?)(?:偶発性低体温|低体温症)(?!.{0,4}(?:予防|なし|ない|否定))/, '偶発性低体温症（復温中の急変の観察）', ['MSDマニュアル プロフェッショナル版「低体温症」（2024年11月改訂）'],
        '寒さなどで深部体温が35℃未満に下がっている、または疑われるとき。治療として行う体温管理には使わない。復温の方法と速さは医師の指示に従う',
        [['深部体温の推移（口の中の体温だけで判断せず、低い温度まで測れる体温計と指示された部位で測る）', /深部体温|体温計/],
         ['ふるえ（進むと弱まる）、意識と言動の変化、呼吸・脈・血圧、心電図の不整脈（復温中も急変することがある）', /ふるえ|意識|呼吸|脈|血圧|心電図|不整脈/],
         ['原因と背景（濡れた衣服、動けず寒い所にいた時間、低血糖、脳卒中、けが、飲酒や薬、高齢）', /濡れ|寒い|低血糖|脳卒中|飲酒|高齢/]],
        [['濡れた衣服を脱がせて乾いた布と毛布で覆う。体は静かに扱う', /濡れた衣服|毛布|静かに/], ['中等度以上では手足を先に温めない（血圧が下がることがある）。体幹の加温と輸液は指示に沿って行う', /手足|体幹|加温|指示/]],
        [['寒い時期は室温と衣類を整え、動けないときや濡れたときに早く助けを呼べる方法を本人と家族で決める', /室温|衣類|濡れ|助け/]]),
      cp296('immune-checkpoint', /免疫チェックポイント阻害|ニボルマブ|オプジーボ|ペムブロリズマブ|キイトルーダ|アテゾリズマブ|テセントリク|デュルバルマブ|イミフィンジ|イピリムマブ|ヤーボイ|アベルマブ|バベンチオ/, '免疫チェックポイント阻害薬（免疫に関連する副作用の早期発見）', ['厚生労働省「免疫チェックポイント阻害薬による免疫関連有害事象対策マニュアル」（令和4年2月作成、同年7月誤記訂正。PMDA掲載）'],
        '免疫チェックポイント阻害薬の投与を受けている、または受けたことがあるとき。投与の中断や副作用の治療は医師が判断する',
        [['咳・息苦しさ・発熱とSpO2（間質性肺炎）、下痢の回数・血便・腹痛（大腸炎）', /息苦し|SpO2|下痢|血便|腹痛/],
         ['口の渇き・多飲・多尿と血糖（1型糖尿病）、強いだるさ・食欲低下・血圧低下（甲状腺・下垂体・副腎の障害）', /口の渇き|多飲|多尿|血糖|だるさ|食欲/],
         ['力の入りにくさ・まぶたが下がる・筋肉痛とCK（筋炎・重症筋無力症）、皮膚や目・口の異常、意識の変化、肝機能・腎機能の検査値', /力の入り|まぶた|筋肉痛|CK|皮膚|意識|肝|腎/]],
        [['症状の出る時期は臓器ごとに違い、遅れて出ることもあるため、投与歴を共有し、新しい症状は早く医師へ報告する', /時期|投与歴|報告/]],
        [['息苦しさ・咳、下痢や血便、強いだるさ、のどの渇き、脱力などがあれば次の受診を待たず連絡すること、ほかの医療機関でも投与歴を伝えること', /息苦し|下痢|だるさ|渇き|脱力|連絡|投与歴/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_296);
    // v.297 (checked 2026-11-30): influenza, drug-resistant bacteria / contact precautions, chronic subdural haematoma, clopidogrel. General conditions only.
    const cp297 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source, scope, edition: 'v.297', checked: '2026-11-30', next: '2027-10', op, tp, ep });
    const CPK_ROWS_297 = [
      cp297('influenza', /インフルエンザ(?!菌|桿菌|(?:ウイルス)?ワクチン|の?予防接種|予防|の?既往|(?:抗原)?(?:検査)?(?:は)?(?:陰性|なし))/, 'インフルエンザ',
        ['厚生労働省「令和8年度冬季 急性呼吸器感染症（ARI）への総合対策に関するQ&A」（令和8年度）'], 'インフルエンザにかかった、または疑うとき。予防接種の記録だけの場面には使わない。異常行動の対応は小児・未成年が対象',
        [['体温、頭痛・関節痛・筋肉痛、呼吸の苦しさ、意識のおかしさ、水分の摂取', /体温|頭痛|関節痛|筋肉痛|呼吸|意識|水分/],
         ['高齢者や免疫が低下した人は、細菌性肺炎を合併していないか（咳・痰・呼吸の変化）', /肺炎|咳|痰|呼吸/],
         ['小児・未成年は、突然走り出す・部屋から出ようとするなどの異常行動', /異常行動|走り|部屋から|ウロウロ/]],
        [['休養と水分補給を支え、咳エチケットと手指衛生、指示された感染対策を行う', /休養|水分|咳エチケット|手指衛生|感染対策/],
         ['小児・未成年は少なくとも発熱から2日間は転落を防ぐ環境を整え、一人にしない', /転落|一人にしない|環境|施錠/]],
        [['呼吸が苦しい・意識がおかしいときは早めに知らせること、薬は指示された量と期間を守ること', /呼吸|意識|知らせ|薬|期間/],
         ['小児の家族には、異常行動は薬の有無や種類にかかわらず起こりうることと、自宅での見守り方を伝えること', /異常行動|見守|家族/]]),
      cp297('resistant-bacteria', /MRSA|薬剤耐性菌|多剤耐性|接触(?:感染)?予防策/, '薬剤耐性菌・接触予防策',
        ['厚生労働省 院内感染対策講習会資料「標準予防策と経路別予防策」（発行日未確認）', '厚生労働省「医療機関等における院内感染対策に関する留意事項」（通知番号・日付未確認）'], '標準予防策と接触予防策の一般的な内容。菌の種類ごとの扱い（MRSAの保菌と感染の区別、解除の条件など）は出典で確認できていないため、施設の感染対策の手順に従う',
        [['菌の検出部位、排液・痰・便などの飛散や漏れの状況、感染の徴候（発熱、局所の所見）', /部位|排液|痰|便|感染|発熱/],
         ['隔離や個室に伴う本人の気持ち、活動や面会への影響', /隔離|個室|気持ち|活動|面会/]],
        [['患者に触れる前後などの手指衛生と、手袋を外した後の手指衛生を行う', /手指衛生/],
         ['指示と手順に沿って手袋・ガウンを使い、器材とよく触れる場所の清掃を行う', /手袋|ガウン|器材|清掃|清拭/]],
        [['本人と家族に、手指衛生と対策が必要な理由を分かる言葉で説明すること', /手指衛生|説明|理由/]]),
      cp297('chronic-subdural-hematoma', /慢性硬膜下血腫(?!.{0,6}(?:なし|否定|既往))/, '慢性硬膜下血腫',
        ['MSDマニュアル家庭版「頭蓋内血腫」（2024年10月最終更新）'], '慢性硬膜下血腫があるか疑われるとき。高齢者では打撲を覚えていないことがあり、認知症のような症状だけで認知症と決めない。急性の血腫や抗血栓薬の中止・再開の判断はこの行の範囲外',
        [['頭痛、眠気の波、混乱、記憶の変化を、ふだんの様子と比べて確認する', /頭痛|眠気|混乱|記憶|意識/],
         ['片側の手足の力の入りにくさ、言葉の出にくさ', /片側|麻痺|脱力|言葉|発話/],
         ['抗凝固薬・抗血小板薬の服用、飲酒、転倒や打撲の有無', /抗凝固|抗血小板|飲酒|転倒|打撲/],
         ['手術で排液した後は、症状の再び現れる変化（再発）', /再発|術後|排液|ドレーン/]],
        [['変化に気づいたら速やかに報告し、転倒を防ぐ環境を整える', /報告|転倒|環境/]],
        [['家族に、頭痛・眠気・混乱・手足の動かしにくさが出たら早めに受診や相談をすること', /家族|頭痛|眠気|混乱|相談|受診/]]),
      cp297('clopidogrel', /(?:クロピドグレル|プラビックス)(?!.{0,6}(?:中止|休薬|なし))/, '抗血小板薬（クロピドグレル）',
        ['クロピドグレル錠「ケミファ」電子添文（2026年11月改訂 第2版）'], 'クロピドグレルを内服しているとき。他の抗血小板薬は各添付文書を確認する。中止・休薬の判断は医師が行う（手術では14日以上前の中止が望ましいとされるが、自己判断で止めない）',
        [['鼻・歯ぐき・皮下の出血、黒色便、尿の色などの出血の徴候', /出血|黒色便|尿|紫斑|皮下/],
         ['頭痛、悪心・嘔吐、意識の変化、片側の麻痺（頭蓋内出血の初期症状）', /頭痛|悪心|嘔吐|意識|麻痺/],
         ['倦怠感・紫斑、咳・呼吸困難・発熱、筋肉痛・脱力などの重い副作用の徴候と血液検査', /倦怠|紫斑|咳|呼吸|発熱|筋肉痛|脱力|血液検査/],
         ['抗凝固薬・アスピリン・NSAIDs・SSRIなど、出血を増やしうる薬の併用', /併用|抗凝固|アスピリン|NSAIDs|SSRI/]],
        [['出血や打撲を防ぐ援助を行い、手術や処置の予定があれば服用を医師に伝える', /出血|打撲|手術|処置|医師/]],
        [['出血しやすくなること、異常な出血は医師に連絡し、他の医療機関では服用を伝えること', /出血|連絡|他院|医療機関|伝え/],
         ['錠剤はPTPシートから取り出して飲むこと', /PTP|シート/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_297);
    // v.298 (checked 2026-11-30): in-hospital oxygen therapy, NPPV, IV vancomycin / gentamicin, levetiracetam, bisoprolol. General conditions only.
    const cp298 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source, scope, edition: 'v.298', checked: '2026-11-30', next: '2027-10', op, tp, ep });
    const CPK_ROWS_298 = [
      cp298('oxygen-therapy', /(?<!在宅|高圧)(?:酸素(?:療法(?!.{0,4}指導)|投与|吸入|マスク)|経鼻酸素|鼻(?:腔)?カニュ[ーレラ]|リザーバー(?:付き?)?マスク|ベンチュリー?マスク)(?!.{0,6}(?:中止|終了|離脱|不要|なし))/, '酸素療法（院内）',
        ['日本呼吸ケア・リハビリテーション学会誌 32巻3号「酸素療法の基礎からハイフローまで」p.288-292（2024年公開）', '日本呼吸器学会『Q&A パルスオキシメータハンドブック』（2014年4月）'], '医師の指示で酸素を投与しているとき。流量・器具・目標SpO2は指示に従う。人工呼吸器と在宅酸素の火気の安全は扱わない',
        [['指示された器具と流量（器具には使える流量の範囲がある）、呼吸数、呼吸の仕方、SpO2', /器具|流量|呼吸|SpO2/],
         ['CO2がたまりやすい人（II型呼吸不全など）は、頭痛、眠気、意識の変化、ふるえ、発汗と血液ガス（SpO2だけではCO2の貯留は分からない）', /頭痛|眠気|傾眠|意識|ふるえ|振戦|発汗|血液ガス|CO2/],
         ['SpO2の値を、プローブの装着、体の動き、末梢の冷えや低血圧、爪の装飾の影響と合わせて読む', /プローブ|体動|末梢|冷感|血圧|爪|マニキュア/],
         ['鼻の粘膜の刺激と、プローブをつけた部位の皮膚', /鼻|粘膜|皮膚|部位/]],
        [['指示の範囲で器具と流量を保ち、意識や呼吸の変化があれば速やかに報告する', /流量|器具|意識|呼吸|報告/],
         ['プローブの装着部位を定期的に替える（長時間の固定で低温やけどが起こることがある）', /部位|装着|やけど|熱傷/]],
        [['流量を自分で変えないこと、息苦しさ・頭痛・強い眠気があれば知らせること', /流量|息苦し|頭痛|眠気|知らせ/]]),
      cp298('nppv', /NPPV|NIPPV|非侵襲的(?:陽圧)?(?:換気|人工呼吸)|BiPAP|バイパップ/, 'NPPV（非侵襲的陽圧換気）',
        ['日本呼吸器学会『NPPV（非侵襲的陽圧換気療法）ガイドライン改訂第2版』（2015年、総論1〜3）'], 'NPPVを使っている、または開始するとき。挿管への切り替え基準は出典の該当部分を確認できていないため医師の判断と施設の手順による。睡眠時無呼吸のCPAPは扱わない',
        [['意識、呼吸、血液ガス（SpO2だけではCO2の状態は分かりにくい）、マスクを続けられるか', /意識|呼吸|血液ガス|マスク|継続/],
         ['口やマスクからの空気の漏れ、呼気の出口が痰などでふさがれていないか', /漏れ|リーク|呼気|痰/],
         ['空気を飲み込むことによる腹部の張り、マスクが当たる部位の皮膚の圧迫、口の乾き', /腹部|膨満|張り|皮膚|圧迫|乾/]],
        [['マスクの合い方と固定を確認し、強い漏れが続く・耐えられないときは医師や担当者へ報告する', /マスク|固定|漏れ|リーク|報告/]],
        [['本人と家族に目的と付け方を説明して意向を確かめ、苦しさや痛みを知らせてもらうこと', /目的|説明|意向|苦し|痛み|知らせ/]]),
      cp298('vancomycin-iv', /(?:バンコマイシン|(?<![A-Za-z])VCM(?![A-Za-z]))(?!.{0,6}(?:耐性|感受性|散|内服|経口|中止|終了|なし))/, 'バンコマイシン（点滴静注）',
        ['バンコマイシン塩酸塩点滴静注用「VTRS」電子添文（2025年11月改訂 第3版）'], 'バンコマイシンを点滴しているとき。内服（散剤）や耐性の記録には使わない。投与量と血中濃度の判断は医師・薬剤師が行う',
        [['点滴中の顔・首・体幹の赤みやかゆみ、血圧低下、息苦しさ（速い点滴で起こりやすい反応やアナフィラキシー）', /赤み|発赤|紅潮|かゆみ|掻痒|血圧|息苦し|呼吸/],
         ['尿量と腎機能、血中濃度の測定の予定と結果、腎に影響する薬（アミノグリコシド系など）の併用', /尿量|腎|血中濃度|TDM|併用/],
         ['耳鳴り、聞こえにくさ、めまい', /耳鳴|聞こえ|難聴|聴力|めまい/],
         ['刺入部の痛み・腫れ・漏れ、発疹、下痢', /刺入部|血管痛|腫れ|漏れ|発疹|下痢/]],
        [['指示された時間（添付文書では60分以上）で点滴し、開始直後はそばで様子を確かめる', /60分|時間|点滴|開始/]],
        [['点滴中の赤み・かゆみ・息苦しさ、耳鳴りや聞こえにくさはすぐに知らせること', /赤み|かゆみ|息苦し|耳鳴|聞こえ|知らせ/]]),
      cp298('gentamicin-injection', /(?:ゲンタマイシン|ゲンタシン注)(?!.{0,6}(?:軟膏|クリーム|点眼|耐性|感受性|中止|終了|なし))/, 'ゲンタマイシン（注射）',
        ['ゲンタシン注 電子添文（2026年4月改訂 第2版）'], 'ゲンタマイシンの注射を使っているとき。塗り薬・点眼には使わない。ほかのアミノグリコシド系は各添付文書を確認する',
        [['耳鳴り、聞こえにくさ、めまい（聴力は高い音から落ちることがある）', /耳鳴|聞こえ|難聴|聴力|めまい/],
         ['尿量、腎機能、血中濃度の結果（高齢者、腎機能の低下、長期・大量の投与で注意）', /尿量|腎|血中濃度/],
         ['ループ利尿薬・バンコマイシン・筋弛緩薬などの併用と、呼吸の弱まり', /利尿薬|バンコマイシン|筋弛緩|併用|呼吸/]],
        [['指示された時間をかけて点滴し（添付文書では30分〜2時間）、急速に入れない', /時間|30分|点滴|急速/]],
        [['耳鳴り・聞こえにくさ・ふらつきに気づいたら知らせること。本人や家族に同じ系統の薬で難聴が起きたことがあれば伝えること', /耳鳴|聞こえ|ふらつき|家族|知らせ|伝え/]]),
      cp298('levetiracetam', /(?:レベチラセタム|イーケプラ)(?!.{0,6}(?:中止|終了|なし))/, '抗てんかん薬（レベチラセタム）',
        ['イーケプラ錠 電子添文（2026年3月改訂 第6版）'], 'レベチラセタムを使っているとき。ほかの抗てんかん薬は各添付文書を確認する。減量・中止は医師が行う',
        [['発作の回数と様子、飲み忘れや自己判断の中断', /発作|飲み忘れ|中断|服薬/],
         ['眠気、注意の低下、ふらつき', /眠気|傾眠|注意|ふらつき/],
         ['いらだち、混乱、興奮、攻撃的な言動、死にたい気持ちなどの気分や行動の変化', /いらだ|易刺激|混乱|興奮|攻撃|気分|行動/],
         ['腎機能（腎機能に応じて量を調整する）、発疹・発熱などの重い副作用の徴候', /腎|発疹|発熱/]],
        [['眠気やふらつきがあるときは転倒を防ぎ、気分や行動の変化は早めに医師へ報告する', /転倒|眠気|報告|気分|行動/]],
        [['急に減らしたりやめたりすると発作の悪化や重積が起こりうるため、自己判断で変えないこと', /急|自己判断|やめ|中断/],
         ['本人と家族に、気分や行動の変化があれば連絡すること、眠気があるときは運転をしないこと（運転の可否は医師に確認）', /気分|行動|連絡|運転/],
         ['錠剤はPTPシートから取り出して飲むこと', /PTP|シート/]]),
      cp298('bisoprolol', /(?:ビソプロロール|メインテート)(?!.{0,6}(?:中止|終了|休薬|なし))/, 'β遮断薬（ビソプロロール）',
        ['ビソプロロールフマル酸塩錠「JG」電子添文（2026年9月改訂 第4版）'], 'ビソプロロールを内服しているとき。ほかのβ遮断薬は各添付文書を確認する。中止・減量は医師が行う',
        [['脈拍・血圧、めまい、ふらつき（徐脈・房室ブロック・血圧低下）', /脈|血圧|めまい|ふらつき|徐脈/],
         ['心不全で使うときは、開始や増量の時期の息苦しさ・むくみ・体重の増加', /心不全|息苦し|呼吸|浮腫|むくみ|体重/],
         ['糖尿病の薬を使う人や絶食が長い人は血糖（低血糖の動悸や発汗が目立たなくなることがある）', /血糖|低血糖/],
         ['気管支喘息などがある人は咳・喘鳴・息苦しさ', /喘息|喘鳴|咳|息苦し/]],
        [['徐脈や血圧低下の症状があれば報告し、立ち上がりはゆっくり行うよう援助する', /徐脈|血圧|報告|立ち上が/]],
        [['医師の指示なしに急にやめないこと（狭心症や心不全の悪化などが起こりうる）', /急|やめ|中断|指示/],
         ['めまいやふらつきがあるときは運転や危ない作業を避けること', /めまい|ふらつき|運転|作業/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_298);
    // v.299: alcohol withdrawal, physical restraint, medical decisions without relatives. Sources read on 2026-12-01; general nursing adaptation, not clinically reviewed.
    const cp299 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source, scope, edition: 'v.299', checked: '2026-12-01', next: '2027-10', op, tp, ep });
    const CPK_ROWS_299 = [
      cp299('alcohol-withdrawal', /(?:(?:アルコール|飲酒)(?:の)?(?:離脱|依存|使用症|使用障害)|振戦せん妄|(?:大量|多量)(?:の)?飲酒|(?:断酒|禁酒|飲酒中止)後[^、。]{0,10}(?:振戦|ふるえ|発汗|幻|けいれん|痙攣))(?!.{0,6}(?:なし|ない|否定|既往|予防教育))/, 'アルコール離脱（飲酒を中断した後の観察）',
        ['MSDマニュアル プロフェッショナル版「アルコール中毒および離脱」（2022年12月）'], '多量・習慣的な飲酒があり入院などで飲酒が中断する場合や、離脱の記録がある場合。時間の目安には個人差がある。薬の選択と量は医師が行う',
        [['最後に飲酒した日時、ふだんの飲酒量、過去の離脱の症状やけいれん', /最後|日時|飲酒量|過去|けいれん/],
         ['手のふるえ、発汗、頭痛、脱力、吐き気などの早い症状（中止後およそ6時間以内に始まることがある）と、けいれん（6〜48時間に起こることがある）', /ふるえ|振戦|発汗|頭痛|脱力|吐き気|けいれん/],
         ['幻覚、見当識の乱れ、強い不安や興奮、脈拍と体温の上昇（振戦せん妄は48〜72時間後に始まることが多く、命に関わりうる）', /幻|見当識|不安|興奮|脈|体温/],
         ['血糖、水分の出入り、ふらつき（運動失調）、肝臓の状態、頭部の打撲などほかの原因', /血糖|水分|ふらつき|失調|肝|打撲|原因/]],
        [['離脱の症状があれば早めに医師へ報告し、指示された薬（ビタミンB1を含む）と輸液を実施する', /報告|薬|ビタミン|輸液/],
         ['転倒や点滴を抜くなどの危険を防ぎ、明るさを保った環境で見守る（身体拘束はできるだけ避ける）', /転倒|点滴|危険|環境|見守|拘束/]],
        [['本人と家族に飲酒の状況を正直に伝えてよいことと、症状が出たらすぐ知らせることを説明する', /飲酒|症状|知らせ|説明/]]),
      cp299('physical-restraint', /(?:身体(?:的)?拘束|抑制帯|(?:体幹|四肢|上肢|下肢|両手)(?:の)?(?:抑制|拘束)|ミトン(?:型)?(?:手袋)?(?:を)?(?:装着|使用|着用)|拘束衣|つなぎ服)(?!.{0,6}(?:なし|ない|していない|解除|中止|終了|不要|廃止|最小化の研修))/, '身体拘束（最小化と解除の検討）',
        ['厚生労働省老健局「介護施設・事業所等で働く方々への身体拘束廃止・防止の手引き」（令和7年3月）p.5-7・p.10-12・p.21-25'], '行動の自由を制限する対応をしている、または検討している場合。出典は介護施設・在宅向けのため、医療機関では院内の指針と法令・指示を優先する',
        [['拘束の理由になっている行動と、その背景（痛み、排泄、かゆみ、不安、せん妄、チューブの不快など）', /行動|背景|痛み|排泄|かゆ|不安|せん妄|チューブ/],
         ['切迫性・非代替性・一時性の3つをすべて満たすか、解除できる状態になっていないか', /切迫性|非代替性|一時性|解除/],
         ['拘束の影響（皮膚の圧迫や傷、関節の拘縮、筋力低下、食欲の低下、せん妄、窒息や転倒の危険、苦痛）', /皮膚|圧迫|拘縮|筋力|食欲|せん妄|窒息|転倒|苦痛/]],
        [['背景の原因を減らし、環境の調整、生活の基本の援助（起きる・食べる・排泄・清潔・活動）、チューブの位置の工夫などの代わりの方法を多職種で検討する', /原因|環境|援助|代わり|多職種/],
         ['やむを得ず行う場合は組織で判断し、態様・時間・本人の心身の状況・理由を記録して、要件を満たさなくなれば直ちに解除する', /組織|記録|理由|解除/]],
        [['本人と家族に内容・目的・理由・時間帯・期間を説明する（家族の同意だけでは拘束の理由にならない）', /説明|同意|理由|期間/]]),
      cp299('no-relatives-decision', /身寄り(?:が|の)?(?:ない|なし|いない)|身元保証人(?:が|の)?(?:ない|いない|なし|不在)|(?:キーパーソン|代諾者)(?:が|は)?(?:いない|不在)/, '身寄り・身元保証人がいない人の入院と意思決定の支援',
        ['「身寄りがない人の入院及び医療に係る意思決定が困難な人への支援に関するガイドライン」（厚生労働科学研究班、2019年5月、厚生労働省通知の別添）p.6-9・p.12-27'], '身寄り、身元保証人、手伝う家族がいない・分からない場合。それだけで判断能力がない、治療や入院ができないとは扱わない',
        [['本人の理解と判断の力（時間や体調で変わりうる）と、本人の希望、事前指示書やエンディングノートの有無', /理解|判断|希望|事前指示|エンディングノート/],
         ['緊急連絡先になれる親族・友人・知人、成年後見人等や任意後見・身元保証サービスの契約の有無', /連絡先|親族|友人|後見|保証/],
         ['入院中の物品の準備、金銭の管理と入院費、保険証、退院先と利用中のサービス', /物品|金銭|入院費|保険|退院|サービス/]],
        [['分かりやすく説明して本人の意思を確かめ、確かめられないときは推定できる意思と本人にとっての最善を医療・ケアチームで話し合い、記録する', /意思|推定|最善|チーム|記録/],
         ['医療ソーシャルワーカーを通じて地域包括支援センター・市町村・社会福祉協議会などにつなぐ（成年後見人等の役割に医療への同意は含まれないとされる）', /ソーシャルワーカー|地域包括|市町村|社会福祉協議会|後見/]],
        [['本人に、利用できる制度と相談窓口、希望はいつでも伝え直せることを説明する', /制度|窓口|希望|説明/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_299);
    // v.300: drug-related interstitial pneumonia, peptic ulcer, oesophageal varices, lumbar puncture, hypernatraemia, pacemaker. Sources read on 2026-12-01; general nursing adaptation, not clinically reviewed.
    const cp300 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source, scope, edition: 'v.300', checked: '2026-12-01', next: '2027-10', op, tp, ep });
    const CPK_ROWS_300 = [
      cp300('interstitial-pneumonia', /(?:間質性肺(?:炎|疾患)|薬剤性肺(?:障害|炎|臓炎))(?!.{0,8}(?:なし|ない|否定|既往|認めず))/, '間質性肺炎（薬剤性を含む）',
        ['厚生労働省「重篤副作用疾患別対応マニュアル 間質性肺炎」（平成18年11月、令和元年9月改定、令和2年3月誤記訂正）'], '間質性肺炎があるか、薬による肺の副作用を疑う場合。出典は薬剤性が対象で、ほかの原因の治療や酸素の目標は医師の指示を確認する。症状だけで診断しない',
        [['空咳、体を動かしたときの息切れ（階段や坂道から歩行へ広がっていないか）、発熱（出ないこともある）、発疹', /空咳|息切れ|発熱|発疹/],
         ['SpO2、呼吸数、チアノーゼ、呼吸を助ける筋肉の使用、背中の呼吸音（捻髪音）', /SpO2|呼吸数|チアノーゼ|筋肉|捻髪音/],
         ['使っている薬（処方薬・漢方薬・市販薬）と始めた時期、もともとの肺の病気、喫煙、腎機能、胸部への放射線治療', /薬|時期|肺の病気|喫煙|腎機能|放射線/]],
        [['薬の使用中に空咳・息切れ・発熱が新たに出る、または続くときは早く医師へ報告し、検査と指示（原因薬の中止など）につなぐ', /報告|検査|指示|中止/],
         ['息切れが強い動作は休みを入れ、指示された酸素療法を確認しながら行う', /休み|酸素|指示/]],
        [['空咳・息切れ・発熱が出たら放置せず知らせ、受診では薬の名前、使い始めた時期、息切れの程度を伝えること', /空咳|息切れ|発熱|薬の名前|時期/]]),
      cp300('peptic-ulcer', /(?<!潰瘍性)(?:胃潰瘍|十二指腸潰瘍|消化性潰瘍)(?!.{0,6}(?:なし|ない|否定|既往|治癒|予防))/, '胃・十二指腸潰瘍',
        ['日本消化器病学会編「患者さんとご家族のための消化性潰瘍ガイド2023」（2023年10月20日発行、頁は未確認）'], '胃または十二指腸の潰瘍がある場合。痛みがないこともある。既往や予防の記載だけの場合は使わない',
        [['みぞおちの痛みと食事との関係（食後・夜間）、吐き気、胸やけ（症状がないこともある）', /痛み|食後|夜間|吐き気|胸やけ/],
         ['出血のサイン（吐血、黒い便、めまい、動悸）と、穿孔を疑う激しい腹痛', /吐血|黒い便|めまい|動悸|穿孔|腹痛/],
         ['NSAIDs・アスピリンの使用、ピロリ菌の検査と除菌の状況、喫煙、飲酒、睡眠、ストレス', /NSAIDs|アスピリン|ピロリ|喫煙|飲酒|睡眠|ストレス/]],
        [['吐血・黒い便・激しい腹痛があれば直ちに報告し、指示された絶食・輸液・内視鏡の準備を支える', /報告|絶食|輸液|内視鏡/],
         ['指示された胃酸を抑える薬や除菌の薬を確実に飲めるようにする。ピロリ菌の検査の前は、酸を抑える薬や抗菌薬の内服を確認して伝える', /胃酸|除菌|ピロリ|抗菌薬|内服/]],
        [['症状が良くなっても自己判断で薬をやめないこと、禁煙と節酒、吐血・黒い便・激しい腹痛は昼夜を問わず受診すること', /自己判断|禁煙|節酒|受診/],
         ['二次除菌の薬（メトロニダゾール）を飲む間は飲酒しないこと', /除菌|メトロニダゾール|飲酒/]]),
      cp300('esophageal-varices', /(?:食道|胃)(?:・胃)?静脈瘤(?!.{0,6}(?:なし|ない|否定|認めず))/, '食道・胃静脈瘤',
        ['MSDマニュアル プロフェッショナル版「静脈瘤」（2023年5月）'], '食道や胃の静脈瘤がある場合（治療後を含む）。下肢静脈瘤には使わない。出血は痛みなく突然、大量に起こりうる。食事や活動の制限は医師の指示を確認する',
        [['吐血や黒い便（痛みがなくても起こる）、血圧・脈拍・冷汗・意識などのショックのサイン', /吐血|黒い便|血圧|脈拍|冷汗|意識|ショック/],
         ['Hbと血小板、PT-INRなど凝固の値、肝機能', /Hb|血小板|PT-INR|凝固|肝機能/],
         ['出血のあとの意識や言動の変化（肝性脳症）、発熱などの感染のサイン', /意識|言動|肝性脳症|発熱|感染/]],
        [['出血があれば直ちに応援を呼び、気道を守りながら、指示された輸液・輸血・内視鏡治療の準備を支える（輸液は多すぎると出血が増えうる）', /応援|気道|輸液|輸血|内視鏡/],
         ['指示された再出血予防の治療（内視鏡治療、β遮断薬など）と抗菌薬を確実に実施する', /再出血|内視鏡|β遮断薬|抗菌薬/]],
        [['血を吐く、便が黒い、気が遠くなるときはすぐ知らせる・救急受診すること', /血を吐|黒い|気が遠|受診/]]),
      cp300('lumbar-puncture', /(?:腰椎穿刺|ルンバール|髄液検査)(?!.{0,6}(?:なし|中止|見送|不要|禁忌))/, '腰椎穿刺（髄液検査）の前後',
        ['MSDマニュアル プロフェッショナル版「腰椎穿刺」（2025年1月更新）', 'MSDマニュアル家庭版「低髄液圧性頭痛」（2025年2月）'], '腰椎穿刺を予定している、または受けた場合。脊髄くも膜下麻酔の看護は麻酔の指示を確認する。穿刺後の安静の時間と体位は医師の指示と院内の手順に従う',
        [['穿刺の前に、穿刺する場所の感染、出血しやすい状態（抗凝固薬など）、頭の中の圧が高いサインや神経の症状がないかを確認し、あれば医師へ伝える', /感染|出血|抗凝固|圧|神経/],
         ['穿刺後の頭痛（数時間後から1〜2日後に出ることがある。座る・立つと強く、横になると軽い）、首の痛みやこわばり、吐き気・嘔吐', /頭痛|座る|立つ|横になる|首|吐き気|嘔吐/]],
        [['頭痛があるときは横になれるようにし、指示された鎮痛薬や水分補給を行い、続く・強いときは報告する', /横になれる|鎮痛薬|水分|報告/]],
        [['起きたときに強くなる頭痛や吐き気があれば知らせること', /頭痛|吐き気|知らせ/]]),
      cp300('hypernatremia', /(?:高ナトリウム血症|高Na血症)(?!.{0,6}(?:なし|ない|否定|予防))/, '高ナトリウム血症',
        ['MSDマニュアル プロフェッショナル版「高ナトリウム血症」（2023年9月）'], '血清ナトリウムが高い場合（出典の目安は145mEq/L超。施設の基準範囲を優先する）。水分の量と輸液の種類・速さは医師の指示による',
        [['意識や言動の変化、けいれん、反射や筋肉の興奮しやすさ（ゆっくり進んだ場合は症状が軽いことがある）', /意識|言動|けいれん|反射|筋肉/],
         ['のどの渇きの訴え、自分で水を飲めるか（高齢者や介助が必要な人は不足しやすい）、飲水量、尿量、体重', /渇き|飲め|飲水|尿量|体重/],
         ['下痢・嘔吐・発熱・発汗・速い呼吸、利尿薬、高血糖、経管栄養や輸液の内容', /下痢|嘔吐|発熱|発汗|呼吸|利尿薬|血糖|経管|輸液/],
         ['血清ナトリウムの推移と、カリウムなどほかの電解質、血糖', /ナトリウム|カリウム|電解質|血糖/]],
        [['指示された水分（飲水・経管・輸液）を確実に入れ、出入りを記録する。下げ方が速いと脳のむくみが起こりうるため、速さの指示を守る', /水分|記録|速|むくみ|指示/],
         ['自分で水を求めにくい人には、指示と嚥下の状態に合わせて飲む機会を決めて介助する', /嚥下|機会|介助/]],
        [['本人と家族に、水分の目安と、ぼんやりする・様子が違うときは知らせることを説明する', /水分|ぼんやり|知らせ/]]),
      cp300('pacemaker-implant', /(?<!一時的?(?:体外式)?)(?:ペースメーカ(?:ー)?(?:の)?(?:植え?込み|挿入|留置|装着|交換)(?!.{0,6}(?:なし|予定はない|適応外))|ペースメーカ(?:ー)?(?:植え?込み)?(?:術)?後)/, 'ペースメーカー植込みの前後と生活',
        ['東京慈恵会医科大学西部医療センター循環器内科「ペースメーカーについて」（2026年1月作成）', '国立病院機構熊本医療センター「ペースメーカー植え込み術を受けられる患者さまへ」（2023年3月改訂）'], '体内に植え込むペースメーカーの場合（一時的な体外式は含まない）。腕の動き・入浴・電気機器・MRIの条件は機種と施設で違うため、担当医と手帳の指示を優先する',
        [['脈拍と心電図（設定された回数より少なくないか）、めまい、失神、息切れ、動悸、しゃっくり、むくみ', /脈拍|心電図|めまい|失神|息切れ|動悸|しゃっくり|むくみ/],
         ['植込み部の出血・血のたまり・腫れ・赤み・熱・痛み、発熱', /出血|腫れ|赤み|熱|痛み/],
         ['手術の直後の呼吸の苦しさや胸の痛み（気胸などの合併症）', /呼吸|胸の痛み|気胸/]],
        [['指示された安静度と腕を動かせる範囲を守れるように、身の回りのことを手伝う（リード線がずれることがある）', /安静|腕|手伝|リード/],
         ['痛みを和らげ、植込み部をこすったり圧迫したりしないようにする', /痛み|こすっ|圧迫/]],
        [['自分で脈を数えて記録し、設定より少ない・めまい・息切れ・動悸や、植込み部の腫れ・赤み・熱があれば連絡すること', /脈|記録|連絡|腫れ/],
         ['手帳を常に持ち受診先で示すこと、携帯電話やIH機器との距離、MRIなどの検査の条件、定期受診を確認すること', /手帳|携帯電話|IH|MRI|定期受診/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_300);
    // v.301: COVID-19, glaucoma, frailty/sarcopenia, work with treatment, and care for patients who need language support. Sources read on 2026-12-01; general nursing adaptation, not clinically reviewed.
    const cp301 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source, scope, edition: 'v.301', checked: '2026-12-01', next: '2027-10', op, tp, ep });
    const CPK_ROWS_301 = [
      cp301('covid19', /(?:新型コロナ(?:ウイルス)?(?:感染症|肺炎)?|COVID-?19)(?!.{0,8}(?:なし|ない|否定|陰性|既往|罹患後|後遺症|ワクチン|予防接種|流行|の?予防|疑いは?除外))/i, '新型コロナウイルス感染症',
        ['厚生労働省「新型コロナウイルス感染症への対応について【更新・第4報】」（医療機関向けリーフレット、2023年10月20日掲載）', '厚生労働省「新型コロナウイルス感染症（COVID-19）診療の手引き・第10.0版」（2023年8月21日）'], '新型コロナウイルス感染症にかかっているか疑う場合。出典は2023年時点のため、現在の国の扱いと院内の感染対策の手順を優先する。陰性・ワクチン・罹患後の記載だけでは使わない',
        [['SpO2、呼吸数、呼吸困難の変化（はじめが軽くても、発症から2週目までに悪くなることがある）', /SpO2|呼吸数|呼吸困難|2週目/],
         ['高齢者は熱がなくても、せん妄・元気のなさ・誤嚥性肺炎などで現れることがある。食事・水分の量と意識の変化', /熱がなくても|せん妄|誤嚥|水分|意識/],
         ['胸の痛み、脈の乱れ、片側の脚の腫れ、麻痺や話しにくさ（心臓・血栓・脳の合併症のサイン）', /胸の痛み|脈の乱れ|脚の腫れ|麻痺|話しにくさ/],
         ['発症日（0日目）、症状の軽快と解熱の時期、重症化しやすい条件（高齢・持病・妊娠）、免疫の低下', /発症日|解熱|高齢|持病|妊娠|免疫/]],
        [['院内の手順に従い、サージカルマスクを基本に、しぶきや接触の場面で目の防護具・手袋・ガウンを使う。エアロゾルが出る処置ではN95マスクを使う', /マスク|防護具|手袋|ガウン|エアロゾル|N95/],
         ['個室を基本に換気を行い（空気が病室から廊下へ流れないようにする）、手指衛生と周囲の環境の清潔を保つ', /個室|換気|手指衛生|環境/]],
        [['本人と家族に、マスク・手洗い・換気と、息苦しさや様子の変化はすぐ知らせることを説明する。退院・帰宅後の過ごし方は最新の国の案内と院内の説明に合わせる', /マスク|手洗い|換気|息苦し|知らせ|過ごし方/]]),
      cp301('glaucoma', /緑内障(?!.{0,8}(?:なし|ない|否定|認めず|家族歴))/, '緑内障（点眼治療・急な発作・見えにくさ）',
        ['MSDマニュアル プロフェッショナル版「閉塞隅角緑内障」（2023年4月）', 'MSDマニュアル家庭版「緑内障」（2025年4月更新）', '健康長寿ネット「緑内障のケア」（2019年2月更新）', '日本眼科医会・日本緑内障学会「抗コリン薬と緑内障」（緑内障連絡カードの解説、カードは2023年6月改訂）'], '緑内障がある場合。使えない薬は病型（開放隅角か閉塞隅角か）と治療歴で違うため、眼科の判断と緑内障連絡カードを確認する。点眼の手技は処方元の指導に従う',
        [['急な強い眼の痛み、充血、急に見えにくい、光の周りに虹が見える、頭痛、吐き気・嘔吐（急性の発作を疑う）', /眼の痛み|充血|見えにくい|虹|頭痛|嘔吐/],
         ['病型（開放隅角・閉塞隅角）と、レーザーや白内障の手術を受けたか、緑内障連絡カードの内容', /開放隅角|閉塞隅角|レーザー|手術|連絡カード/],
         ['点眼薬の種類・回数と続けられているか（自分でさせるか）、喘息や脈が遅いなど点眼薬でも影響が出うる持病と症状', /点眼|回数|続け|喘息|脈/],
         ['見える範囲の欠けや視力の低下が、歩行・段差・食事・服薬・文字の読み取りに与える影響', /見える範囲|視力|歩行|段差|服薬|文字/]],
        [['急性の発作を疑う症状があれば、救急の状態として直ちに医師（眼科）へ報告する', /発作|直ちに|報告/],
         ['抗コリン作用や瞳を広げる作用のある薬を使う前に、緑内障であることを医師・薬剤師と共有する', /抗コリン|瞳|共有|薬剤師/],
         ['見えにくさに合わせて、物の位置をそろえ、通路の障害物を除き、声をかけてから介助する', /物の位置|障害物|声をかけ|介助/]],
        [['症状がなくても自己判断で点眼をやめず、指示された回数と量を守り、定期的に眼科を受診すること（欠けた視野は元に戻らないとされる）', /点眼|定期|受診|視野/],
         ['かぜ薬や安定剤、検査で使う薬などの前には緑内障であることを伝え、急な眼の痛みや見えにくさはすぐ受診すること', /かぜ薬|安定剤|伝え|眼の痛み|受診/]]),
      cp301('frailty-sarcopenia', /(?:(?<!オーラル)(?<!オーラル・)フレイル(?!.{0,8}(?:なし|ない|否定|予防教室|ではない|非該当))|サルコペニア(?!.{0,8}(?:なし|ない|否定|ではない|非該当)))/, 'フレイル・サルコペニア',
        ['公益財団法人長寿科学振興財団 健康長寿ネット「フレイルの診断」（2023年8月更新）・「フレイルの治療」（2024年12月更新）', 'MSDマニュアル プロフェッショナル版「フレイルの予防」（2023年5月）', '「新しいサルコペニアの診断基準（AWGS 2025）のお知らせ」（jasso.or.jp掲載、2025年11月の論文を紹介）'], 'フレイルまたはサルコペニアと評価された、もしくは指摘された場合。判定は決められた項目と測定で行い、見た目や年齢だけで決めない。口の機能の低下（オーラルフレイル）だけの場合は使わない。運動の強さやタンパク質などの量は、心臓・腎臓の病気などの制限を医師・管理栄養士に確認する',
        [['意図しない体重の減少、握力、歩く速さ、疲れやすさ、体を動かす習慣（J-CHS基準の項目）', /体重|握力|歩く速さ|疲れ|習慣/],
         ['食事の回数と量、タンパク質を含む食品のとり方、かむ力・飲み込み、食欲', /食事|タンパク|かむ|飲み込み|食欲/],
         ['立ち上がりや歩行のふらつき、転倒の経験、ADL、外出や人との交流、気分と認知の状態', /ふらつき|転倒|ADL|外出|交流|認知/],
         ['腎臓や心臓の病気などによる食事・運動の制限、服用している薬', /腎|心臓|制限|薬/]],
        [['医師の指示と体の状態に合わせて、筋力を使う運動や歩行を理学療法士と取り入れ、息切れ・痛み・ふらつきがあれば中止して確認する', /運動|歩行|理学療法士|中止/],
         ['食事をとりやすく整え、管理栄養士など多職種と必要なエネルギーとタンパク質を確認する', /食事|管理栄養士|多職種|タンパク/]],
        [['本人と家族に、無理なく続けられる運動、1日3回のバランスのよい食事、人と関わる機会や外出を生活に入れることを一緒に考える', /運動|食事|関わる|外出/]]),
      cp301('work-treatment-balance', /(?:治療と(?:仕事|就業|就労)の両立|両立支援|(?:仕事|職場)への?復帰(?:が|に|を)?(?:の)?(?:不安|心配|困難|相談)|復職(?:が|に|を|への)?(?:の)?(?:不安|心配|困難|相談|できるか)|仕事を(?:続けられる|辞め))(?!.{0,6}(?:なし|ない))/, '治療と仕事の両立',
        ['厚生労働省労働基準局長通達 基発0224第14号「治療と就業の両立支援指針の周知について」（令和8年2月24日、指針は令和8年厚生労働省告示第28号）'], '働いている人で、治療を続けながらの就労や復職に課題がある場合。支援は本人の申し出から始まることが基本で、本人の同意なしに職場へ病気の情報を伝えない。働けるかどうかは看護師が判断しない',
        [['仕事の内容（体の負担・勤務時間・通勤・休みの取りやすさ）と、本人が仕事を続けたいか、どんな配慮を望むか', /仕事の内容|勤務|通勤|続けたい|配慮/],
         ['治療の予定、通院の回数、薬の回数、副作用や手術後の動作の制限が仕事に与える影響', /治療の予定|通院|薬|副作用|制限/],
         ['職場の相談先（人事・産業医など）や社内の制度、収入や医療費の心配、本人が職場へ伝えてよい内容', /相談先|産業医|制度|収入|伝えてよい/]],
        [['本人の希望を確かめ、勤務の情報を主治医に伝えて意見をもらう流れ（勤務情報の提供書・主治医の意見書）につなげられるよう、主治医や相談窓口と調整する', /希望|主治医|意見書|調整/],
         ['医療ソーシャルワーカー、両立支援コーディネーター、産業保健総合支援センターなどにつなぐ', /ソーシャルワーカー|コーディネーター|産業保健総合支援センター/]],
        [['すぐに仕事を辞めると決めずに相談できること、相談先と、職場への申し出には主治医の意見が役立つことを説明する', /辞め|相談|申し出|主治医の意見/]]),
      cp301('language-support', /(?:日本語(?:が|は|を|での会話が)?(?:ほとんど)?(?:話せ(?:ない|ず)|理解でき(?:ない|ず)|分から(?:ない|ず)|わから(?:ない|ず)|不自由|困難)|(?:医療)?通訳(?:が|を)?(?:必要|依頼|希望|手配)(?!.{0,4}(?:なし|ない|しない))|外国人(?:の)?患者)(?!.{0,6}ではない)/, 'ことばの支援が必要な患者への対応',
        ['厚生労働省「海外からお越しの患者さん用 バージョン1.2」（発行日の記載なし）', '厚生労働省 政策科学推進研究事業「外国人患者の受入れのための医療機関向けマニュアル（第4.0版）」（令和元年度、冒頭部分を確認）'], '日本語での説明や訴えの確認が難しい場合。手話や、失語・難聴による困難は別の支援を考える。国籍や見た目で日本語力や考え方を決めつけない。宗教や習慣は一人ひとりに確かめる',
        [['使いやすい言語と、日本語で話す・聞く・読むことがどこまでできるか', /言語|日本語|話す|読む/],
         ['痛みや症状、アレルギー、使っている薬が、通訳などを介して正しく伝わっているか', /痛み|症状|アレルギー|薬|通訳/],
         ['緊急の連絡先、支払い方法や加入している保険、医療費の心配、治療や生活で大切にしたいこと', /連絡先|支払い|保険|医療費|大切/]],
        [['院内の通訳の手順に従い、電話・映像の医療通訳や通訳者、翻訳の道具を手配する。説明と同意の場面は医師と通訳の時間を合わせる', /通訳|翻訳|手配|同意/],
         ['短く分かりやすい言葉と図を使い、理解した内容を本人の言葉や動作で確かめる', /分かりやすい|図|確かめ/]],
        [['受診の流れ、薬の使い方、緊急時の知らせ方、費用の見込みは変わりうることを、本人が理解できる言語で説明する', /流れ|薬|緊急|費用|理解できる言語/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_301);
    // v.302: benzodiazepine-receptor agonists (by drug class), acute head injury (by diagnosis) and iodinated contrast (by examination agent).
    const cp302 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source, scope, edition: 'v.302', checked: '2026-12-02', next: '2027-10', op, tp, ep });
    const CPK_ROWS_302 = [
      cp302('benzodiazepine-receptor-agonist', /(?:ベンゾジアゼピン|エチゾラム|デパス|ブロチゾラム|レンドルミン|トリアゾラム|ハルシオン|フルニトラゼパム|ロラゼパム|アルプラゾラム|ゾルピデム|マイスリー|ゾピクロン|ルネスタ)(?!.{0,10}(?:なし|アレルギー|禁忌|使用していない|服用していない|使っていない|処方していない))/, 'ベンゾジアゼピン受容体作動薬（睡眠薬・抗不安薬）の依存と中止',
        ['PMDA「PMDAからの医薬品適正使用のお願い No.11 ベンゾジアゼピン受容体作動薬の依存性について」（2017年3月、2024年5月更新）', '厚生労働省「重篤副作用疾患別対応マニュアル ベンゾジアゼピン受容体作動薬の治療薬依存」（令和3年3月）'], 'ベンゾジアゼピン受容体作動薬（非ベンゾジアゼピン系の睡眠薬を含む）を使っている、または減らした・やめた場合。依存があると決めつけない。減量・中止の方法と時期は医師が判断する。ふらつき・転倒の観察は高齢者の薬剤の行も使う',
        [['薬の名前と量、使っている期間、ほかの医療機関や診療科からの似た薬の重なり', /薬の名前|量|期間|重なり/],
         ['減量・飲み忘れ・中止のあとの不眠、不安、いらいら、頭痛、吐き気、ふるえ、発汗、せん妄、けいれん（長く効く薬では数日たって出ることがある）', /不眠|不安|いらいら|頭痛|吐き気|ふるえ|発汗|せん妄|けいれん/],
         ['眠れない・不安のもとになる体の症状や睡眠の病気、飲酒（寝酒）、カフェイン、ほかの薬', /体の症状|睡眠の病気|飲酒|寝酒|カフェイン|ほかの薬/]],
        [['入院時に持参薬と実際の飲み方を確かめ、急に中断されないように医師・薬剤師と共有する', /持参薬|飲み方|中断|共有/],
         ['離脱を疑う症状があれば医師へ報告する。けいれんや強いせん妄は直ちに報告する', /離脱|報告|けいれん|せん妄/],
         ['日中の適度な活動、寝床で過ごす時間の調整、就寝前のカフェインを控えるなど、眠りの習慣を一緒に整える', /活動|寝床|カフェイン|習慣/]],
        [['自己判断で量を増やしたり急にやめたりせず、減らしたいときや心配なときは医師・薬剤師に相談すること。減らすときは少しずつ進めること', /自己判断|急に|相談|少しずつ/],
         ['寝酒は眠りを悪くすること', /寝酒/]]),
      cp302('head-injury-acute', /(?:頭部(?:外傷|打撲)|頭(?:部)?を(?:強く)?(?:打撲|打っ|打ち|ぶつけ)|脳挫傷|急性硬膜(?:外|下)血腫|外傷性(?:くも膜下出血|脳出血|頭蓋内出血)|脳(?:震盪|振盪|しんとう))(?!.{0,8}(?:なし|ない|否定|認めず|既往|の?予防|後遺症))/, '急性の頭部外傷（受傷後の悪化の観察）',
        ['MSDマニュアル家庭版「頭部外傷の概要」（2024年10月レビュー、2025年11月更新）', '市民向け資料「脳振盪・高齢者頭部外傷・外傷後てんかん」（東京女子医科大学・防衛医科大学校・東京医科歯科大学の脳神経外科講座監修、発行年月の記載なし）'], '頭を打ったあと、または外傷による頭の中の出血や脳の損傷がある場合。はじめが軽くても後で悪くなることがある。観察の間隔、安静、画像検査、薬は医師の指示を確認する。慢性硬膜下血腫は別の行を使う',
        [['意識レベル（呼びかけへの反応、場所や人が分かるか）と受傷直後の意識の消失。時間を追って前の状態と比べる', /意識|反応|人が分かる|比べ/],
         ['強まる頭痛、繰り返す嘔吐、強い眠気、手足の麻痺や感覚の低下、言葉・見え方・ふらつきの変化、けいれん、普段と違う言動', /頭痛|嘔吐|眠気|麻痺|感覚|言葉|見え方|ふらつき|けいれん|言動/],
         ['鼻や耳から透明な液が出ないか、呼吸の乱れ', /鼻|耳|透明な液|呼吸/],
         ['受傷した時刻と状況、年齢（高齢者は軽い打撲でも出血することがある）、抗凝固薬・抗血小板薬の使用', /時刻|状況|年齢|高齢|抗凝固薬|抗血小板薬/]],
        [['意識の低下や上の悪化のサインがあれば直ちに医師へ報告し、画像検査や処置の準備につなぐ', /直ちに|報告|画像検査|処置/],
         ['抗血栓薬の名前と最後に飲んだ時刻を確認して医師と共有する。鎮痛薬は医師の指示を確認する（非ステロイド性抗炎症薬は出血を悪化させることがある）', /抗血栓薬|時刻|共有|鎮痛薬|非ステロイド/]],
        [['帰宅後も、少なくとも受傷から24時間は家族などがそばで数時間ごとに様子を確かめること（受診先の指示に従う）', /24時間|家族|数時間ごと/],
         ['頭痛の悪化、嘔吐、意識や言動の変化、麻痺、けいれんは直ちに受診すること。数日後に出ることもあり、数週間以上たってから頭痛・片側の脱力・認知の変化が出た場合も受診すること', /直ちに受診|数日後|数週間|脱力|認知/],
         ['抗血栓薬を飲んでいる人は軽い打撲でも受診し、お薬手帳を持っていくこと', /抗血栓薬|受診|お薬手帳/]]),
      cp302('iodinated-contrast', /(?:ヨード造影剤|造影CT|造影(?:剤を使(?:う|用した?))?(?:の)?CT(?:検査)?|(?:冠動脈|血管|尿路)造影)(?!.{0,8}(?:なし|ない|中止|見送り|しない))/, 'ヨード造影剤を使う検査・治療（成人）',
        ['日本腎臓学会・日本医学放射線学会・日本循環器学会「腎障害患者におけるヨード造影剤使用に関するガイドライン2018」', '日本医学放射線学会サイト掲載「ヨード造影剤問診表」（発行者・発行年月は本文に記載なし）', 'MSDマニュアル プロフェッショナル版「X線造影剤と造影剤反応」（2023年11月）'], '成人でヨード造影剤を血管内に使う場合。造影MRIや消化管のバリウム検査には使わない。子どもの検査は小児の検査の行を使う。休薬・輸液・実施の可否は医師の指示と施設の手順を確認する',
        [['過去の造影剤の副作用、喘息、アレルギー、甲状腺の病気、心臓の病気、妊娠・授乳', /副作用|喘息|アレルギー|甲状腺|心臓|妊娠|授乳/],
         ['直近の血清クレアチニンとeGFR、糖尿病、脱水、ビグアナイド系糖尿病薬やNSAIDsなどの使用', /クレアチニン|eGFR|糖尿病|脱水|ビグアナイド|NSAIDs/],
         ['注入中と直後の咳、かゆみ、鼻づまり、吐き気、息苦しさ、喘鳴、血圧・脈拍の変化、意識の変化', /咳|かゆみ|鼻づまり|吐き気|息苦しさ|喘鳴|血圧|脈拍|意識/],
         ['検査後の尿量と腎機能の値（造影後72時間以内にクレアチニンが上がることがある）', /尿量|腎機能|72時間|クレアチニン/]],
        [['副作用の症状があれば注入の中止を求めて直ちに医師へ知らせ、酸素やアドレナリンなど救急の準備を支える', /中止|直ちに|酸素|アドレナリン|救急/],
         ['指示された輸液を時間と量どおりに行い、心不全のおそれがある人は息切れ・むくみ・体重を確かめる', /輸液|心不全|息切れ|むくみ|体重/],
         ['ビグアナイド系糖尿病薬などの休薬と再開の指示を確認し、腎機能の再検査につなぐ', /休薬|再開|再検査/]],
        [['過去の副作用や喘息は検査の前に必ず伝え、注入中や後に息苦しさ・かゆみ・気分の悪さがあればすぐ知らせること', /副作用|喘息|息苦しさ|かゆみ|知らせる/],
         ['休んだ薬は指示があるまで再開せず、水分のとり方は指示に従うこと', /再開|水分|指示/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_302);
    // v.303: neuroleptic malignant syndrome, invasive ventilation, GI endoscopy with sedation, liver biopsy (general conditions in each scope).
    const cp303 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source, scope, edition: 'v.303', checked: '2026-12-03', next: '2027-10', op, tp, ep });
    const CPK_ROWS_303 = [
      cp303('neuroleptic-malignant', /悪性症候群(?!.{0,8}(?:なし|ない|否定|認めず))|(?:抗精神病薬|ハロペリドール|リスペリドン|オランザピン|クエチアピン)(?:の|を)?(?:増量|変更|急な中止|中断|開始)(?!.{0,6}(?:なし|していない|しない))/, '悪性症候群（精神神経用薬の開始・増量・中止の後）',
        ['厚生労働省『重篤副作用疾患別対応マニュアル 悪性症候群』（平成20年4月）'],
        '一般条件：抗精神病薬などの精神神経用薬を使い始めた、増やした、変えた、やめた後の人、または悪性症候群が記録にある人。熱だけで決めず、他の原因の確認と診断は医師が行う',
        [['37.5℃以上の発熱、発汗、頻脈・頻呼吸、血圧の変化', /発熱|発汗|頻脈|呼吸|血圧/],
         ['体のこわばり、手足の震え、意識がぼんやりする、話しにくさ、よだれ、飲み込みにくさ', /こわばり|震え|意識|話しにくさ|よだれ|飲み込み/],
         ['薬の開始・増量・変更・中止の時期と、脱水や体の疲れ', /開始|増量|変更|中止|脱水|疲れ/]],
        [['複数の症状がそろうときは速やかに医師へ報告し、原因となる薬の調整と全身管理につなぐ（中止や減量は医師が判断し、自己判断の急な中止はしない）', /報告|医師|調整|全身管理/],
         ['水分の摂取と体の状態を確認し、脱水を防ぐ援助を指示の範囲で行う', /水分|脱水/]],
        [['本人と家族に、熱・こわばり・震え・ぼんやりが重なったらすぐ医師か薬剤師へ連絡し、連絡できないときはお薬手帳を持って救急受診すること', /すぐ|連絡|お薬手帳|受診/],
         ['薬の量の変更や中止は医師の指示で行うこと。以前に起こしたことがあれば受診時に伝えること', /医師の指示|中止|以前|伝え/]]),
      cp303('mechanical-ventilation', /(?:(?<!非侵襲的)(?<!非侵襲的陽圧)人工呼吸器|(?<!非侵襲的)人工呼吸管理|挿管下)(?!.{0,10}(?:なし|不要|離脱後|離脱した|を離脱|を外|装着していない|希望しない))/, '人工呼吸器を使う管理（挿管下）',
        ['日本集中治療医学会 ICU機能評価委員会『人工呼吸関連肺炎予防バンドル 2010改訂版』', 'PMDA医療安全情報 No.11『人工呼吸器の取扱い時の注意について（その2）』（2009年8月）'],
        '一般条件：気管挿管などで人工呼吸器を使う人。NPPVは別の行。設定や鎮静の変更は医師の指示と施設の手順による。出典は改訂が古いものがあり、施設の最新の手順を優先する',
        [['呼吸数、SpO2、呼吸の苦しそうな様子、不整脈', /呼吸|SpO2|不整脈/],
         ['鎮静の深さ（RASSなどの尺度）を1日数回評価して記録する', /鎮静|RASS|評価/],
         ['頭の高さ、回路の水滴・汚れ・破損・接続、アラームの内容（空気の漏れ、圧を測るチューブの水分による閉塞や接続不良）', /頭|回路|水滴|接続|アラーム|漏れ/]],
        [['禁忌がなければ頭側を挙上する（目安30度）。経管栄養の注入中は特に確認する', /頭側|挙上|経管栄養/],
         ['回路内の水滴は見つけたときと体位を変える前に清潔に取り除き、加温加湿器への給水や処置の後は回路の接続を確認する', /水滴|給水|接続/],
         ['鎮静を浅くできるか、人工呼吸器から離脱できるかを毎日医師と検討する', /鎮静|離脱|毎日/]],
        [['医療チームと家族で、鎮静の目的と目標を分かる言葉で共有する', /鎮静|目的|目標|共有/]]),
      cp303('gi-endoscopy', /(?:(?:上部|下部)(?:消化管)?内視鏡|(?:大腸|胃|消化管)内視鏡|胃カメラ|大腸カメラ|内視鏡的(?:粘膜|止血|逆行性|胆))(?!.{0,10}(?:歴|なし|中止|予定はない|拒否))/, '消化器内視鏡の検査・治療（鎮静を含む）',
        ['日本消化器内視鏡学会『内視鏡診療における鎮静に関するガイドライン（第2版）』日本消化器内視鏡学会雑誌62巻9号（2020年）'],
        '一般条件：消化器内視鏡の検査・治療を受ける人。鎮静の項目は鎮静薬を使う場合。治療内視鏡の食事・安静は施設の指示による',
        [['検査前：睡眠時無呼吸、薬のアレルギー、過去の鎮静での不調、内服薬、飲酒・喫煙、妊娠・授乳、最後に飲食した時刻', /無呼吸|アレルギー|鎮静|内服|飲酒|妊娠|飲食/],
         ['鎮静中と後：意識、脈拍、血圧、SpO2（検査中は少なくとも5分ごと）', /意識|脈拍|血圧|SpO2/],
         ['呼吸の抑制、血圧低下、徐脈・不整脈、誤嚥', /呼吸|血圧低下|徐脈|不整脈|誤嚥/]],
        [['意識・呼吸・循環が戻ったことを確かめてから移動や帰室にする', /意識|呼吸|循環|移動|帰室/],
         ['拮抗薬を使った後も、再び鎮静が強くならないか観察を続ける', /拮抗薬|再び|観察/]],
        [['鎮静薬の影響で眠気や注意力の低下が残ることがあるため、当日の運転などは避け、指示を確認すること', /眠気|注意力|運転|指示/],
         ['授乳中の人は、鎮静後の授乳の再開を事前に相談すること', /授乳|相談/]]),
      cp303('liver-biopsy', /肝(?:腫瘍)?生検(?!.{0,10}(?:歴|なし|中止|予定はない|拒否))/, '肝生検の前後（出血の観察）',
        ['広島赤十字・原爆病院 消化器内科『エコー下の肝生検・肝腫瘍生検を受けられる方へ』（2024年9月作成）', '看護roo!「肝生検」（2015年掲載、『看護に生かす検査マニュアル 第2版』より転載）'],
        '一般条件：経皮的な肝生検を受ける人。安静の時間や飲食の再開は施設で違うため、数字は固定せず指示に従う',
        [['検査前：出血しやすさ（血小板・凝固の値）、内服薬、肝硬変、感染症や持病', /出血|血小板|凝固|内服|肝硬変|持病/],
         ['検査後：血圧・脈拍などのバイタル、穿刺部、腹痛などの腹部症状、発熱、吐き気・嘔吐', /血圧|脈拍|バイタル|穿刺部|腹痛|発熱|吐き気/]],
        [['指示された体位と時間で安静を保てるよう援助し、初めて歩くときは付き添う', /安静|体位|付き添/],
         ['血圧の低下、強まる腹痛などがあれば直ちに医師へ報告する', /血圧|腹痛|報告/]],
        [['安静の理由と、動きたいときや痛みがあるときは知らせること', /安静|知らせ/],
         ['帰宅後は指示された期間は激しい運動を控え、腹痛・発熱・吐血や黒い便・ふらつきがあれば次の外来を待たずに連絡すること', /運動|腹痛|発熱|黒い便|ふらつき|連絡/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_303);

    // v.304: tumour lysis syndrome, serotonin syndrome, norovirus, scabies, suspected child abuse (general conditions in each scope).
    const cp304 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source, scope, edition: 'v.304', checked: '2026-12-05', next: '2027-10', op, tp, ep });
    const CPK_ROWS_304 = [
      cp304('tumor-lysis', /腫瘍崩壊(?:症候群)?(?!.{0,8}(?:なし|ない|否定|認めず))/, '腫瘍崩壊症候群（治療開始後の早期発見と予防）',
        ['厚生労働省『重篤副作用疾患別対応マニュアル 腫瘍崩壊症候群』（平成23年3月、平成30年6月改定）'],
        '一般条件：がんの治療の開始前後で、腫瘍崩壊症候群の予防・疑いが記録にある人。診断、輸液の量、予防薬は医師が判断する',
        [['治療開始後おおむね12〜72時間の尿量・尿の色の濃さと水分の出入り', /尿量|尿|水分/],
         ['尿酸・カリウム・リン・カルシウム・腎機能の値の変化', /尿酸|カリウム|リン|カルシウム|腎機能/],
         ['不整脈、けいれん、脱力', /不整脈|けいれん|脱力/]],
        [['指示された輸液と予防薬を確実に行い、尿量が目標を下回るときは速やかに医師へ報告する', /輸液|予防薬|尿量|報告/],
         ['カリウムやリンを含む輸液・薬・食品の指示を確認する', /カリウム|リン/]],
        [['尿が減ったらすぐに医師・看護師・薬剤師へ知らせること', /尿|知らせ/],
         ['指示された水分摂取と採血の必要性', /水分|採血/]]),
      cp304('serotonin-syndrome', /セロトニン症候群(?!.{0,8}(?:なし|ない|否定|認めず))|(?:抗うつ薬|SSRI|SNRI|パロキセチン|セルトラリン|フルボキサミン)(?:の|を)?(?:増量|追加|併用開始)(?!.{0,6}(?:なし|していない|しない|予定はない))/, 'セロトニン症候群（抗うつ薬などの開始・増量・併用の後）',
        ['厚生労働省『重篤副作用疾患別対応マニュアル セロトニン症候群』（平成22年3月）'],
        '一般条件：セロトニンの働きを強める薬を増やした・重ねた人、または記録にセロトニン症候群がある人。不安や落ち着きのなさを精神症状の悪化と決めつけない。診断と薬の調整は医師が行う',
        [['急な落ち着きのなさ、不安・焦り、ふるえ、発汗、頻脈', /落ち着き|不安|焦り|ふるえ|発汗|頻脈/],
         ['体のぴくつき（ミオクローヌス）、腱反射の高まり、筋のこわばり、発熱、意識の変化', /ぴくつき|ミオクローヌス|反射|こわばり|発熱|意識/],
         ['服薬の開始・増量の時期と、併用している薬・健康食品（セントジョーンズワートなど）', /服薬|開始|増量|併用|健康食品/]],
        [['症状が重なるときは速やかに医師へ報告し、原因となる薬の調整と補液・冷却などの指示につなぐ', /報告|医師|薬|補液|冷却/],
         ['高い熱が続くときは尿量と尿の色を確認し、横紋筋融解や腎障害の悪化に注意する', /熱|尿量|尿の色|腎/]],
        [['症状が重なったら医師か薬剤師へ連絡し、連絡できないときはお薬手帳を持って受診すること', /連絡|お薬手帳|受診/],
         ['自己判断で薬を急にやめたり増やしたりしないこと', /自己判断|急に/]]),
      cp304('norovirus', /ノロウイルス(?!.{0,8}(?:陰性|否定|なし|ではない|ワクチン))/, 'ノロウイルス感染症（嘔吐物・便の処理と拡大防止）',
        ['厚生労働省 ノロウイルスの消毒・不活化に関する資料（版年未確認）', '東京都保健医療局『消毒のポイント』'],
        '一般条件：ノロウイルス感染症が記録にある人、または疑われる人。脱水などの全身の援助は嘔吐下痢の行と合わせる。濃度と手順は施設の感染対策マニュアルを優先する',
        [['嘔吐と下痢の回数・性状、水分摂取、尿量', /嘔吐|下痢|水分|尿量/],
         ['同室者・家族・職員の嘔吐や下痢の発生', /同室|家族|職員/]],
        [['石けんと流水で手洗いする（アルコール消毒だけに頼らない）', /手洗い|流水|アルコール/],
         ['嘔吐物・便は手袋などを着けて拭き取り、次亜塩素酸ナトリウム0.1%（1000ppm）で処理し、周りのふき取りは0.02%（200ppm）を目安にする。噴霧せず、手指には使わない', /嘔吐物|次亜塩素酸|手袋/]],
        [['家族にも手洗いと、嘔吐物・汚れた衣類の処理方法を伝えること', /家族|手洗い|処理/],
         ['水分がとれない、尿が減る、ぐったりするときは知らせること', /水分|尿|ぐったり/]]),
      cp304('scabies', /疥癬(?!.{0,8}(?:なし|ない|否定|陰性|治癒|既往))/, '疥癬（通常疥癬と角化型の区別と感染対策）',
        ['日本皮膚科学会『疥癬診療ガイドライン（第3版）』日本皮膚科学会雑誌125巻11号（2015年）', '大阪大学医学部附属病院 感染管理マニュアル「疥癬」（2026.6版）'],
        '一般条件：疥癬が記録にある人または疑いの人。通常疥癬と角化型（痂皮型）で対策が大きく違うので、病型を皮膚科で確認する',
        [['手指の間・手首・陰部などの発疹やトンネル、夜に強いかゆみ', /手指|手首|発疹|トンネル|かゆみ/],
         ['厚い角質や鱗屑（角化型ではかゆみがないこともある）、掻き傷の二次感染', /角質|鱗屑|掻き傷|感染/],
         ['家族・同室者・介護者のかゆみや発疹', /家族|同室|介護者/]],
        [['通常疥癬は標準予防策を基本とし、角化型は接触予防策（手袋・ガウン、個室の検討、器具の専用化）を追加する', /標準予防策|接触予防策|手袋|個室/],
         ['リネンと衣類は飛び散らないよう袋に入れ、50℃以上の湯に10分以上浸すなど施設の手順で扱う', /リネン|衣類|50℃/],
         ['指示された内服・外用薬を決められた範囲と間隔で行う', /内服|外用/]],
        [['治療を指示どおり続け、かゆみが残っても自己判断で薬を増やさず受診すること', /治療|かゆみ|受診/],
         ['家族の症状の確認と衣類の扱い方', /家族|衣類/]]),
      cp304('child-abuse-concern', /(?:児童|子ども|こども|小児)(?:への)?虐待(?!.{0,8}(?:なし|ない|否定|認めず|防止|予防|研修))|被虐待児|乳幼児揺さぶられ|揺さぶられ症候群|医療ネグレクト|育児放棄(?!.{0,6}(?:なし|否定))/, '子どもの虐待が疑われるときの観察と連携',
        ['大阪府『医療機関（医科・歯科）における子ども虐待予防・早期発見・初期対応の視点』（平成30年3月改訂）', '東京都 子ども虐待への対応に関する冊子 第3章（版年未確認）'],
        '一般条件：18歳未満の子どもに虐待の疑いが記録されている場合。看護師が一人で虐待と断定しない。疑いの段階で組織として通告につなぐ（児童虐待防止法第5条・第6条。守秘義務は通告を妨げない）',
        [['けが・あざ・熱傷の部位と状態、受傷の説明とのくい違いや説明の変化、受診の遅れ', /けが|あざ|熱傷|説明|受診の遅れ/],
         ['体重の増え方・栄養、口腔と皮膚の清潔、季節に合わない衣服', /体重|栄養|口腔|清潔|衣服/],
         ['子どもの表情と、親子のかかわり方', /表情|親子|かかわり/]],
        [['見たこと・聞いた言葉を解釈と分けてそのまま記録し、院内の虐待対応の窓口と医師へ速やかに共有する', /記録|窓口|共有/],
         ['子どもの安全を優先し、保護者を問い詰めず、児童相談所または区市町村への通告を組織で行う', /安全|問い詰め|通告/]],
        [['保護者の育児の困りごとや負担を聞き、相談先と支援の制度を伝えること', /困りごと|負担|相談|支援/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_304);
    // v.305: hypertensive disorders of pregnancy, urinary stones, vertebral compression fracture, syncope (general conditions in each scope).
    const cp305 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source, scope, edition: 'v.305', checked: '2026-12-05', next: '2027-10', op, tp, ep });
    const CPK_ROWS_305 = [
      cp305('hypertensive-pregnancy', /(?:妊娠高血圧(?:症候群|腎症)?|子癇|HELLP)(?!.{0,8}(?:なし|ない|否定|認めず|予防|既往))/, '妊娠高血圧症候群（重症化と子癇の早期発見）',
        ['MSDマニュアル プロフェッショナル版『妊娠高血圧腎症および子癇』（2024年3月レビュー、11月更新）'],
        '一般条件：妊娠中から産後の人で、妊娠高血圧症候群・妊娠高血圧腎症・子癇・HELLP症候群が記録にある場合。降圧の目標、薬、分娩の時期は医師が判断する',
        [['血圧（160/110以上は重症の所見）と尿蛋白、尿量', /血圧|尿蛋白|尿量/],
         ['強い頭痛、目の見え方の異常、心窩部や右上腹部の痛み、吐き気、息苦しさ、腱反射の高まり', /頭痛|見え方|心窩部|右上腹部|吐き気|息苦し|反射/],
         ['胎児の状態（NSTなど）、性器出血、血小板・肝酵素・クレアチニンの値', /胎児|NST|性器出血|血小板|肝酵素|クレアチニン/]],
        [['重症の所見やけいれんがあれば、人を呼んで安全を確保し、直ちに医師へ報告する', /けいれん|安全|報告/],
         ['硫酸マグネシウムの投与中は指示された観察と中毒時の拮抗薬の指示を確認し、出生後の児の眠りがち・筋緊張の低下・呼吸の抑制に注意する', /硫酸マグネシウム|拮抗薬|筋緊張|呼吸/]],
        [['頭痛、目のちらつき、みぞおちの痛みが出たらすぐ知らせること', /頭痛|目|みぞおち/],
         ['産後にも起こることがあるため、退院後も症状があれば連絡し、血圧の確認を続けること', /産後|退院後|血圧/]]),
      cp305('urolithiasis', /(?:尿路|尿管|腎|腎盂)結石(?:症)?(?!.{0,8}(?:なし|ない|否定|認めず|予防|既往))/, '尿路結石（痛みの緩和と閉塞・感染の早期発見）',
        ['日本泌尿器科学会ほか『尿路結石症診療ガイドライン 第3版』（2023年版）'],
        '一般条件：尿路の結石が記録にある人。治療法（自然排石を待つ・薬・処置）は結石の大きさと位置で医師が判断する。一律の飲水量はこの行では示さない',
        [['痛みの部位・強さ・波、吐き気', /痛み|吐き気/],
         ['発熱、悪寒、血圧の低下（尿の通り道がふさがった感染は敗血症に進むことがある）', /発熱|悪寒|血圧/],
         ['尿量、血尿、排石の有無、水腎症と腎機能の結果', /尿量|血尿|排石|水腎症|腎機能/]],
        [['指示された鎮痛薬を使い、効果を確かめる（解熱鎮痛薬の坐剤はアスピリン喘息の有無を確認する）', /鎮痛|アスピリン喘息/],
         ['発熱を伴うときは速やかに医師へ報告し、尿の通り道を確保する処置（尿管ステント・腎瘻）の指示に備える', /発熱|報告|ステント|腎瘻/]],
        [['熱が出る、尿が出にくい、痛みが抑えられないときは受診すること', /熱|尿|痛み/],
         ['再発予防は飲水・食事・体を動かすことが基本で、量や内容は結石の成分と病状に合わせて確認すること', /再発|飲水|食事/]]),
      cp305('vertebral-compression-fracture', /(?<!陳旧性)(?:圧迫骨折|椎体骨折)(?!.{0,8}(?:なし|ない|否定|認めず|予防|既往))/, '脊椎の圧迫骨折（神経症状の観察と早期の活動）',
        ['MSDマニュアル プロフェッショナル版『脊椎圧迫骨折』（2022年12月レビュー）'],
        '一般条件：脊椎の圧迫骨折・椎体骨折が記録にある人。外傷の大きい骨折は安定性の評価と固定が先で、安静度は医師の指示に従う。骨粗鬆症・転倒の援助はそれぞれの行と合わせる',
        [['腰や背中の痛みの強さと、動作による変化', /痛み|動作/],
         ['下肢のしびれや脱力、排尿・排便の障害など神経の症状', /しびれ|脱力|排尿|排便|神経/],
         ['身長の低下や背中の丸まり、離床と日常生活の動作の状況', /身長|背中|離床|動作/]],
        [['指示された鎮痛を行い、安静度の範囲で早くから体を動かせるように援助する', /鎮痛|安静度|体を動か/],
         ['神経の症状が新しく出たら、動かすのを控えて速やかに医師へ報告する', /神経|報告/],
         ['装具の指示がある場合は着け方と皮膚の状態を確認する', /装具|皮膚/]],
        [['足のしびれや力の入りにくさ、尿や便の異常があれば知らせること', /しびれ|力|尿|便/],
         ['骨粗鬆症の治療を続けること', /骨粗鬆症|治療/]]),
      cp305('syncope', /(?<!熱)失神(?!.{0,8}(?:なし|ない|否定|認めず|予防|既往))/, '失神（危険な原因の見分けと再発時の安全）',
        ['MSDマニュアル プロフェッショナル版『失神』（2024年8月レビュー）'],
        '一般条件：一時的に意識を失った記録がある人。原因は看護記録だけで決めず、診断は医師が行う。熱中症の熱失神は熱中症の行で扱う',
        [['起きた状況（運動中・臥位・長い立位など）、前ぶれ（冷汗・吐き気・目の前が暗くなる・動悸・胸痛）、回復までの時間と目撃者の情報', /状況|運動|臥位|前ぶれ|冷汗|動悸|胸痛|回復|目撃/],
         ['脈の不整、心電図、臥位と起立3分後の血圧・心拍数', /脈|心電図|起立|血圧/],
         ['打撲などの外傷、服薬（降圧薬・利尿薬・抗不整脈薬）、出血や脱水、血糖', /外傷|服薬|降圧薬|出血|脱水|血糖/]],
        [['運動中・臥位・前ぶれなしの失神、胸痛、繰り返し、大きな外傷は速やかに医師へ報告する', /運動中|胸痛|繰り返し|外傷|報告/],
         ['原因が分かるまで、起き上がりと歩行はそばで見守る', /起き上が|歩行|見守/]],
        [['失神したときの状況と前ぶれ、服用中の薬を医療者に伝えること', /状況|前ぶれ|薬/],
         ['運動中に起きる、胸痛がある、繰り返すときはすぐに受診すること', /運動|胸痛|繰り返|受診/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_305);
    // v.306: autonomic dysreflexia after spinal cord injury, myasthenia gravis, Guillain-Barré syndrome, peritoneal dialysis (general conditions in each scope).
    const cp306 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source, scope, edition: 'v.306', checked: '2026-12-05', next: '2027-10', op, tp, ep });
    const CPK_ROWS_306 = [
      cp306('autonomic-dysreflexia', /(?:自律神経(?:過反射|過緊張反射|反射障害)|(?:頸髄|頚髄|胸髄|脊髄)損傷)(?!.{0,8}(?:なし|ない|否定|認めず|予防目的|疑いは消失))/, '脊髄損傷の自律神経過反射（急な血圧上昇）',
        ['MSDマニュアル プロフェッショナル版『自律神経反射障害』（2023年2月レビュー、2024年6月更新）', '総合せき損センター 看護パンフレット『自律神経過緊張反射』'],
        '一般条件：脊髄損傷が記録にある人。主に第6胸髄より上の損傷で起こる。損傷の高さがそれより下の場合は当てはまらないことが多い。降圧薬の使用は医師の指示による',
        [['急な血圧上昇（ふだんの値との比較）と脈拍', /血圧|脈拍/],
         ['頭痛、損傷より上の発汗や顔の紅潮、鼻づまり、吐き気', /頭痛|発汗|紅潮|鼻づまり|吐き気/],
         ['誘因：尿のたまりやカテーテルの閉塞、便のたまり、褥瘡などの皮膚の刺激', /尿|カテーテル|便|褥瘡|皮膚/]],
        [['疑ったら血圧を測り、上半身を起こして衣服や腹帯などの締めつけをゆるめ、医師へ報告する', /血圧|上半身|締めつけ|報告/],
         ['原因を探して取り除く（尿の流れ、便、皮膚の順に確認し、直腸の処置は刺激になるため慎重に行う）', /原因|尿|便|直腸/]],
        [['頭痛や顔のほてり、発汗が急に出たら知らせること', /頭痛|ほてり|発汗/],
         ['尿と便を規則的に出し、皮膚を確認することが予防になること、家庭で血圧を測れるようにすること', /尿|便|皮膚|血圧/]]),
      cp306('myasthenia-gravis', /(?:重症筋無力症|筋無力症クリーゼ)(?!.{0,8}(?:なし|ない|否定|認めず|疑いは消失))/, '重症筋無力症（日内変動とクリーゼの早期発見）',
        ['MSDマニュアル プロフェッショナル版『重症筋無力症』（2024年3月レビュー）'],
        '一般条件：重症筋無力症が記録にある人。薬の調整と、急な悪化が病気の悪化か抗コリンエステラーゼ薬の過量かの判断は医師が行う',
        [['まぶたが下がる、物が二重に見える、力の入りにくさの一日の中での変化', /まぶた|二重|力|変化/],
         ['声の変化、むせ、飲み込みにくさ', /声|むせ|飲み込/],
         ['息苦しさ、呼吸の状態、肺活量（急に呼吸不全へ進むことがある）', /息苦し|呼吸|肺活量/],
         ['抗コリンエステラーゼ薬の服薬時刻と効き方、腹痛・下痢・唾液の増加', /服薬|腹痛|下痢|唾液/]],
        [['呼吸や飲み込みが急に悪くなったら直ちに医師へ報告し、呼吸の補助に備える', /呼吸|飲み込|報告/],
         ['休息をはさみ、力が出やすい時間帯に食事や活動を合わせる', /休息|食事|活動/],
         ['新しい薬が出るときは、症状を悪くする可能性のある薬（一部の抗菌薬、硫酸マグネシウム、カルシウム拮抗薬など）でないか医師・薬剤師に確認する', /薬|抗菌薬|硫酸マグネシウム|カルシウム拮抗薬/]],
        [['息苦しさやむせが強くなったらすぐに受診すること', /息苦し|むせ|受診/],
         ['感染は悪化のきっかけになるため、感染の予防と早めの相談をすること', /感染|相談/],
         ['受診のときは重症筋無力症があることを伝えること', /受診|伝え/]]),
      cp306('guillain-barre', /ギラン[・\-‐－]?バレ[ーイ](?:症候群)?(?!.{0,8}(?:なし|ない|否定|認めず|既往))/, 'ギラン・バレー症候群（呼吸と自律神経の観察）',
        ['MSDマニュアル プロフェッショナル版『ギラン・バレー症候群』（2024年3月レビュー、7月更新）'],
        '一般条件：ギラン・バレー症候群が記録にある人。筋力低下が進んでいる時期は呼吸の観察を優先する。治療と挿管の判断は医師が行う',
        [['筋力低下の広がり（下肢から上へ進むことが多い）、首を持ち上げる力', /筋力|首/],
         ['呼吸の状態、肺活量、飲み込みと発声', /呼吸|肺活量|飲み込|発声/],
         ['血圧の変動、不整脈、尿閉、腸の動き', /血圧|不整脈|尿閉|腸/],
         ['痛みやしびれ、下肢の腫れなど血栓の徴候', /痛み|しびれ|腫れ|血栓/]],
        [['肺活量の低下、首を持ち上げにくい、飲み込みの悪化は直ちに医師へ報告する', /肺活量|首|飲み込|報告/],
         ['体位を整えて皮膚と手足を保護し、指示の範囲で早くから関節を動かす', /体位|皮膚|関節/],
         ['伝える手段を用意し、不安に付き添う', /伝える|不安/]],
        [['息苦しさや飲み込みにくさが出たら知らせること', /息苦し|飲み込|知らせ/],
         ['回復には時間がかかることがあり、リハビリテーションを続けること', /回復|リハビリ/]]),
      cp306('peritoneal-dialysis', /(?:腹膜透析|CAPD)(?!.{0,8}(?:なし|ない|否定|中止|離脱|希望しない|選択しな))/, '腹膜透析（腹膜炎と出口部感染の早期発見）',
        ['日本透析医学会『腹膜透析ガイドライン2019』腹膜炎管理の章', 'MSDマニュアル プロフェッショナル版『腹膜透析』（2024年7月レビュー）'],
        '一般条件：腹膜透析を行っている、または始める人。血液透析とは管理が異なる。抗菌薬とカテーテルの扱いは医師が判断し、交換の手順は施設の指導に合わせる',
        [['排液の混濁（腹痛がなく混濁だけのこともある）', /混濁/],
         ['腹痛、発熱、吐き気', /腹痛|発熱|吐き気/],
         ['カテーテル出口部の赤み、痛み、かさぶた、膿', /出口部|赤み|痛み|膿/],
         ['体重、血圧、浮腫、除水量、便秘や下痢', /体重|血圧|浮腫|除水|便秘|下痢/]],
        [['排液が濁るときは排液を保存し、速やかに医師へ報告する', /排液|報告/],
         ['手洗いと清潔な手順でバッグ交換を行えるように、手技を一緒に確認する', /手洗い|清潔|手技/],
         ['視力・手先の動き・認知の変化や長い入院のあとは、手技の再指導と支援者を検討する', /視力|手先|認知|再指導|支援/]],
        [['排液の濁り、腹痛、発熱があれば次の受診を待たずに連絡すること', /濁り|腹痛|発熱|連絡/],
         ['接続部を汚した、チューブが破れたときはすぐに連絡すること', /接続|チューブ|連絡/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_306);
    // v.307: bacterial meningitis and two narrow-therapeutic-range drugs, theophylline and phenytoin (general condition = diagnosis or drug in use).
    const cp307 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source, scope, edition: 'v.307', checked: '2026-12-05', next: '2027-10', op, tp, ep });
    const CPK_ROWS_307 = [
      cp307('bacterial-meningitis', /(?:細菌性|化膿性)髄膜炎(?!.{0,6}(?:なし|否定|予防|既往|ワクチン))/, '細菌性髄膜炎（急性期の悪化の観察と感染対策）', ['MSDマニュアル プロフェッショナル版「急性細菌性髄膜炎」（2025年1月更新）'], '急性の細菌性（化膿性）髄膜炎の記載があるとき。ウイルス性髄膜炎には当てはめない。隔離の方法と期間は原因菌と院内の基準に従う',
        [['発熱・頭痛・項部硬直・羞明と、意識や精神状態の変化、けいれん（高齢者や免疫が低い人では目立たないことがあり、乳児では不機嫌や大泉門の膨らみにも注意）', /発熱|頭痛|項部硬直|羞明|意識|けいれん|不機嫌|大泉門/],
         ['血圧・脈拍・呼吸の変化と、紫斑や点状出血の出現', /血圧|脈拍|呼吸|紫斑|点状出血/]],
        [['指示された抗菌薬などの治療を遅れずに始められるように支え、けいれんに備えて安全を整える', /抗菌薬|治療|けいれん|安全/],
         ['治療開始からの一定期間は、指示と院内の基準に沿った隔離と手袋・マスク・ガウンの使用を行う', /隔離|手袋|マスク|ガウン|基準/]],
        [['家族など長く接触した人に予防内服が必要かを医師に確認して伝えること、強い頭痛や意識の変化はすぐ知らせること', /家族|接触|予防内服|頭痛|意識|知らせ/]]),
      cp307('theophylline', /テオフィリン|テオドール|テオロング|ユニフィル/, 'テオフィリン使用中の観察（中毒の早期発見）', ['患者向医薬品ガイド テオロング錠（エーザイ, 2023年10月更新）'], 'テオフィリン製剤を使用しているとき。血中濃度の目標と用量の調整は医師の指示に従う',
        [['吐き気・嘔吐、頭痛・不眠・興奮、頻脈・不整脈、けいれんや意識の変化', /吐き気|嘔気|嘔吐|頭痛|不眠|興奮|頻脈|不整脈|けいれん|意識/],
         ['血中濃度と血清カリウム、発熱（特に小児）、てんかんやけいれんの既往、喫煙状況の変化とカフェインの多量摂取、併用薬', /血中濃度|カリウム|発熱|てんかん|けいれん|喫煙|カフェイン|併用/]],
        [['中毒が疑われる症状があれば次の服薬の前に医師へ報告し、指示を確認する', /中毒|症状|報告|指示/]],
        [['2回分をまとめて飲んだり間隔を詰めたりせず、自己判断で量を変えないこと、禁煙や喫煙の再開・発熱は医師に伝えること', /2回分|間隔|自己判断|量|喫煙|禁煙|発熱|伝え/]]),
      cp307('phenytoin', /(?<!ホス)フェニトイン|アレビアチン|ヒダントール/, 'フェニトイン使用中の観察（過量と副作用）', ['アレビアチン錠 添付文書（2026年4月改訂 第3版）'], 'フェニトインの内服などを続けているとき。血中濃度の目標と用量の調整は医師の指示に従う',
        [['眼振・ろれつの回りにくさ・ふらつき・物が二重に見えるなど過量の徴候、眠気', /眼振|ろれつ|構音|ふらつ|失調|複視|二重|眠気/],
         ['発疹・発熱・黄疸などの重い副作用の徴候、血中濃度・肝腎機能・血液検査、併用薬と経腸栄養の有無、発作の状況', /発疹|発熱|黄疸|血中濃度|肝|腎|血液|併用|経腸|発作/]],
        [['ふらつきや眠気があるときは移動を見守って転倒を防ぎ、過量や発疹の徴候は早く報告する', /ふらつ|眠気|見守り|転倒|発疹|報告/]],
        [['自己判断で急に中止や減量をしないこと（重い発作が続くおそれ）、発疹や発熱はすぐ相談すること、運転など危険を伴う作業は控えること', /自己判断|中止|減量|発作|発疹|発熱|相談|運転/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_307);
    // v.308: suspected elder abuse, young carers and oral amiodarone (general conditions only).
    const CPK_META308 = { edition: '2026-12-06 知識追加', checked: '2026-12-06', next: '2027-10' };
    const cpk308 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source, scope, ...CPK_META308, op, tp, ep });
    const CPK_ROWS_308 = [
      cpk308('elder-abuse-concern', /(?:高齢者虐待|介護放棄|経済的虐待)(?!.{0,6}(?:なし|否定|防止|研修))/, '高齢者の虐待が疑われるときの観察と連携', ['厚生労働省老健局の高齢者虐待対応マニュアル（改訂版、表紙の発行年月は未確認）'], '高齢者への虐待や介護放棄の疑いが記載されているとき。あざなどの所見だけで虐待と決めない。家族を責める言い方をしない',
        [['説明と合わない外傷やあざ、体や衣類の汚れ、脱水・低栄養・褥瘡、服薬の状況、金銭の扱いの訴え', /外傷|あざ|汚れ|脱水|低栄養|褥瘡|服薬|金銭/],
         ['本人と家族の発言・態度、介護者の負担や困りごと', /発言|態度|介護者|負担|困り/]],
        [['確認した日時・場所と、状態や発言をありのまま記録し、一人で判断せずチームと院内の担当部門へ共有する', /日時|記録|チーム|担当|共有/],
         ['本人の安全を確保し、市町村や地域包括支援センターへの相談・通報の手順に沿う', /安全|市町村|地域包括|相談|通報/]],
        [['介護する家族へ、休息の手段や相談できる窓口を伝える', /家族|休息|相談|窓口/]]),
      cpk308('young-carer', /ヤングケアラー(?!.{0,6}(?:なし|否定|研修))/, 'ヤングケアラー（家族の世話を担う子ども・若者）', ['厚生労働省 介護保険最新情報Vol.1275（2024年6月12日）', 'こども家庭庁 支援局 行政説明資料「保健師×ヤングケアラー支援」（2024年度）'], '子どもや若者が家族の介護や世話を担っている記載があるとき。手伝いのすべてを支援が必要な状態と決めない',
        [['担っている世話の内容と時間、通学や仕事への影響（遅刻・欠席・勉強の時間）、睡眠と体調、孤立の様子', /世話|時間|通学|仕事|遅刻|欠席|勉強|睡眠|体調|孤立/]],
        [['本人と家族の気持ちを聞き、家族を責めずに関わる。子ども・若者を介護力の前提にせず、サービスの利用を調整する', /気持ち|責め|介護力|サービス|調整/],
         ['緊急性を確認し、同意を得ながら学校やこども家庭センターなどと連携する', /緊急|同意|学校|こども家庭センター|連携/]],
        [['困ったときに相談できる人と窓口があることを、年齢に合う言葉で伝える', /相談|窓口|年齢/]]),
      cpk308('amiodarone', /(?:アミオダロン|アンカロン)(?!.{0,6}(?:なし|中止予定|アレルギー))/, 'アミオダロン使用中の観察（肺・甲状腺・肝・眼・脈）', ['アミオダロン塩酸塩錠100mg 添付文書（2024年7月改訂 第2版）'], 'アミオダロンを内服している、または中止して間もないとき（半減期が長く、中止後も副作用が続くことがある）。検査の間隔と用量は医師の指示に従う',
        [['咳・息切れ・発熱と呼吸音・SpO2（間質性肺炎）、脈拍・血圧・心電図、めまいや失神', /咳|息切れ|発熱|呼吸音|SpO2|脈拍|血圧|心電図|めまい|失神/],
         ['甲状腺機能・肝機能・血清カリウム・胸部の画像などの定期検査、見え方の変化、併用薬（ワルファリン・ジゴキシンなど）', /甲状腺|肝|カリウム|胸部|検査|見え|併用|ワルファリン|ジゴキシン/]],
        [['息切れや徐脈などの変化は早く医師へ報告し、定期検査を受けられるように調整する', /息切れ|徐脈|報告|検査|調整/]],
        [['咳・息切れ・めまい・見えにくさはすぐ伝えること、自己判断で中止や変更をしないこと、他の受診先や薬局に服用を伝えること', /咳|息切れ|めまい|見えにく|自己判断|中止|受診|薬局|伝え/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_308);
    // v.309: cast / splint / traction, lower-limb amputation, intussusception and infant RSV bronchiolitis (general conditions only).
    const CPK_META309 = { edition: '2026-12-06 知識追加', checked: '2026-12-06', next: '2027-10' };
    const cpk309 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source, scope, ...CPK_META309, op, tp, ep });
    const CPK_ROWS_309 = [
      cpk309('cast-traction', /ギプス(?!.{0,6}(?:除去|抜去|なし|カット済))|シーネ固定|副子固定|(?:直達|介達|鋼線|皮膚)牽引/, 'ギプス・シーネ固定と牽引中の観察（区画の圧迫・神経・皮膚）', ['MSDマニュアル プロフェッショナル版「コンパートメント症候群」（2022年12月）「ギプス固定」（2024年3月）', '日本整形外科学会「腓骨神経麻痺」（版・年は未確認）'], '手足を固定または牽引しているときに使う。除去後には使わない。挙上や固定の調整は指示に従う。牽引の重錘や刺入部の管理は施設の手順を確認する',
        [['痛みの急な増強や指を伸ばされたときの痛み、しびれ・感覚の低下・動かしにくさ、指先の色・温度・毛細血管の戻り・腫れ（脈が触れても否定しない）', /痛み|しびれ|感覚|動|色|温度|毛細血管|腫/],
         ['足関節と足指を上に反らせるか、下腿の外側から足の甲の感覚、固定の縁や骨の出たところの皮膚', /足関節|足指|下腿|足の甲|皮膚|縁/]],
        [['膝の下の外側（腓骨頭）を固定具や寝具で圧迫せず、脚が外向きに倒れないように整える', /腓骨頭|圧迫|外向き|外旋/],
         ['締め付けや神経・血流の変化が疑われたら、様子を見ずにすぐ医師へ報告する', /締め付け|血流|神経|報告/]],
        [['痛みが強くなる・しびれ・指の色の変化はすぐ知らせること、固定の中に物を入れない・濡らさない・自分で切らないこと', /痛み|しびれ|色|知らせ|物を入れ|濡ら|切ら/]]),
      cpk309('lower-limb-amputation', /下肢切断|大腿切断|下腿切断|膝(?:関節)?離断|股(?:関節)?離断|断端|幻肢/, '下肢切断後の観察と援助（断端・拘縮・幻肢痛）', ['MSDマニュアル プロフェッショナル版「下肢切断のリハビリテーション」（2023年11月）「残存肢の疼痛」（2025年2月更新）', '日本リハビリテーション医学会「下肢切断のリハビリテーション診療指針」（2025年）'], '下肢の切断後に使う。指や上肢の切断にはそのまま使わない。良肢位と断端の巻き方は術式と指示に従う',
        [['断端の発赤・熱感・腫れ・出血や排液・創の離開・色の変化・臭い、発熱', /断端|発赤|熱感|腫|出血|排液|離開|臭|発熱/],
         ['断端の痛みと幻肢痛の区別、股関節と膝の伸びにくさ、移乗時のバランス、気持ちの落ち込み', /痛み|幻肢|股関節|膝|拘縮|移乗|バランス|気持ち|落ち込/]],
        [['指示された方法で断端の圧迫と保護を続け、股関節や膝が曲がったままにならない姿勢と運動を支える', /圧迫|保護|姿勢|運動|拘縮|伸ば/],
         ['脚があるつもりで立ち上がって転ばないように、起き上がりと移乗を見守る', /立ち上が|転|移乗|見守/]],
        [['毎日の断端の見方と清潔、傷ができたら義足を使わず相談すること、幻肢痛は我慢せず伝えること', /断端|清潔|義足|幻肢|相談|伝え/]]),
      cpk309('intussusception', /腸重積(?!.{0,6}(?:既往なし|否定))/, '腸重積症（小児）の観察と再発への注意', ['MSDマニュアル プロフェッショナル版「腸重積症」（2023年9月）', '日本小児外科学会「腸重積症」（版・年は未確認）'], '主に乳幼児の腸重積に使う。整復後の経口再開と退院の基準は医師の指示に従う',
        [['繰り返す腹痛や不機嫌の間隔、嘔吐、血便、ぐったりした様子', /腹痛|不機嫌|嘔吐|血便|ぐったり/],
         ['顔色・脈拍・体温・腹部の状態（穿孔やショックの徴候）、整復後の症状の再出現', /顔色|脈拍|体温|腹部|穿孔|ショック|整復後|再/]],
        [['指示された絶食と輸液を守り、症状の再出現や急な悪化はすぐ報告する', /絶食|輸液|再出現|悪化|報告/]],
        [['整復後も再発することがあり、同じような泣き方・嘔吐・血便があれば早く受診することを家族に説明する', /再発|泣|嘔吐|血便|受診|家族/]]),
      cpk309('rsv-bronchiolitis', /RSウイルス(?!.{0,8}(?:陰性|ワクチン|抗原陰性))|RSV感染|細気管支炎/, 'RSウイルス感染・細気管支炎（乳幼児の呼吸と哺乳）', ['厚生労働省「RSウイルス感染症に関するQ&A」（2026年4月改訂）', 'MSDマニュアル プロフェッショナル版「細気管支炎」（2024年3月）'], '乳幼児のRSウイルス感染や細気管支炎に使う。ワクチン接種や検査陰性の記載には使わない。酸素や吸入は指示に従う',
        [['呼吸が止まる様子、呼吸数、陥没呼吸、喘鳴、SpO2、顔色、活気', /呼吸が止ま|無呼吸|呼吸数|陥没|喘鳴|SpO2|顔色|活気/],
         ['哺乳量や水分の摂取、嘔吐、尿の回数と量、体温', /哺乳|水分|嘔吐|尿|体温/]],
        [['指示された酸素と水分の管理を行い、少量ずつの哺乳を支える', /酸素|水分|少量|哺乳/],
         ['手指衛生と接触・飛沫への対策を行い、触れる物の清潔を保つ', /手指衛生|接触|飛沫|清潔/]],
        [['呼吸が苦しそう・哺乳できないときは受診し、呼吸が止まる・顔色が悪い・ぐったりはすぐ救急を呼ぶこと、家庭での手洗いを家族に説明する', /呼吸|哺乳|受診|救急|手洗い|家族/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_309);
    // v.310: adrenal insufficiency, multiple myeloma, DIC, infective endocarditis, oral tacrolimus and thiamazole (conditional).
    const CPK_META310 = { edition: '2026-12-06 知識追加', checked: '2026-12-06', next: '2027-10' };
    const cpk310 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source, scope, ...CPK_META310, op, tp, ep });
    const CPK_ROWS_310 = [
      cpk310('adrenal-insufficiency', /(?:副腎(?:皮質)?(?:機能)?(?:不全|低下症)|副腎クリーゼ|アジソン病)(?!.{0,6}(?:なし|否定))/, '副腎皮質機能低下症（ホルモン補充と副腎クリーゼ）', ['MSDマニュアル家庭版「副腎皮質機能低下症」（2024年2月レビュー、10月更新）', 'MSDマニュアル プロフェッショナル版「二次性副腎皮質機能低下症」（2024年2月）'], '副腎皮質機能低下の診断があるときに使う。補充量と体調不良時の増量は医師の指示に従う',
        [['強い脱力・腹痛・吐き気・嘔吐・下痢・血圧低下・意識の変化（副腎クリーゼを考える）', /脱力|腹痛|吐き気|嘔吐|下痢|血圧|意識/],
         ['体温や感染・けが・手術などの負担、食事量、体重、血糖、ナトリウム、立ちくらみ', /体温|感染|けが|手術|食事|体重|血糖|ナトリウム|立ちくらみ/]],
        [['補充の薬を指示の時刻に確実に使い、絶食や嘔吐で飲めないときは代わりの方法を医師へ確認する', /補充|時刻|絶食|嘔吐|確認/], ['クリーゼが疑われる変化はすぐ報告し、指示された注射や輸液の準備を急ぐ', /クリーゼ|報告|注射|輸液/]],
        [['自己判断で中止や減量をしないこと、発熱や嘔吐のときの対応を事前に医師と決めること、病名と薬を書いたカードを持つこと', /中止|減量|発熱|嘔吐|カード/]]),
      cpk310('multiple-myeloma', /多発性骨髄腫(?!.{0,6}(?:なし|否定))/, '多発性骨髄腫（骨・腎・感染・高カルシウム血症）', ['国立がん研究センター「多発性骨髄腫の原因・症状について」（2025年4月更新）', 'MSDマニュアル プロフェッショナル版「多発性骨髄腫」（2024年8月）'], '多発性骨髄腫の診断があるときに使う。安静度・水分量・カルシウムやビタミンDの扱いは、骨の状態、心臓と腎臓の機能、医師の指示に合わせる',
        [['背中や胸などの骨の痛み、下肢の脱力やしびれ、排尿・排便の変化（骨折や脊髄の圧迫）', /骨の痛み|脱力|しびれ|排尿|排便|骨折|脊髄/],
         ['口の渇き・便秘・吐き気・意識の変化、尿量とクレアチニン・カルシウム、発熱、貧血や出血の症状', /渇き|便秘|吐き気|意識|尿量|クレアチニン|カルシウム|発熱|貧血|出血/]],
        [['急な背部痛や下肢の麻痺があれば動かさずにすぐ報告し、移動は骨に無理な力がかからない方法で支える', /背部痛|麻痺|報告|移動|骨/], ['指示の範囲で水分を保ち、脱水を避ける', /水分|脱水/]],
        [['急な痛みや脚の力の入りにくさ、発熱はすぐ知らせること、痛み止めや健康食品を自己判断で足さないこと', /痛み|脚|発熱|知らせ|痛み止め|健康食品/]]),
      cpk310('dic', /播種性血管内凝固|(?<![A-Za-z])DIC(?![A-Za-z]|スコア)(?!.{0,6}(?:なし|否定|は認め))/, '播種性血管内凝固症候群（出血と血栓）', ['MSDマニュアル プロフェッショナル版「播種性血管内凝固症候群（DIC）」（2023年9月レビュー、11月更新）'], 'DICの診断や治療の記録があるときに使う。血液製剤や抗凝固薬は原因と病型で異なり、医師の指示に従う',
        [['穿刺部や粘膜の出血、皮下出血、血尿・黒色便、意識の変化、血圧と脈拍', /穿刺|粘膜|皮下出血|血尿|黒色便|意識|血圧|脈拍/],
         ['尿量、呼吸とSpO2、手足の色や腫れ（血栓や臓器の障害）、血小板・PT・APTT・フィブリノゲン・Dダイマーの推移', /尿量|呼吸|SpO2|手足|血小板|PT|フィブリノ|ダイマー/]],
        [['穿刺を必要最小限にして圧迫止血を長めに行い、皮膚や粘膜を傷つけないように援助する', /穿刺|圧迫|止血|皮膚|粘膜/], ['原因の病気の治療と、指示された血液製剤・薬を確実に行い、急な出血や意識の変化はすぐ報告する', /原因|血液製剤|薬|出血|意識|報告/]],
        [['出血や、息苦しさ・手足の腫れに気づいたら知らせることを本人・家族に説明する', /出血|息苦し|腫れ|知らせ/]]),
      cpk310('infective-endocarditis', /感染性心内膜炎(?!.{0,8}(?:なし|否定|予防|既往|リスク))/, '感染性心内膜炎（塞栓・心不全と治療の継続）', ['MSDマニュアル プロフェッショナル版「感染性心内膜炎」（2024年7月レビュー、12月更新）'], '感染性心内膜炎の診断や治療中に使う。抗菌薬の期間、安静度、抗凝固薬は医師の指示に従う。歯科処置前の予防投与は主治医と歯科医に確認する',
        [['体温の推移、盗汗やだるさ、息切れ・むくみ・体重増加などの心不全の症状、心音の変化の報告内容', /体温|盗汗|だるさ|息切れ|むくみ|体重|心不全|心音/],
         ['麻痺や言葉の出にくさ、脇腹や左上腹部の痛み、血尿、結膜の点状出血や指先の痛む結節（塞栓の徴候）', /麻痺|言葉|脇腹|左上腹部|血尿|点状出血|結節|塞栓/]],
        [['血液培養の指示があるときは抗菌薬の開始前に採取されたかを確認し、抗菌薬は指示の時刻を守る', /血液培養|抗菌薬|時刻/], ['麻痺や急な痛み、呼吸の悪化はすぐ報告し、点滴の挿入部を清潔に保つ', /麻痺|痛み|呼吸|報告|挿入部|清潔/]],
        [['症状が軽くなっても治療を自己判断でやめないこと、歯みがきと歯科受診を続け、受診先に病歴を伝えること、再び発熱したら早く相談すること', /治療|歯|病歴|発熱|相談/]]),
      cpk310('tacrolimus', /(?:タクロリムス(?!.{0,6}(?:軟膏|外用|点眼|中止))|プログラフ|グラセプター)/, 'タクロリムス内服（腎・カリウム・血糖・感染）', ['患者向医薬品ガイド「タクロリムス錠」（日医工、2024年6月更新）'], 'タクロリムスの内服中に使う。軟膏や点眼には使わない。検査の間隔と目標の血中濃度は病気ごとに医師が決める',
        [['尿量・むくみ・クレアチニン・カリウム、血圧、血糖と口の渇き、動悸や息切れ', /尿量|むくみ|クレアチニン|カリウム|血圧|血糖|渇き|動悸|息切れ/],
         ['発熱などの感染の症状、手のふるえ・頭痛・けいれん、あざや出血、血中濃度の結果', /発熱|感染|ふるえ|頭痛|けいれん|あざ|出血|血中濃度/]],
        [['血中濃度を測る採血と服薬の時刻の指示を確認し、併用してはいけない薬（一部の利尿薬など）がないか薬剤師と確かめる', /血中濃度|採血|時刻|併用|薬剤師/]],
        [['グレープフルーツジュースとセイヨウオトギリソウを含む食品を控えること、飲み忘れても2回分をまとめて飲まないこと、生ワクチンは受ける前に必ず相談し、発熱は知らせること', /グレープフルーツ|オトギリソウ|2回分|ワクチン|発熱/]]),
      cpk310('thiamazole', /(?:チアマゾール|メルカゾール)(?!.{0,6}(?:中止|未開始))/, 'チアマゾール内服（無顆粒球症の早期発見）', ['PMDA「医薬品適正使用のお願い」No.5 メルカゾール（2011年12月）', '厚生労働省 血液疾患に関する対応マニュアル（無顆粒球症の項。版は未確認）'], 'チアマゾールの使用中に使う。現行の添付文書で検査の間隔を確認する',
        [['発熱・のどの痛み・強いだるさ（無顆粒球症を考える）', /発熱|のど|咽頭|だるさ/],
         ['白血球数と分画の結果と減少の傾向、開始からの期間（少なくとも開始後2か月は原則2週ごと）', /白血球|分画|減少|開始|2週/]],
        [['指示された血液検査が予定どおり行われるように調整し、症状や白血球の減少はすぐ医師へ報告する', /血液検査|予定|症状|減少|報告/]],
        [['発熱やのどの痛みが出たら次の受診を待たずに直ちに受診し、この薬を飲んでいることを伝えること', /発熱|のど|直ちに|受診|伝え/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_310);
    // v.301（main）: 知識リクエスト（2026-12-04・12-05）の残りを、Claude が一般的な看護知識として回答して追加した行。
    // 出典は資料の名前までを書き、版・更新日を確かめていないものは「未確認」と明記する（推測で埋めない）。条件に当てはまるときだけ使う。
    const CPK_META311 = { edition: '2026-12-08 知識リクエストへの回答', checked: '2026-12-08', next: '2027-10' };
    const cpk311 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source, scope, ...CPK_META311, op, tp, ep });
    const N311 = '(?!.{0,6}(?:なし|無し|ない|なく|否定|は認め|\\(-\\)|（-）|（－）))';
    const r311 = s => new RegExp(`(?:${s})${N311}`);
    const SRC_MSD = n => `MSDマニュアル プロフェッショナル版「${n}」（版・更新日は未確認）`;
    const CPK_ROWS_311 = [
      cpk311('jejunostomy', r311('腸瘻|空腸瘻|PEJ|経腸栄養(?:チューブ)?.{0,4}空腸'), '腸瘻（空腸への経腸栄養）', [SRC_MSD('経管栄養'), '日本静脈経腸栄養学会「静脈経腸栄養ガイドライン」（版は未確認）'], '腸瘻・空腸チューブから栄養を入れているときに使う。胃瘻の行と重なる確認（固定・皮膚）はそちらを使う。注入の速度・量は医師・栄養の指示に従う。',
        [['下痢・腹部膨満・腹痛・嘔気（空腸は胃のように貯められないため、速さや量に影響されやすい）', /下痢|膨満|腹痛|嘔気/], ['チューブの固定の位置・長さ、挿入部の皮膚の発赤・漏れ、閉塞の有無', /固定|長さ|皮膚|発赤|漏れ|閉塞/]],
        [['注入はポンプなどで指示の速度を守り、上体を起こした姿勢で行う', /ポンプ|速度|上体/], ['薬を入れる前後は指示の量の水で流し、つまりを防ぐ（細いチューブは閉塞しやすい）', /薬|水で流|つまり|閉塞/]],
        [['チューブを引っぱらないこと、腹痛・下痢・漏れがあれば知らせること', /引っぱら|腹痛|下痢|漏れ|知らせ/]]),
      cpk311('antibiotic-therapy', r311('抗菌薬|抗生剤|抗生物質|セファゾリン|セフトリアキソン|メロペネム|タゾバクタム|アンピシリン|レボフロキサシン|クリンダマイシン'), '抗菌薬の投与（アレルギー・下痢・効果の確認）', [SRC_MSD('抗菌薬の概要'), '厚生労働省「抗微生物薬適正使用の手引き」（版は未確認）'], '抗菌薬を全身に使っているときに使う。薬ごとの細かな副作用はその薬の行を使い、投与量・期間は医師の指示に従う。',
        [['初回投与の後の発疹・かゆみ・息苦しさ・血圧低下（アレルギー・アナフィラキシー）', /初回|発疹|かゆみ|息苦し|血圧/], ['体温・炎症の値・感染した部位の症状の推移と、下痢の回数・性状（C. difficile 感染症を考える）', /体温|炎症|部位|下痢/]],
        [['投与前にアレルギー歴を確認し、指示の時刻・間隔を守って投与する', /アレルギー歴|時刻|間隔/], ['下痢が続くときは便の性状を記録して報告し、接触予防策の必要を確かめる', /下痢|便|報告|接触予防/]],
        [['症状が軽くなっても自己判断で飲むのをやめないこと、発疹や下痢が出たら知らせること', /自己判断|やめない|発疹|下痢|知らせ/]]),
      cpk311('heparin', r311('ヘパリン(?!ロック|類似物質|加生理食塩)|未分画ヘパリン'), 'ヘパリンの投与（出血とヘパリン起因性血小板減少症）', [SRC_MSD('ヘパリン起因性血小板減少症'), '添付文書「ヘパリンナトリウム注」（版は未確認）'], 'ヘパリンを治療・予防の目的で静脈内・皮下に使っているときに使う。ルートを満たすためだけのヘパリンロックには使わない。',
        [['穿刺部・歯肉・尿・便の出血、皮下出血、血圧と脈拍', /穿刺|歯肉|尿|便|出血|血圧|脈拍/], ['血小板数の推移と、新しい血栓の徴候（片足の腫れ・痛み、息苦しさ、麻痺）（ヘパリン起因性血小板減少症を考える）', /血小板|血栓|腫れ|息苦し|麻痺/]],
        [['持続投与は指示の速度を守り、採血の結果（APTT など）で指示が変わったら確実に反映する', /速度|採血|APTT|指示/], ['穿刺の後は圧迫止血を長めに行い、出血や血小板の急な減少はすぐ報告する', /穿刺|圧迫|止血|出血|血小板|報告/]],
        [['出血やあざ、足の腫れ・息苦しさに気づいたらすぐ知らせること', /出血|あざ|腫れ|息苦し|知らせ/]]),
      cpk311('oral-hypofunction', r311('口腔機能(?:の)?低下|口腔乾燥|口の渇き|咀嚼(?:力)?(?:の)?低下|噛む力(?:の)?低下|舌(?:の)?(?:運動|圧)(?:の)?低下|オーラルフレイル'), '口腔機能の低下（噛む・飲み込む・口の清潔）', ['日本老年歯科医学会「口腔機能低下症に関する基本的な考え方」（版は未確認）', SRC_MSD('口腔乾燥症')], '口の渇き・噛む力や舌の動きの低下・食べこぼしなどの記録があるときに使う。嚥下障害の行と重なる観察はそちらを使う。',
        [['口の中の乾燥・汚れ・舌苔・義歯の合い方、噛める食べ物の種類', /乾燥|汚れ|舌苔|義歯|噛め/], ['食べこぼし・むせ・食事にかかる時間、食事量と体重の推移', /食べこぼし|むせ|時間|食事量|体重/]],
        [['食前に口の中を湿らせ、食後と就寝前に口腔ケアを行う（義歯の清掃を含む）', /湿らせ|口腔ケア|義歯/], ['噛む力に合わせた食事の形態を栄養士・歯科と相談する', /噛む|形態|栄養士|歯科/]],
        [['毎日の口のケアと、合わない義歯や口の痛みは歯科に相談すること', /口のケア|義歯|痛み|歯科/]]),
      cpk311('incontinence-associated-dermatitis', r311('失禁関連皮膚炎|IAD|おむつ(?:かぶれ|皮膚炎)|陰部(?:の)?(?:発赤|びらん|皮膚炎)|殿部(?:の)?(?:発赤|びらん)'), '失禁関連皮膚炎（尿・便による皮膚の傷み）', ['日本創傷・オストミー・失禁管理学会「IAD-setに基づくIADの予防と管理」（版は未確認）'], '尿・便の失禁やおむつの使用があり、殿部・陰部の発赤やびらんの記録があるときに使う。圧迫による褥瘡とは分けて観察する。',
        [['殿部・陰部の発赤・びらん・痛みの範囲と、尿・便が皮膚に触れている時間', /殿部|陰部|発赤|びらん|痛み|時間/], ['便の性状（下痢は皮膚を傷めやすい）と失禁の回数', /便|下痢|失禁/]],
        [['汚れたらすぐ交換し、こすらずに弱酸性の洗浄剤で洗い、押さえ拭きする', /交換|こすらず|洗浄|押さえ拭き/], ['撥水性の保護剤で皮膚を守り、下痢が続くときは原因の確認を医師と相談する', /撥水|保護剤|下痢|相談/]],
        [['陰部・殿部のひりひり感や痛みがあれば伝えること', /陰部|殿部|ひりひり|痛み|伝え/]]),
      cpk311('visual-impairment', r311('視覚障害|視力(?:の)?(?:低下|障害)|見えにくい|弱視|失明|全盲'), '視覚障害（安全と生活の工夫）', ['日本眼科学会「ロービジョンケア」に関する資料（版は未確認）', SRC_MSD('視力低下の概要')], '見えにくさ・視力低下・失明の記録があるときに使う。急に見えなくなった場合は眼の病気の行（緑内障・網膜剥離など）を先に使う。',
        [['どの程度・どの範囲が見えにくいか（中心・周辺・明るさ）と、見え方の急な変化', /程度|範囲|中心|周辺|明るさ|急な変化/], ['病室での移動・食事・服薬で困っていることと転倒の危険', /移動|食事|服薬|転倒/]],
        [['物の配置を決めて動かさず、動かすときは本人に伝える。入室時は名前を名乗って声をかける', /配置|伝え|名乗|声をかけ/], ['薬や書類は大きな文字・色の工夫・読み上げで確認できるようにする', /大きな文字|色|読み上げ/]],
        [['見え方が急に変わったときはすぐ知らせること、退院後に使える支援（ロービジョン外来・福祉）があること', /見え方|急に|知らせ|ロービジョン|福祉/]]),
      cpk311('hearing-impairment', r311('(?<!突発性)難聴(?!.{0,2}(?:の)?予防)|聴力(?:の)?(?:低下|障害)|聞こえにくい|聞き取りにくい|補聴器|人工内耳'), '聴覚障害（伝わる話し方）', [SRC_MSD('難聴'), '日本耳鼻咽喉科頭頸部外科学会「難聴」に関する一般向け資料（版は未確認）'], '聞こえにくさ・補聴器の使用の記録があるときに使う。急に聞こえなくなった場合は突発性難聴の行を使う。',
        [['どちらの耳がどの程度聞こえにくいか、補聴器の有無と電池・装着の状態', /耳|程度|補聴器|電池|装着/], ['説明が伝わっているか（返事だけでなく内容を言ってもらえるか）と、ナースコールの使い方', /説明|伝わ|内容|ナースコール/]],
        [['正面から顔を見せ、ゆっくり・はっきり・短く話し、必要なら筆談や文字を使う', /正面|ゆっくり|はっきり|筆談|文字/], ['補聴器は外したときの置き場所を決め、紛失を防ぐ', /補聴器|置き場所|紛失/]],
        [['聞き取れないときは遠慮せず聞き返してよいこと、補聴器の手入れ', /聞き返|補聴器|手入れ/]]),
      cpk311('valvular-heart-disease', r311('弁膜症|大動脈弁(?:狭窄|閉鎖不全)|僧帽弁(?:狭窄|閉鎖不全)|TAVI|弁置換術|弁形成術'), '心臓弁膜症（心不全・失神・弁置換後）', ['日本循環器学会・日本胸部外科学会ほか「弁膜症治療のガイドライン」（2020年改訂版）', SRC_MSD('心臓弁膜症の概要')], '弁膜症の診断や、弁の治療（置換・形成・TAVI）の記録があるときに使う。心不全の行と重なる観察はそちらも使う。',
        [['息切れ・むくみ・体重増加（心不全）、胸痛、めまい・失神（大動脈弁狭窄で起こりやすい）', /息切れ|むくみ|体重|胸痛|めまい|失神/], ['弁の治療後は、発熱と傷の状態、抗凝固薬を使っていれば出血の徴候', /発熱|傷|抗凝固|出血/]],
        [['労作で症状が出るときは活動の量と休息を調整し、失神の危険があれば移動に付き添う', /労作|活動|休息|失神|付き添/], ['抗凝固薬は指示どおりに投与し、採血の結果を確認する', /抗凝固|指示|採血/]],
        [['息切れ・むくみ・失神、発熱が続くときは早く受診すること、歯科治療の前に病歴を伝えること', /息切れ|むくみ|失神|発熱|受診|歯科/]]),
      cpk311('aortic-aneurysm', r311('大動脈瘤|腹部大動脈瘤|胸部大動脈瘤|AAA|ステントグラフト'), '大動脈瘤（破裂の早期発見と術後）', ['日本循環器学会ほか「大動脈瘤・大動脈解離診療ガイドライン」（2020年改訂版）', SRC_MSD('腹部大動脈瘤')], '大動脈瘤の診断、手術・ステントグラフト治療の記録があるときに使う。大動脈解離はその行を使う。',
        [['急な強い胸・背中・腹・腰の痛み、血圧の低下と脈の増加、顔色（破裂を考える）', /痛み|血圧|脈|顔色|破裂/], ['血圧の値と指示の範囲、治療後は足の血流（色・冷たさ・痛み）と尿量', /血圧|指示|足|血流|尿量/]],
        [['血圧を指示の範囲に保ち、いきみ・急な動き・便秘を避ける援助をする', /血圧|いきみ|便秘/], ['急な痛みや血圧の低下はすぐ報告し、緊急の対応に備える', /痛み|血圧|報告|緊急/]],
        [['急に強い痛みが出たらすぐ知らせること（救急要請）、血圧の薬を続けること、禁煙', /痛み|知らせ|救急|血圧|禁煙/]]),
      cpk311('esophageal-cancer', r311('食道がん|食道癌|食道切除'), '食道がん（術後の呼吸・嚥下・栄養）', ['日本食道学会「食道癌診療ガイドライン」（版は未確認）', SRC_MSD('食道がん')], '食道がんの診断、手術・化学放射線療法の記録があるときに使う。術後早期の一般的な合併症の観察は周術期の行も使う。',
        [['呼吸の状態・痰の量（術後は肺炎を起こしやすい）、かすれ声やむせ（反回神経の麻痺を考える）', /呼吸|痰|肺炎|かすれ声|むせ|反回神経/], ['飲み込みにくさ・つかえ感、食事量と体重、首や胸の傷・ドレーンの排液の性状（縫合不全を考える）', /飲み込み|つかえ|食事量|体重|傷|ドレーン|排液/]],
        [['深呼吸と痰を出す援助を行い、経口摂取は指示の段階に沿って、姿勢と一口量に気をつけて進める', /深呼吸|痰|経口|段階|姿勢|一口量/], ['食後すぐに横にならないように援助する（逆流・誤嚥を防ぐ）', /食後|横にならない|逆流|誤嚥/]],
        [['少しずつ回数を分けてよく噛んで食べること、食後しばらくは上体を起こしておくこと、むせ・つかえ・体重減少を知らせること', /少しずつ|回数|噛ん|上体|むせ|つかえ|体重/]]),
      cpk311('rectal-cancer', r311('直腸がん|直腸癌|低位前方切除|括約筋間直腸切除|ISR'), '直腸がん（術後の排便・排尿・性機能の変化）', ['大腸癌研究会「大腸癌治療ガイドライン」（版は未確認）', SRC_MSD('大腸がん')], '直腸がんの手術（肛門を残す手術・人工肛門を含む）の記録があるときに使う。人工肛門の管理はストーマの行を使う。',
        [['排便の回数・便意の切迫・便失禁・残便感（低位前方切除後症候群を考える）と肛門周囲の皮膚', /排便|回数|切迫|便失禁|残便|皮膚/], ['排尿の出にくさ・残尿（骨盤の神経への影響）', /排尿|残尿|神経/]],
        [['排便の記録をとり、食事の内容と排便の関係を本人と一緒に確かめる', /排便|記録|食事/], ['肛門周囲の皮膚を保護し、排尿の状態を確認して医師へ報告する', /肛門|皮膚|保護|排尿|報告/]],
        [['排便の変化は時間とともに落ち着くことが多いこと、骨盤底筋の運動、困りごと（排便・排尿・性機能）を相談してよいこと', /排便|骨盤底筋|相談|排尿|性機能/]]),
      cpk311('preterm-infant', r311('早産児|低出生体重児|在胎\\s*(?:2\\d|3[0-6])\\s*週'), '早産児（体温・呼吸・血糖・哺乳）', [SRC_MSD('早産児'), '日本新生児成育医学会の資料（版は未確認）'], '在胎37週未満の出生、低出生体重児の記録があるときに使う。新生児の早期経過の行と重なる観察はそちらも使う。',
        [['体温（低体温になりやすい）、呼吸数・無呼吸・陥没呼吸・SpO2・皮膚の色', /体温|低体温|呼吸|無呼吸|陥没|SpO2|色/], ['血糖・哺乳量と吸う力・体重の推移、黄疸、腹部の張りと便', /血糖|哺乳|吸う|体重|黄疸|腹部|便/]],
        [['保温（保育器・着衣・環境温度）を保ち、処置は手早くまとめて行い刺激を減らす', /保温|保育器|環境温度|刺激/], ['無呼吸や徐脈・SpO2の低下はすぐ刺激して報告する', /無呼吸|徐脈|SpO2|報告/]],
        [['家族が抱っこ・授乳・おむつ交換に参加できるよう説明し、退院後の受診先と知らせる症状（哺乳不良・呼吸・体温）を伝える', /抱っこ|授乳|おむつ|受診|哺乳|呼吸|体温/]]),
      cpk311('diverticulitis', r311('憩室炎|憩室出血'), '大腸憩室炎・憩室出血', [SRC_MSD('憩室炎'), '日本消化管学会「大腸憩室症（憩室出血・憩室炎）ガイドライン」（版は未確認）'], '憩室炎・憩室出血の診断があるときに使う。',
        [['腹痛の部位と強さ・発熱・腹部の硬さ（穿孔や膿瘍を考える）', /腹痛|部位|発熱|硬さ|穿孔|膿瘍/], ['血便の量と色、血圧と脈拍、ふらつき（憩室出血）', /血便|色|血圧|脈拍|ふらつき/]],
        [['絶食・輸液などの指示を守り、腹痛の増強や血便の増加はすぐ報告する', /絶食|輸液|腹痛|血便|報告/], ['食事の再開は指示の段階に沿って進め、腹部症状の変化を確かめる', /食事|再開|段階|腹部/]],
        [['便秘を避ける生活（水分・食物繊維・運動）、腹痛・発熱・血便が出たら受診すること', /便秘|水分|食物繊維|運動|腹痛|発熱|血便/]]),
      cpk311('inguinal-hernia', r311('鼠径ヘルニア|そけいヘルニア|ヘルニア根治術|嵌頓'), '鼠径ヘルニア（嵌頓と術後）', [SRC_MSD('鼠径ヘルニア')], '鼠径ヘルニアの診断や手術の記録があるときに使う。',
        [['ふくらみが戻らない・強い痛み・嘔吐・腹部の張り（嵌頓を考える）', /戻らない|痛み|嘔吐|張り|嵌頓/], ['術後は傷の痛み・腫れ・内出血、排尿の状態', /傷|痛み|腫れ|内出血|排尿/]],
        [['嵌頓が疑われるときはすぐ報告する', /嵌頓|報告/], ['術後の痛みを抑え、咳やいきむときは傷を手で押さえるよう援助する', /痛み|咳|いきむ|押さえ/]],
        [['重い物を持つ・強くいきむことを指示の期間は避けること、ふくらみが戻らず痛むときはすぐ受診すること', /重い物|いきむ|期間|ふくらみ|受診/]]),
      cpk311('ards', r311('ARDS|急性呼吸窮迫症候群'), '急性呼吸窮迫症候群（酸素化と人工呼吸）', [SRC_MSD('急性低酸素性呼吸不全（ARDS）'), '日本集中治療医学会ほか「ARDS診療ガイドライン」（版は未確認）'], 'ARDSの診断があるときに使う。人工呼吸器・酸素療法の行と組み合わせる。',
        [['SpO2・呼吸数・呼吸の努力・意識、血液ガスの結果（酸素化の悪化）', /SpO2|呼吸数|努力|意識|血液ガス/], ['原因となる病気（敗血症・肺炎など）の経過と、体液の出入り・むくみ', /原因|敗血症|肺炎|体液|むくみ/]],
        [['指示の体位（腹臥位など）・酸素・人工呼吸の設定を確実に保ち、体位変換のときはチューブ類の抜去を防ぐ', /体位|腹臥位|酸素|人工呼吸|チューブ|抜去/], ['酸素化の急な悪化はすぐ報告する', /酸素化|悪化|報告/]],
        [['家族に、状態と治療の見通し、面会でできることを医師と一緒に説明する', /家族|状態|見通し|面会/]]),
      cpk311('dizziness', r311('めまい|ふらつき|回転性|浮動性'), 'めまい（原因の見分けと転倒の予防）', [SRC_MSD('めまい'), '日本めまい平衡医学会の資料（版は未確認）'], 'めまい・ふらつきの訴えがあるときに使う。原因の診断は医師が行い、看護では危険な徴候と転倒を見る。',
        [['回転するか・ふわふわするか・目の前が暗くなるか、起こる場面（立ち上がり・頭の向き）と続く時間', /回転|ふわふわ|暗く|場面|立ち上がり|時間/], ['しびれ・ろれつが回らない・物が二重に見える・頭痛（脳の病気を考えすぐ報告）、血圧と脈（起立時を含む）', /しびれ|ろれつ|二重|頭痛|血圧|脈|起立/]],
        [['めまいがあるときは無理に動かさず、移動に付き添い、ゆっくり起き上がるよう援助する', /動かさず|付き添|ゆっくり|起き上が/], ['神経の症状を伴うめまいはすぐ報告する', /神経|報告/]],
        [['立ち上がるときは一度座ってから、めまいがしたらその場で座ること、ナースコールを使うこと', /立ち上が|座|ナースコール/]]),
      cpk311('chest-pain', r311('胸痛|胸の痛み|胸部(?:の)?(?:痛み|圧迫感|絞扼感)|胸が(?:痛|苦し|締め付け)'), '胸痛（緊急性の見分け）', [SRC_MSD('胸痛'), '日本循環器学会「急性冠症候群ガイドライン」（2018年改訂版）'], '胸の痛みや圧迫感の訴えがあるときに使う。診断のついた病気がある場合はその行も使う。',
        [['痛みの始まり方・部位・性質（締め付け・刺す）・広がり（肩・顎・背中）・続く時間・呼吸や体位との関係', /始まり|部位|性質|広がり|時間|呼吸|体位/], ['血圧（左右差を含む）・脈拍・SpO2・冷汗・顔色・息苦しさ', /血圧|左右差|脈拍|SpO2|冷汗|顔色|息苦し/]],
        [['胸痛が出たら安静にしてすぐ報告し、指示があれば心電図・酸素・薬の準備をする', /安静|報告|心電図|酸素|薬/], ['痛みの経過と行った処置の時刻を記録する', /経過|処置|時刻|記録/]],
        [['胸の痛みや圧迫感は我慢せずすぐ知らせること', /胸|痛み|我慢|知らせ/]]),
      cpk311('abdominal-pain', r311('腹痛|お腹が痛|腹部(?:の)?(?:痛み|圧痛)|心窩部痛|下腹部痛'), '腹痛（緊急性の見分けと観察）', [SRC_MSD('腹痛')], '腹痛の訴えがあるときに使う。原因がわかっている場合はその病気・術後の行も使う。',
        [['痛みの部位・始まり方・性質（差し込む・続く）・強さ（NRS）・移り変わり', /部位|始まり|性質|強さ|NRS|移り変わり/], ['発熱・嘔吐・下痢・血便・排ガスの有無・腹部の張りや硬さ、血圧と脈拍', /発熱|嘔吐|下痢|血便|排ガス|張り|硬さ|血圧|脈拍/]],
        [['急な強い痛み・お腹の板のような硬さ・血圧低下はすぐ報告する', /痛み|硬さ|血圧|報告/], ['原因がわかるまで、医師の指示なく鎮痛薬や飲食を進めない', /原因|指示|鎮痛薬|飲食/]],
        [['痛みの場所や強さの変化を伝えること', /場所|強さ|変化|伝え/]]),
      cpk311('jaundice', r311('黄疸|眼球結膜(?:の)?黄染|皮膚(?:の)?黄染|ビリルビン(?:の)?上昇'), '黄疸（原因の経過とかゆみ・出血）', [SRC_MSD('黄疸')], '黄疸・黄染・ビリルビン上昇の記録があるときに使う。新生児の黄疸は新生児の行を使う。',
        [['皮膚・白目の黄色み、尿の色（濃い）・便の色（白っぽい）、かゆみ', /皮膚|白目|尿|便|かゆみ/], ['発熱・腹痛（胆管炎を考える）、意識の変化、出血しやすさ、ビリルビン・肝機能の推移', /発熱|腹痛|胆管炎|意識|出血|ビリルビン|肝機能/]],
        [['かゆみには皮膚の保湿・爪を短く・冷やすなどの援助を行う', /かゆみ|保湿|爪|冷や/], ['発熱・腹痛・意識の変化はすぐ報告する（ドレナージ中はチューブと排液も見る）', /発熱|腹痛|意識|報告|ドレナージ|排液/]],
        [['皮膚をかきむしらないこと、尿や便の色の変化・発熱を知らせること', /かきむしら|尿|便|発熱|知らせ/]]),
      cpk311('ascites', r311('腹水'), '腹水（呼吸・食事・体液のバランス）', [SRC_MSD('腹水')], '腹水の記録があるときに使う。肝硬変・がんなど原因の病気の行も使う。',
        [['腹囲・体重の推移、腹部の張り、息苦しさ、食事量（お腹が張って食べられない）', /腹囲|体重|張り|息苦し|食事量/], ['尿量・むくみ・血圧、穿刺後は血圧低下と穿刺部の漏れ、発熱と腹痛（腹膜炎を考える）', /尿量|むくみ|血圧|穿刺|漏れ|発熱|腹痛|腹膜炎/]],
        [['上体を起こすなど呼吸の楽な姿勢を整え、塩分・水分の指示を守れるよう援助する', /上体|呼吸|姿勢|塩分|水分/], ['腹囲と体重は同じ条件（時刻・姿勢）で測る', /腹囲|体重|同じ条件/]],
        [['毎日の体重の測り方、塩分の控え方、急なお腹の痛み・発熱を知らせること', /体重|塩分|痛み|発熱|知らせ/]]),
      cpk311('hemoptysis', r311('喀血|血痰'), '喀血・血痰（窒息の予防）', [SRC_MSD('喀血')], '喀血・血痰の記録があるときに使う。',
        [['出た血の量・色（鮮紅色・泡まじり）・回数、呼吸の苦しさ・SpO2・呼吸音', /量|色|泡|回数|呼吸|SpO2/], ['血圧と脈拍、顔色・冷汗、抗凝固薬などの出血しやすくなる薬', /血圧|脈拍|顔色|冷汗|抗凝固/]],
        [['大量の喀血では出血している側を下にした横向き（わかっている場合）で、吸引の準備をして窒息を防ぎ、すぐ報告する', /出血|横向き|吸引|窒息|報告/], ['血液を飲み込まずに出せるよう容器を用意し、不安を和らげる声かけをする', /飲み込まず|容器|不安|声かけ/]],
        [['血を吐いたら飲み込まずに出してすぐ知らせること', /血|飲み込まず|知らせ/]]),
      cpk311('hematuria', r311('血尿|尿(?:の)?(?:色|性状).{0,4}(?:赤|ピンク|血性)|肉眼的血尿'), '血尿（尿の通りと貧血）', [SRC_MSD('血尿')], '血尿の記録があるときに使う。尿道カテーテルがある場合はその行も使う。',
        [['尿の色の濃さ・血のかたまりの有無・尿量・排尿のしにくさや痛み', /色|かたまり|尿量|排尿|痛み/], ['下腹部の張り（かたまりで尿が出ない）、発熱、貧血の値と抗凝固薬の使用', /下腹部|張り|発熱|貧血|抗凝固/]],
        [['指示の範囲で水分をとれるよう援助し、尿の色を同じ方法で記録する', /水分|尿の色|記録/], ['尿が出ない・下腹部が張るときはすぐ報告する（カテーテルの閉塞を確かめる）', /尿|下腹部|報告|カテーテル|閉塞/]],
        [['尿の色が濃くなる・かたまりが出る・尿が出にくいときは知らせること', /尿|色|かたまり|知らせ/]]),
      cpk311('hypocalcemia', r311('低カルシウム血症|低Ca血症|Ca\\s*[:：]?\\s*[0-7](?:\\.\\d)?\\s*mg'), '低カルシウム血症（しびれ・けいれん）', [SRC_MSD('低カルシウム血症')], '低カルシウム血症や、カルシウムの低値の記録があるときに使う。アルブミンが低いときは補正値で見る（判断は医師）。',
        [['口のまわりや手足のしびれ、筋肉のつっぱり・けいれん（テタニー）', /しびれ|つっぱり|けいれん|テタニー/], ['脈の乱れ（心電図の指示があればその結果）、カルシウム・アルブミン・マグネシウムの値の推移', /脈|心電図|カルシウム|アルブミン|マグネシウム/]],
        [['しびれやけいれんはすぐ報告し、静脈内の補充は指示の速度と点滴の漏れに気をつける', /しびれ|けいれん|報告|補充|速度|漏れ/]],
        [['口のまわりや手足のしびれに気づいたら知らせること', /しびれ|知らせ/]]),
      cpk311('hypomagnesemia', r311('低マグネシウム血症|低Mg血症'), '低マグネシウム血症（不整脈・低カリウムとの関係）', [SRC_MSD('低マグネシウム血症')], '低マグネシウム血症の記録があるときに使う。',
        [['筋力の低下・ふるえ・けいれん、脈の乱れ', /筋力|ふるえ|けいれん|脈/], ['カリウム・カルシウムの値（マグネシウムが低いと補正しにくい）、下痢・利尿薬・プロトンポンプ阻害薬などの原因', /カリウム|カルシウム|下痢|利尿薬|プロトンポンプ/]],
        [['補充は指示の速度を守り、脈の乱れや意識の変化はすぐ報告する', /補充|速度|脈|意識|報告/]],
        [['ふるえ・けいれん・動悸に気づいたら知らせること', /ふるえ|けいれん|動悸|知らせ/]]),
      cpk311('thrombocytopenia', r311('血小板(?:数)?(?:の)?(?:減少|低下|低値)|PLT\\s*[:：]?\\s*\\d(?:\\.\\d)?\\s*万'), '血小板減少（出血の予防）', [SRC_MSD('血小板減少症の概要')], '血小板の減少の記録があるときに使う。DIC・化学療法・ヘパリンなど原因の行も使う。',
        [['皮下出血・点状出血・鼻や歯ぐきの出血・血尿・黒い便、頭痛や意識の変化（頭の中の出血を考える）', /皮下出血|点状出血|鼻|歯ぐき|血尿|黒い便|頭痛|意識/], ['血小板数の推移と、転倒やぶつける危険', /血小板|転倒|ぶつけ/]],
        [['穿刺・筋肉注射を避け（指示による）、穿刺後は長めに圧迫止血する。やわらかい歯ブラシ、電気かみそりを使えるようにする', /穿刺|筋肉注射|圧迫|止血|歯ブラシ|かみそり/], ['転倒を防ぎ、頭痛や意識の変化はすぐ報告する', /転倒|頭痛|意識|報告/]],
        [['強く鼻をかむ・いきむことを避けること、出血やあざ・頭痛に気づいたら知らせること', /鼻|いきむ|出血|あざ|頭痛|知らせ/]]),
      cpk311('food-allergy', r311('食物アレルギー|食品アレルギー|(?:卵|牛乳|小麦|そば|落花生|ピーナッツ|えび|かに|くるみ)(?:の)?アレルギー|エピペン'), '食物アレルギー（誤食の防止とアナフィラキシー）', ['日本小児アレルギー学会「食物アレルギー診療ガイドライン」（版は未確認）', SRC_MSD('食物アレルギー')], '食物アレルギーの記録があるときに使う。アナフィラキシーの行と組み合わせる。',
        [['原因の食品・これまでの症状の強さ（皮膚・呼吸・意識）、自己注射薬（エピペン）の有無', /原因|食品|症状|皮膚|呼吸|意識|エピペン/], ['食後の発疹・咳・息苦しさ・腹痛・嘔吐・ぐったりした様子', /発疹|咳|息苦し|腹痛|嘔吐|ぐったり/]],
        [['食事は原因の食品を除いた指示の食事であることを配膳のたびに確かめる', /原因|食品|除|配膳/], ['症状が出たら食事を止めてすぐ報告し、指示に沿ってアドレナリンなどの準備をする', /食事|止め|報告|アドレナリン/]],
        [['本人・家族に、原因の食品の避け方（表示の見方）、症状が出たときの対応とエピペンの使い方を確かめる', /原因|食品|表示|症状|エピペン/]]),
      cpk311('atopic-dermatitis', r311('アトピー性皮膚炎|アトピー(?!.{0,2}素因)'), 'アトピー性皮膚炎（かゆみ・睡眠・スキンケア）', ['日本皮膚科学会・日本アレルギー学会「アトピー性皮膚炎診療ガイドライン」（版は未確認）'], 'アトピー性皮膚炎の診断や治療の記録があるときに使う。',
        [['皮疹の部位と程度、かき傷・じくじく・感染の徴候', /皮疹|部位|程度|かき傷|じくじく|感染/], ['かゆみの強さと睡眠への影響、塗り薬の使い方と量', /かゆみ|睡眠|塗り薬|量/]],
        [['入浴・シャワーで汚れを落とし、入浴後すぐに保湿剤と指示の塗り薬を塗る援助をする', /入浴|シャワー|保湿|塗り薬/], ['爪を短くし、かゆみで眠れないときは冷やすなどの工夫と医師への相談をする', /爪|かゆみ|眠れない|冷や|相談/]],
        [['塗り薬の量（大人の人差し指の先から第一関節までの量で手のひら2枚分）と、良くなっても自己判断でやめないこと', /塗り薬|量|手のひら|自己判断|やめない/]]),
      cpk311('developmental-disorder', r311('発達障害|自閉スペクトラム症|自閉症|ADHD|注意欠如|学習障害|知的障害'), '発達障害・知的障害のある人の入院（伝え方と安心）', ['厚生労働省「発達障害」に関する資料（版は未確認）', '国立障害者リハビリテーションセンター 発達障害情報・支援センターの資料（版は未確認）'], '発達障害・知的障害の記録があるときに使う。障害の有無を記録以外から推し量らない。',
        [['ふだんの伝わりやすい方法（絵・文字・短い言葉）、苦手な刺激（音・光・接触）、こだわりや予定の変化への反応', /伝わり|絵|文字|短い言葉|刺激|音|光|接触|予定/], ['痛みや不調の表し方（言葉以外のサインを含む）を家族から聞く', /痛み|不調|サイン|家族/]],
        [['処置の前に、何をするか・どれくらいかかるかを本人に合った方法で予告する', /処置|予告|方法/], ['刺激の少ない環境と、できるだけ同じ担当・同じ手順にする', /刺激|環境|担当|手順/]],
        [['家族と一緒に、本人に合った説明の仕方と退院後の支援先を確かめる', /家族|説明|支援先/]]),
      cpk311('menopause', r311('更年期(?:障害|症状)?|閉経後|ホットフラッシュ'), '更年期の症状（生活と心身の変化）', ['日本産科婦人科学会・日本女性医学学会「ホルモン補充療法ガイドライン」（版は未確認）', SRC_MSD('閉経')], '更年期症状や閉経に関する記録があるときに使う。症状の原因を更年期と決めつけず、他の病気の検査の有無を確かめる。',
        [['ほてり・発汗・動悸・不眠・気分の落ち込み・いらいらと、生活への影響', /ほてり|発汗|動悸|不眠|気分|いらいら|生活/], ['骨粗鬆症・脂質異常の危険と、ホルモン補充療法を使っていれば不正出血・乳房の変化・足の腫れ', /骨粗鬆症|脂質|ホルモン|不正出血|乳房|腫れ/]],
        [['症状を話せる時間をとり、睡眠や体温調節の工夫（重ね着・室温）を一緒に考える', /話せる|睡眠|体温|重ね着|室温/]],
        [['症状がつらいときは婦人科で相談できること、運動・食事（カルシウム）など骨を守る生活', /婦人科|相談|運動|食事|カルシウム|骨/]]),
      cpk311('macular-degeneration', r311('加齢黄斑変性'), '加齢黄斑変性（見え方の変化と注射の治療）', ['日本眼科学会「加齢黄斑変性の治療指針」（版は未確認）', SRC_MSD('加齢黄斑変性')], '加齢黄斑変性の診断や治療（硝子体内注射など）の記録があるときに使う。',
        [['中心が見えにくい・ゆがんで見える範囲の変化（片目ずつ）', /中心|ゆがん|範囲|片目/], ['注射の治療後の目の痛み・充血・見え方の悪化（眼内炎を考える）', /注射|痛み|充血|悪化|眼内炎/]],
        [['見えにくさに合わせて物の配置や照明を整え、注射後の痛み・充血はすぐ報告する', /配置|照明|注射|痛み|充血|報告/]],
        [['見え方を片目ずつ確かめる方法（格子の表など）、注射後に痛みや見え方の悪化があればすぐ受診すること、禁煙', /片目|格子|注射|痛み|受診|禁煙/]]),
      cpk311('retinal-detachment', r311('網膜剥離'), '網膜剥離（術後の体位と見え方）', [SRC_MSD('網膜剥離')], '網膜剥離の診断や手術の記録があるときに使う。',
        [['視野の欠け・飛蚊症の増加・光が走る感じの変化、術後は目の痛み・吐き気（眼圧の上昇を考える）', /視野|飛蚊|光|痛み|吐き気|眼圧/], ['指示の体位（うつ伏せなど）を保てているか、首や腰の痛み・皮膚の圧迫', /体位|うつ伏せ|首|腰|圧迫/]],
        [['指示の体位を保てるよう枕などで支え、つらさを和らげる工夫と、圧迫される皮膚の観察をする', /体位|枕|つらさ|皮膚/], ['目の痛み・吐き気・見え方の悪化はすぐ報告する', /痛み|吐き気|見え方|報告/]],
        [['体位の指示を守る期間、ガスが入っている間は飛行機や高い所への移動を医師に確認すること、目をこすらないこと', /体位|期間|ガス|飛行機|こすらない/]]),
      cpk311('sudden-hearing-loss', r311('突発性難聴'), '突発性難聴（早い治療と生活）', ['日本聴覚医学会「急性感音難聴診療の手引き」（版は未確認）', SRC_MSD('突発性難聴')], '突発性難聴の診断や治療の記録があるときに使う。',
        [['聞こえの変化・耳鳴り・耳の詰まった感じ・めまい', /聞こえ|耳鳴り|詰まった|めまい/], ['副腎皮質ステロイドを使っていれば血糖・不眠・胃の症状', /ステロイド|血糖|不眠|胃/]],
        [['悪い方の耳の反対側から話しかけ、めまいがあれば転倒を防ぐ', /反対側|話しかけ|めまい|転倒/], ['治療の時刻を守り、安静と睡眠をとれるよう環境を整える', /時刻|安静|睡眠|環境/]],
        [['聞こえが悪くなったり、めまいが強くなったらすぐ知らせること、指示の期間の通院', /聞こえ|めまい|知らせ|通院/]]),
      cpk311('meniere', r311('メニエール'), 'メニエール病（めまい発作と生活）', [SRC_MSD('メニエール病'), '日本めまい平衡医学会「メニエール病・遅発性内リンパ水腫診療ガイドライン」（版は未確認）'], 'メニエール病の診断があるときに使う。',
        [['めまい発作の時間・吐き気・嘔吐・耳鳴り・聞こえの変化', /めまい|時間|吐き気|嘔吐|耳鳴り|聞こえ/], ['発作のきっかけ（睡眠不足・ストレス・疲れ）と、発作中の転倒の危険', /きっかけ|睡眠|ストレス|疲れ|転倒/]],
        [['発作のときは楽な姿勢で安静にし、嘔吐に備えて容器を用意し、移動は付き添う', /発作|安静|嘔吐|容器|付き添/]],
        [['睡眠・休養をとりストレスをためない生活、発作の記録、発作の前ぶれがあれば安全な場所で座ること', /睡眠|休養|ストレス|記録|前ぶれ|座/]]),
      cpk311('dv-suspected', r311('DV|ドメスティック|配偶者(?:から|による)(?:の)?暴力|パートナーからの暴力|夫(?:から|に)(?:殴|暴力)'), '配偶者などからの暴力（DV）の疑い', ['内閣府 男女共同参画局「配偶者からの暴力被害者支援情報」（版は未確認）', '配偶者からの暴力の防止及び被害者の保護等に関する法律'], '暴力を受けているという本人の言葉や、説明と合わないけがの記録があるときに使う。一つの事実だけで決めつけない。',
        [['けがの部位・新旧の混在と説明の食い違い、本人の不安やおびえ、同伴者の様子', /けが|部位|新旧|説明|不安|おびえ|同伴者/], ['本人が安全に話せる場面か（同伴者がいない場で確かめる）', /安全|話せる|同伴者/]],
        [['本人と二人で話せる時間をつくり、責めずに話を聴き、記録は本人の言葉のまま残す', /二人|話を聴|責めず|記録|言葉/], ['すぐの危険があるときは上司・医師と相談し、相談窓口（配偶者暴力相談支援センターなど）につなぐ', /危険|上司|医師|相談|配偶者暴力相談支援センター/]],
        [['本人が選べる相談先と、緊急時の連絡先を、本人が安全に持ち帰れる形で伝える', /相談先|緊急|連絡先|安全/]]),
      cpk311('advance-care-planning', r311('ACP|アドバンス・?ケア・?プランニング|人生会議|延命(?:治療)?(?:の)?(?:希望|意思)|DNAR|最期(?:の)?(?:過ごし方|場所)'), '人生会議（ACP）と意思決定の支援', ['厚生労働省「人生の最終段階における医療・ケアの決定プロセスに関するガイドライン」（2018年改訂）'], '今後の治療や最期の過ごし方についての希望・話し合いの記録があるときに使う。',
        [['本人が大切にしていること・望む過ごし方・治療についての希望と、その変化', /大切|過ごし方|希望|変化/], ['本人の意思を代わりに伝えられる人と、家族の考え・気持ち', /代わり|家族|考え|気持ち/]],
        [['本人・家族・医療者が話し合える場を医師と調整し、話し合った内容を記録して共有する', /話し合|医師|記録|共有/], ['気持ちが変わってもよいことを伝え、繰り返し確かめる', /気持ち|変わ|繰り返し/]],
        [['希望は何度でも変えられること、話し合った内容を家族と共有しておくこと', /希望|変え|家族|共有/]]),
      cpk311('family-grief', r311('悲嘆|グリーフ|死別|看取り|亡くなった(?:後|あと)'), '家族の悲嘆と看取りの支援', ['日本緩和医療学会の遺族ケアに関する資料（版は未確認）'], '看取りの時期や、死別・悲嘆に関する家族の記録があるときに使う。',
        [['家族の疲れ・睡眠・食事、悲しみや後悔の言葉、本人と過ごしたい時間の希望', /疲れ|睡眠|食事|悲しみ|後悔|時間/], ['家族の中で支え合えているか、ほかに支えになる人', /支え合|支え/]],
        [['家族が本人のそばで過ごせる時間と場所を整え、できるケア（手を握る・口を湿らせる）に誘う', /時間|場所|手を握|口を湿らせ/], ['家族の気持ちを否定せずに聴き、休息をとれるよう声をかける', /気持ち|否定|聴|休息/]],
        [['これから起こる体の変化（呼吸の変化など）を前もって説明し、遺族の相談先があることを伝える', /体の変化|呼吸|説明|相談先/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_311);
    // v.327: general conditions are a drug class (renin-angiotensin inhibitors, statins, nitrates), a pregnancy loss, and public medical-expense support for designated diseases. Sources checked on 2026-12-10; general nursing adaptation, not clinically reviewed.
    const cp327 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source, scope, edition: 'v.327', checked: '2026-12-10', next: '2027-10', op, tp, ep });
    // Negation must sit right after the word: "死産後は眠れない" is not a negated record.
    const r327drug = s => new RegExp(`(?:${s})(?!(?:系)?(?:薬|剤|錠)?(?:の)?(?:内服|服用|使用|投与)?(?:歴)?(?:は)?(?:なし|無し|していない|\\(-\\)|（-）|（－）))`);
    const CPK_ROWS_327 = [
      cp327('ras-inhibitor', r327drug('ACE阻害|(?<![A-Za-z])(?:ARB|ARNI)(?![A-Za-z])|アンジオテンシン(?:II|Ⅱ|2)受容体|(?:エナラ|イミダ|ペリンド|カプト|テモカ|リシノ)プリル|(?:ロ|カンデ|バル|テルミ|オルメ|イルベ|アジル)サルタン|エンレスト'),
        'ACE阻害薬・ARBなど服用中の観察（血圧・腎機能・K・血管性浮腫）', ['PMDA エナラプリルマレイン酸塩錠 電子添文（2026年11月改訂 第4版）', 'PMDA アジルサルタン錠 電子添文（2026年3月改訂 第5版）'],
        'ACE阻害薬・ARB・ARNIを使っているときに使う。禁忌と注意は薬ごとに異なるため電子添文で確認し、中止や再開は医師が判断する',
        [['血圧の下がりすぎ、めまい・ふらつき（開始直後・増量時、利尿薬の併用、厳しい減塩中は下がりやすい）', /血圧|めまい|ふらつき/],
         ['血清カリウム・クレアチニンの推移と尿量、併用薬（カリウム保持性利尿薬・カリウム製剤・NSAIDs・リチウム）', /カリウム|クレアチニン|尿量|併用/],
         ['顔・唇・舌・喉の腫れ、声のかすれ、息苦しさ、腹痛や嘔吐（血管性浮腫）。ACE阻害薬では空咳', /腫れ|かすれ|息苦し|血管性浮腫|咳/]],
        [['顔や喉の腫れ・息苦しさがあれば、次の投与の前に直ちに応援を呼び医師へ報告する', /腫れ|息苦し|応援|報告/],
         ['手術や絶食の予定があるときは、服用を続けるかの指示を確認する（手術前24時間は投与しないことが望ましいとされる）', /手術|絶食|指示/]],
        [['急に立ち上がらないこと、めまいがあるときは運転や高い所の作業を避けること', /立ち上が|めまい|運転/],
         ['顔や舌の腫れはすぐ知らせること、妊娠の可能性があるときは服用を続ける前に必ず相談すること（妊婦には使わない）', /腫れ|妊娠|相談/]]),
      cp327('statin', r327drug('(?<![ニイシト])スタチン'), 'スタチン系薬服用中の観察（筋肉の障害の早期発見）', ['厚生労働省 重篤副作用疾患別対応マニュアル「横紋筋融解症」（2006年11月、2008年4月修正）'],
        'スタチン系薬を使っているときに使う。筋肉の痛みは運動などでも起こるため、症状だけで薬が原因と決めない',
        [['手足・肩・腰の筋肉痛、しびれ、脱力、こわばり、全身のだるさ、赤褐色の尿', /筋肉痛|脱力|こわばり|だるさ|赤褐色/],
         ['CK・クレアチニン・カリウムなどの値の推移', /CK|クレアチニン|カリウム/],
         ['危険を高める要因（腎機能の低下・脱水・甲状腺機能低下症・感染・長く寝ていること）と併用薬（フィブラート系・シクロスポリン・マクロライド系抗菌薬など）', /腎機能|脱水|甲状腺|併用/]],
        [['筋肉痛や脱力に赤褐色の尿やCKの上昇を伴うときは、次の服用の前に医師へ報告する', /筋肉痛|脱力|CK|報告/]],
        [['原因のはっきりしない筋肉痛・脱力・尿の色の変化があれば知らせること、他の医療機関の薬も伝えること', /筋肉痛|脱力|尿の色|知らせ|伝え/]]),
      cp327('nitrate', r327drug('ニトログリセリン|ニトロペン|ニトロール|ニトロダーム|ミオコール|硝酸(?:イソソルビド|薬|剤)|ニトロ(?:舌下|テープ)'), '硝酸薬使用中の観察（血圧低下・併用禁忌・発作時の使い方）',
        ['PMDA ニトロペン舌下錠0.3mg 電子添文（2023年8月改訂 第1版）', 'PMDA ニトロール錠5mg 電子添文（2022年9月改訂 第1版）'],
        '狭心症などで硝酸薬を使うときに使う。剤形（舌下・内服・貼付・注射）で使い方が異なるため、指示と薬ごとの添付文書を確認する',
        [['血圧・脈拍、めまい・失神、頭痛・顔のほてり・動悸', /血圧|めまい|失神|頭痛/],
         ['胸の痛みの変化（いつ使い、何分で治まったか）', /胸の痛み|何分/],
         ['勃起不全や肺高血圧の治療薬（シルデナフィル・バルデナフィル・タダラフィル）やリオシグアトの使用がないか（併用すると血圧が大きく下がるため禁忌）', /シルデナフィル|タダラフィル|リオシグアト|禁忌/]],
        [['舌下錠は座った姿勢で舌の下で溶かし、使った後は血圧と症状を確認する', /舌の下|座った|血圧/],
         ['追加の使用は指示に従い、痛みが治まらない、または15〜20分以上続くときは直ちに医師へ報告する', /追加|15|報告/]],
        [['舌下錠は飲み込むと効かないこと、立ったまま使わず座って使うこと、携帯して残りと期限を確かめること', /飲み込|座って|携帯/],
         ['治療薬の名前を伏せずに伝えること（併用できない薬がある）、痛みが続くときは救急の連絡をすること', /併用|救急/]]),
      cp327('pregnancy-loss', /(?<!切迫)(?:流産|死産)(?!(?:[・、](?:早産|死産|流産))*(?:歴|の既往)?[はも:：\s]*(?:なし|無し|否定|0回|０回|\(-\)|（-）|（－）|の?(?:予防|リスク|可能性|おそれ|兆候|徴候)))|子宮内胎児死亡/, '流産・死産を経験した人と家族への支援',
        ['こども家庭庁「流産・死産等を経験された方へ」', '厚生労働省 子ども・子育て支援推進調査研究事業「流産や死産等を経験した女性に対する心理社会的支援に関する調査研究」報告書（2021年3月）'],
        '流産・死産の経験が記録にある場合に使う（過去の経験を含む）。受け止め方は人により異なるため、悲しみの程度を決めつけず、話すかどうかは本人の意向に合わせる。切迫流産は別に扱う',
        [['出血・下腹部痛・発熱などの身体の回復', /出血|下腹部痛|発熱/],
         ['気分の落ち込み・不安・自分を責める言葉・睡眠・食事と日常生活への影響（時間がたっても続くことがある）', /落ち込み|不安|責め|睡眠|食事/],
         ['パートナーや家族の受け止めと支え、上の子どもへの対応の困りごと', /パートナー|家族|子ども/]],
        [['悲しみを軽く扱わず、本人が話したいときに静かな場で聴き、赤ちゃんとの過ごし方などは本人の希望を確かめる', /悲しみ|聴き|希望/],
         ['本人の意向を確かめて、助産師・心理職・自治体の相談窓口につなぐ', /意向|相談窓口|助産師/]],
        [['妊娠4か月以降の流産・死産は産後休業の対象になること、週数を問わず母性健康管理の措置があること', /産後休業|母性健康管理/],
         ['都道府県などの相談窓口やピアサポートがあり、パートナーや家族も相談できること', /相談窓口|ピアサポート|家族/]]),
      cp327('designated-disease-subsidy', /指定難病|難病医療|特定医療費|小児慢性特定疾病|難病相談/, '指定難病・小児慢性特定疾病の医療費助成と相談', ['政府広報オンライン「難病や小児慢性特定疾病に対する医療費助成のご案内」'],
        '指定難病や小児慢性特定疾病の記録がある場合に使う。対象になるかは病名と重症度などの審査で決まるため、受けられると言い切らない。手続きは自治体で異なる',
        [['受給者証の有無と有効期限、指定医療機関で受診しているか', /受給者証|指定医療機関/],
         ['医療費・通院・仕事や就学の困りごと、利用中の制度', /医療費|通院|就学|制度/]],
        [['本人（小児は保護者）の意向を確かめ、医療ソーシャルワーカーや自治体の窓口につなぐ', /意向|ソーシャルワーカー|窓口/]],
        [['申請は住んでいる自治体の窓口で行い、指定医の診断書が必要なこと', /申請|窓口|診断書/],
         ['受給者証には有効期限があり、更新の手続きが必要なこと', /有効期限|更新/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_327);
    // v.332: general condition is use of a common drug class (dihydropyridine calcium channel blockers, acetaminophen, gabapentinoids, fluoroquinolones, SSRIs, valproate), any disease. Sources checked on 2026-12-10; general nursing adaptation, not clinically reviewed.
    const cp332 = (key, re, label, source, scope, op, tp, ep) => ({ key, re, label, source, scope, edition: 'v.332', checked: '2026-12-10', next: '2027-10', op, tp, ep });
    // Skips negated, stopped, allergy-only and topical (eye/ear drop, ointment) records.
    const r332drug = s => new RegExp(`(?:${s})(?!(?:系)?(?:抗菌)?(?:薬|剤|錠)?(?:の)?(?:内服|服用|使用|投与)?(?:歴)?(?:は|を)?(?:なし|無し|していない|中止|\\(-\\)|（-）|（－）|(?:の|で(?:の)?)?(?:アレルギー|薬疹|禁忌)|(?:の)?(?:点眼|点耳|軟膏)))`);
    const CPK_ROWS_332 = [
      cp332('calcium-channel-blocker', r332drug('(?:アムロジ|ニフェジ|ベニジ|シルニジ|アゼルニジ|ニカルジ|ニトレンジ)(?:ピン)|アムロジン|ノルバスク|アダラート|コニール|アテレック|カルブロック|(?:カルシウム|Ca)拮抗(?=薬|剤)'),
        'カルシウム拮抗薬（ジヒドロピリジン系）服用中の観察（血圧低下・むくみ・併用）', ['PMDA アムロジピン錠「TCK」電子添文（2026年6月改訂 第3版）'],
        'ジヒドロピリジン系のカルシウム拮抗薬を使うときに使う。出典はアムロジピンの添付文書で、薬ごとの禁忌・併用は個別に確認する。ジルチアゼム・ベラパミルは脈への作用が異なるため含めない',
        [['血圧・脈拍、めまい・ふらつき・ほてり・動悸', /血圧|めまい|ふらつき|動悸/],
         ['足のむくみ、歯ぐきの腫れ（長く使うと出ることがある）、便秘', /むくみ|歯ぐき|便秘/],
         ['肝機能の値や黄疸、筋肉痛・脱力などの重い副作用の手がかり', /肝機能|黄疸|筋肉痛|脱力/]],
        [['血圧が低い、めまいがあるときは、服用の前に指示を確認して報告し、立ち上がりを見守る', /血圧|めまい|報告|見守/]],
        [['めまいがあるときは運転や高い所の作業に注意すること、グレープフルーツジュースで作用が強まることがあること', /めまい|運転|グレープフルーツ/],
         ['錠剤はPTPシートから出して飲むこと、自己判断で中止せず気になる症状を伝えること', /PTP|中止|伝え/]]),
      cp332('acetaminophen', r332drug('アセトアミノフェン|カロナール|アセリオ|トラムセット'), 'アセトアミノフェン使用中の観察（肝障害・重複・体温の下がりすぎ）',
        ['PMDA アセトアミノフェン錠「TCK」電子添文（2026年8月改訂 第3版）'], 'アセトアミノフェンを含む薬を使うときに使う。量・間隔・上限は指示と薬ごとの添付文書に従う',
        [['使う前後の痛みの強さや体温、体温の下がりすぎ・手足の冷え（高齢者・小児・体力が落ちた人）', /痛み|体温|冷え/],
         ['肝機能の値（高い量を長く使うときは定期的に確認）、飲酒の習慣、だるさ・食欲低下・黄疸', /肝機能|飲酒|黄疸/],
         ['発疹・粘膜のただれ・息苦しさ・咳などの重い副作用の手がかり、ワルファリンなどの併用', /発疹|息苦し|咳|併用/]],
        [['市販のかぜ薬・痛み止めや配合剤に同じ成分がないかを確認し、重なりがあれば医師・薬剤師に報告する', /市販|同じ成分|報告/],
         ['頓用は前回使った時刻と1日の合計を確認してから渡す', /時刻|合計/]],
        [['同じ成分を含む市販薬を一緒に飲まないこと、追加するときは前回からの間隔を守ること', /市販薬|間隔/],
         ['発疹・黄疸・強いだるさがあればすぐ知らせること', /発疹|黄疸|知らせ/]]),
      cp332('gabapentinoid', r332drug('プレガバリン|リリカ(?!ル)|ミロガバリン|タリージェ'), '神経障害性疼痛治療薬（プレガバリン・ミロガバリン）使用中の観察（眠気・転倒・腎機能）',
        ['PMDA プレガバリンOD錠「VTRS」電子添文（2026年10月改訂 第4版）', '第一三共 タリージェ適正使用ガイド（PMDA掲載のRMP資材）'],
        'プレガバリンまたはミロガバリンを使うときに使う。腎機能で量を調整する薬のため、量の判断は医師が行う',
        [['眠気・めまい・意識の変化とふらつき（高齢者は転倒・骨折につながった例がある）', /眠気|めまい|ふらつき|転倒/],
         ['腎機能の値、体重の増加、足のむくみ、息切れ（心不全の悪化）', /腎機能|体重|むくみ|息切れ/],
         ['見えにくさ・かすみ、オピオイドや睡眠薬などの併用と呼吸の状態', /見えにくさ|かすみ|併用|呼吸/]],
        [['使い始めや増量の時期は、起き上がりと歩行を見守り、ベッドまわりの環境を整える', /増量|歩行|見守|環境/],
         ['強い眠気やふらつきがあれば、次の服用の前に医師へ報告する', /眠気|ふらつき|報告/]],
        [['自動車の運転や危険な作業をしないこと、飲酒で作用が強まることがあること', /運転|飲酒/],
         ['急にやめると不眠・吐き気などが出ることがあるため、自己判断で中止しないこと', /急に|不眠|中止/]]),
      cp332('fluoroquinolone', r332drug('レボフロキサシン|クラビット|シプロフロキサシン|シプロキサン|モキシフロキサシン|アベロックス|シタフロキサシン|グレースビット|ガレノキサシン|ジェニナック|トスフロキサシン|オゼックス|(?:ニュー)?キノロン'),
        'ニューキノロン系抗菌薬使用中の観察（腱・大動脈・低血糖・飲み合わせ）', ['PMDA クラビット錠・細粒 電子添文（2023年3月改訂 第2版）'],
        'ニューキノロン系抗菌薬を内服・注射で使うときに使う（点眼・点耳は除く）。出典はレボフロキサシンで、妊婦・小児などの禁忌は薬ごとに確認する',
        [['アキレス腱などの痛み・腫れ（高齢者、副腎皮質ステロイドの併用で起こりやすい）', /腱|腫れ/],
         ['胸・腹・背中の突然の痛み（大動脈瘤・大動脈解離の手がかり）', /胸|腹|背中/],
         ['低血糖の症状（糖尿病の薬を使う人）、けいれん・混乱などの意識の変化、動悸、下痢', /低血糖|けいれん|混乱|動悸|下痢/],
         ['腎機能の値と、併用薬（アルミニウム・マグネシウムを含む薬、鉄剤、NSAIDs、ワルファリン）', /腎機能|併用/]],
        [['胸・腹・背中の強い痛みや腱の痛みがあれば、次の投与の前に直ちに医師へ報告する', /痛み|報告/],
         ['マグネシウムやアルミニウムを含む薬・鉄剤は飲む時間をずらす指示を確認する（本剤の1〜2時間後）', /マグネシウム|鉄剤|時間/]],
        [['腱の痛みや胸・背中の痛みがあれば運動を控えてすぐ知らせること', /腱|背中|知らせ/],
         ['胃薬や下剤、鉄のサプリメントを使っていれば伝え、処方された分の飲み方は指示を守ること', /胃薬|下剤|鉄|指示/]]),
      cp332('ssri', r332drug('(?<![A-Za-z])SSRI(?![A-Za-z])|セルトラリン|ジェイゾロフト|エスシタロプラム|レクサプロ|パロキセチン|パキシル|フルボキサミン|ルボックス|デプロメール'),
        'SSRI（抗うつ薬）服用中の観察（気分の変化・低ナトリウム・出血・中止時の症状）', ['PMDA セルトラリン錠「TCK」電子添文（2024年1月改訂 第2版）'],
        'SSRIを使うときに使う。出典はセルトラリンで、禁忌や併用は薬ごとに異なる。症状だけで薬が原因と決めない',
        [['気分の落ち込みや死にたい気持ちの言葉、不安・焦り・不眠・落ち着きのなさ・興奮（開始直後と量を変えた時期。24歳以下は特に注意）', /落ち込み|死にたい|焦り|不眠|興奮/],
         ['眠気・めまい、吐き気や下痢、血清ナトリウムの低下や意識の変化', /眠気|めまい|吐き気|ナトリウム|意識/],
         ['鼻血・黒色便などの出血、NSAIDsや抗血栓薬、トラマドールなどの併用', /出血|黒色便|併用/]],
        [['気分や行動の急な変化があれば安全を確保して速やかに医師へ報告する', /気分|安全|報告/],
         ['家族にも変化の見方と連絡先を共有する', /家族|連絡先/]],
        [['急にやめるとめまい・しびれ・不安などが出ることがあるため、自己判断で中止しないこと', /急に|めまい|中止/],
         ['眠気があるときは運転に注意し、飲酒は避けること、市販薬やサプリメントは相談してから使うこと', /運転|飲酒|相談/]]),
      cp332('valproate', r332drug('バルプロ酸|デパケン|セレニカ'), 'バルプロ酸服用中の観察（肝障害・高アンモニア・併用禁忌・妊娠）', ['PMDA セレニカR 電子添文（2026年3月改訂 第7版）'],
        'バルプロ酸を使うときに使う（てんかん・双極症の躁状態・片頭痛の予防）。禁忌は目的で異なるため添付文書を確認する',
        [['眠気・反応の鈍さ・意識の変化と、血清アンモニアの値', /眠気|意識|アンモニア/],
         ['肝機能（開始後6か月は特に注意）、血小板などの血液の値、血中濃度', /肝機能|血小板|血中濃度/],
         ['強い腹痛・嘔吐（膵炎の手がかり）、発作の回数と様子', /腹痛|嘔吐|発作/]],
        [['カルバペネム系抗菌薬は併用できないため（血中濃度が下がり発作が再発するおそれ）、処方があれば直ちに医師・薬剤師へ確認する', /カルバペネム|確認/],
         ['徐放性の製剤はかみ砕かずに飲めるかを確認し、飲みにくいときは剤形を相談する', /かみ砕|剤形/]],
        [['急にやめると発作が重くなるおそれがあるため、自己判断で中止しないこと', /急に|中止/],
         ['妊娠の希望や可能性があるときは、胎児への影響があるため早めに医師へ相談すること', /妊娠|相談/]])
    ];
    CARE_PLAN_KNOWLEDGE.push(...CPK_ROWS_332);
    // v.149: knowledge rows can be imported from a JSON file and are treated like built-in rows. Stored only in this browser.
    // File format: [{ "key", "label", "keywords": ["語", ...] (or "re": "正規表現"), "source": ["出典", ...], "scope": "使わない場面",
    //   "op"|"tp"|"ep": [ { "text": "観察・援助・指導の文", "keywords": ["語", ...] } | "文のみ" ] }]
    const IMPORTED_KNOWLEDGE_KEY = 'nursing_imported_knowledge_v1';
    function impKnowledgeLoad() { try { const v = JSON.parse(localStorage.getItem(IMPORTED_KNOWLEDGE_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (_) { return []; } }
    function impKnowledgeSave(list) { try { localStorage.setItem(IMPORTED_KNOWLEDGE_KEY, JSON.stringify(list)); return true; } catch (_) { return false; } }
    function impEsc(w) { return String(w).normalize('NFKC').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
    function impKeywordRe(kws, fallbackText) {
      const words = (Array.isArray(kws) ? kws : []).map(w => String(w || '').trim()).filter(w => w.length >= 2);
      if (words.length) return new RegExp(words.map(impEsc).join('|'));
      const t = String(fallbackText || '').normalize('NFKC').replace(/[\s、。，,.（）()「」]/g, '');
      return t.length >= 4 ? new RegExp(impEsc(t.slice(0, Math.min(8, t.length)))) : null;
    }
    // Returns { row, error } for one raw entry.
    function impCompileKnowledge(raw) {
      if (!raw || typeof raw !== 'object') return { error: '行の形が正しくありません' };
      const key = String(raw.key || '').trim().replace(/[^\w\-]/g, '').slice(0, 60) || null;
      const label = String(raw.label || '').trim().slice(0, 80);
      if (!key || !label) return { error: 'key と label が必要です' };
      let re = null;
      if (typeof raw.re === 'string' && raw.re.trim()) { try { re = new RegExp(raw.re); } catch (_) { return { error: `${label}: 正規表現が正しくありません` }; } }
      else re = impKeywordRe(raw.keywords, '');
      if (!re) return { error: `${label}: keywords（2文字以上）か re が必要です` };
      if (re.test('') || re.test('特になし') || re.test('問題なし')) return { error: `${label}: 判定語が広すぎます` };
      const sec = name => (Array.isArray(raw[name]) ? raw[name] : []).map(it => {
        const text = String(typeof it === 'string' ? it : (it && it.text) || '').trim();
        if (!text) return null;
        const r = impKeywordRe(typeof it === 'object' ? it.keywords : null, text);
        return r ? [text, r] : null;
      }).filter(Boolean);
      const op = sec('op'), tp = sec('tp'), ep = sec('ep');
      if (!op.length && !tp.length && !ep.length) return { error: `${label}: op・tp・ep のどれかに文が必要です` };
      const src = (Array.isArray(raw.source) ? raw.source : []).map(x => String(x || '').trim()).filter(Boolean);
      return { row: { key: `imp-${key}`, re, label, source: src.length ? src : ['取り込み（出典未確認）'], scope: String(raw.scope || '').trim() || '取り込んだ知識。当てはまる場面かどうか、看護師が確認して使う',
        edition: '取り込み', checked: new Date().toISOString().slice(0, 10), next: '', op, tp, ep } };
    }
    function impApplyKnowledge(list) {
      for (let i = CARE_PLAN_KNOWLEDGE.length - 1; i >= 0; i--) if (String(CARE_PLAN_KNOWLEDGE[i].key).startsWith('imp-')) CARE_PLAN_KNOWLEDGE.splice(i, 1);
      let n = 0;
      list.forEach(raw => { const r = impCompileKnowledge(raw); if (r.row) { CARE_PLAN_KNOWLEDGE.push(r.row); n++; } });
      return n;
    }
    impApplyKnowledge(impKnowledgeLoad());
    window.importKnowledgeFile = async function(file) {
      if (!file) return;
      let data;
      try { data = JSON.parse(await file.text()); } catch (_) { showToast('JSONとして読めませんでした', 'error'); return; }
      const arr = Array.isArray(data) ? data : Array.isArray(data && data.rows) ? data.rows : null;
      if (!arr) { showToast('知識の一覧（配列）が見つかりません', 'error'); return; }
      const stored = impKnowledgeLoad(), errors = []; let added = 0, replaced = 0;
      arr.forEach(raw => {
        const r = impCompileKnowledge(raw);
        if (r.error) { errors.push(r.error); return; }
        const rawKey = r.row.key.slice(4);
        const idx = stored.findIndex(x => String(x.key || '').trim().replace(/[^\w\-]/g, '') === rawKey);
        if (idx >= 0) { stored[idx] = raw; replaced++; } else { stored.push(raw); added++; }
      });
      if (added + replaced) { if (!impKnowledgeSave(stored)) { showToast('保存できませんでした（容量不足の可能性）', 'error'); return; } impApplyKnowledge(stored); }
      showToast(`知識を取り込みました：追加${added}件・更新${replaced}件${errors.length ? `／取り込めなかった${errors.length}件（${errors.slice(0, 2).join('、')}）` : ''}`, errors.length && !(added + replaced) ? 'error' : 'success');
    };
    window.clearImportedKnowledge = function() {
      const n = impKnowledgeLoad().length;
      if (!n) { showToast('取り込んだ知識はありません', 'info'); return; }
      if (!confirm(`取り込んだ知識 ${n} 件をすべて消します。よろしいですか？（元から入っている知識は消えません）`)) return;
      impKnowledgeSave([]); impApplyKnowledge([]); showToast('取り込んだ知識を消しました', 'success');
    };
    // v.306: prof（患者の読み取り）を渡すと、その患者に当てはまる行だけを返す（小児・産科・高齢者・性別・手術の条件）
    function cpKnowledgeRowsFor(text, prof = null) {
      const t = String(text || '').normalize('NFKC');
      return CARE_PLAN_KNOWLEDGE.filter(r => r.re.test(t) && (!prof || typeof kwApplies !== 'function' || kwApplies(r, prof)));
    }
    // Non-binding suggestions: points of a matching row that the plan's own OP/TP/EP do not yet contain.
    function cpKnowledgeSuggestions(plan, cp = null) {
      const p = plan || {};
      const trigger = [p.problem, ...(Array.isArray(p.evidence) ? p.evidence : [p.evidence]), p.note].join('\n');
      const out = [];
      cpKnowledgeRowsFor(trigger, cp && typeof kwProfile === 'function' ? kwProfile(cp) : null).forEach(row => {
        [['op', 'OP'], ['tp', 'TP'], ['ep', 'EP']].forEach(([sec, short]) => {
          const have = (p[sec] || []).join('\n').normalize('NFKC');
          const miss = row[sec].filter(([, has]) => !has.test(have)).map(([text]) => text);
          if (miss.length) out.push({ row: row.key, label: row.label, section: short, points: miss, source: row.source,
            msg: `知識（参考）：「${row.label}」の計画では、${short}に「${miss.join('」「')}」を加えることを検討できます（出典：${row.source.join('／')}。一般的な案内であり、診断ではありません。計画は自動では変わりません）` });
        });
      });
      return out;
    }

    // v.78 high-risk combinations (reference only; they outrank single-word hints and never change a plan). Every pattern must match.
    const CP_HIGH_RISK_COMBOS = [
      { key: 'opioid-resp', all: [/オキシコドン|オピオイド|モルヒネ|フェンタニル|オキノーム|オキシコンチン/, /呼吸数.{0,6}(?:低下|減少)|傾眠|SpO2.{0,6}低下/], msg: 'オピオイドと呼吸数低下／傾眠の記載があります。呼吸抑制の可能性を考え、呼吸数・SpO2・意識を続けて観察し、基準に沿って報告できるようにしましょう（参考）。' },
      { key: 'insulin-poor-intake', all: [/インスリン/, /摂取(?:量)?(?:不良|低下|減少)|食事.{0,4}(?:摂れ|とれ|摂取).{0,4}(?:ない|少)|食欲(?:不振|低下)|低血糖|冷汗|振戦|動悸/], msg: 'インスリンと摂取不良／低血糖症状の記載があります。血糖・摂取量を確認し、投与の可否は指示を確認しましょう（参考）。' },
      { key: 'epidural-anticoag-neuro', all: [/硬膜外/, /抜去/, /抗凝固|抗血小板|ヘパリン|ワルファリン|ワーファリン|エドキサバン|リクシアナ|アピキサバン|エリキュース|リバーロキサバン|イグザレルト|アスピリン|バイアスピリン|クロピドグレル|プラビックス/, /しびれ|筋力低下|背部痛|麻痺|排尿障害/], msg: '硬膜外カテーテル抜去と抗血栓薬と神経症状の記載があります。硬膜外血腫の可能性があるため、速やかに報告して判断を仰ぎましょう（参考）。' },
      { key: 'dehydration-risk', all: [/発熱|熱(?:が)?(?:高|続)|3[89]\.\d\s*(?:℃|°C|度)/, /口唇|口腔|咽頭|口内|嘔吐|下痢/, /水分(?:摂取)?(?:も|が)?(?:十分でき|不十分|少な|不足|低下)|食欲(?:なく|不振|低下|がない)|何も食べ/, /尿量(?:が)?(?:減少|低下|少な)|乏尿|排尿(?:回数)?(?:が)?(?:減|少な)/], msg: '発熱・口腔の炎症や消化器症状・摂取不良・尿量減少がそろっています。脱水の可能性があるため、評価（水分出納・体重・皮膚や粘膜の状態）を優先し、報告を検討しましょう（参考。診断ではありません）。' },
      { key: 'wound-infection', all: [/手術創|創部|創/, /発赤/, /膿|排液.{0,4}(?:混濁|増)|発熱|熱感/], msg: '創部の発赤に、熱感・膿性排液・発熱のいずれかが加わっています。感染の評価を優先して、報告を検討しましょう（参考。発赤だけで感染とは決めません）。' },
      { key: 'immobile-leg-swelling', all: [/不動|臥床|離床(?:低下|困難)|安静/, /(?:片側|左|右).{0,4}下肢.{0,6}(?:腫脹|腫れ|はれ)|下肢.{0,6}(?:左右差|片側)/], msg: '不動と片側の下肢腫脹の記載があります。深部静脈血栓の可能性があるため、突然の息苦しさ・胸痛とあわせて報告を検討しましょう（参考）。' },
      { key: 'pancreatic-jaundice-fever', all: [/膵頭部(?:がん|癌)/, /黄疸/, /発熱/], msg: '膵頭部がんと黄疸と発熱の記載があります。胆道感染の可能性があるため、早めの報告を検討しましょう（参考）。' },
      { key: 'dvt-sudden-dyspnea', all: [/DVT|深部静脈血栓|血栓/, /突然の?呼吸困難|突然の?息苦しさ|急な息苦しさ/], msg: 'DVTのリスクに突然の呼吸困難の記載があります。肺塞栓の可能性を考え、すぐ報告しましょう（参考）。' },
      { key: 'postop-immobile-leg', all: [/手術|術後/, /不動|臥床|安静/, /下肢.{0,6}(?:腫脹|腫れ|はれ|疼痛|痛み)/], msg: '手術後・不動に下肢の腫れや痛みの記載があります。深部静脈血栓の可能性があるため、左右差を確認して報告を検討しましょう（参考）。' }
    ];
    // Negated clauses ("呼吸数低下なし") and history-only wording must not fire a warning; suspected/risk wording is marked, not dropped.
    function cpStripNegated(text) {
      return String(text || '').normalize('NFKC').replace(/[^。、,\n]{1,16}?(?:は|を|も|が)?(?:なし|ない|認めず|認めない|みられず|見られず|否定|なかった|ありません|(?:-|－))(?=[。、,\n\s]|$)/g, '');
    }
    function cpEvidenceKind(text) {
      const t = String(text || '').normalize('NFKC');
      if (/疑い|可能性|r\/o|否定できない/i.test(t)) return 'suspected';
      if (/リスク|危険|予防|おそれ|恐れ/.test(t)) return 'risk';
      return 'present';
    }
    function cpHighRiskCombos(text) {
      const t = cpStripNegated(text);
      const out = CP_HIGH_RISK_COMBOS.filter(c => c.all.every(re => re.test(t))).map(c => ({ key: c.key, level: 'info', certainty: cpEvidenceKind(t), msg: c.msg }));
      // 陳旧性 (old) myocardial infarction is history: only a NEW chest symptom raises a reference note, never an acute-MI warning.
      if (/陳旧性心筋梗塞|陳旧性MI/.test(t) && /新規.{0,4}(?:胸痛|胸部症状|呼吸困難)|(?:胸痛|胸部圧迫感).{0,4}(?:出現|あり|訴え|増悪)|突然の呼吸困難/.test(t)) out.push({ key: 'old-mi-new-symptom', level: 'info', certainty: cpEvidenceKind(t), msg: '陳旧性心筋梗塞の既往に、新しい胸の症状や呼吸困難の記載があります。急性の病態を含めて別に評価し、早めに報告しましょう（参考）。' });
      return out;
    }
    // Words that are not standard terms must not be silently replaced; they are reported for checking against the source text.
    const KR_UNKNOWN_TERMS = [{ re: /今検査/, reason: '標準用語として特定できません。「検査」へ置き換えず、原文を確認してください（知識リクエストの対象外としても理由を報告できます）。' }];
    function krUnknownTerms(text) {
      const t = String(text || '').normalize('NFKC');
      return KR_UNKNOWN_TERMS.filter(u => u.re.test(t)).map(u => ({ term: (t.match(u.re) || [''])[0], kind: 'unknown_term', reason: u.reason }));
    }
    const CP_REVIEW_ITEMS = [
      { key: 'fit', label: '看護問題との整合性' },
      { key: 'goal', label: '目標の具体性・評価可能性' },
      { key: 'op', label: 'OP（観察計画）の不足' },
      { key: 'tp', label: 'TP（援助計画）の具体性' },
      { key: 'ep', label: 'EP（教育計画）の適切さ' },
      { key: 'individual', label: '患者の個別性' },
      { key: 'evidence', label: '根拠データとの一致' },
      { key: 'knowledge', label: '知識からの提案（参考）' }
    ];

    // Infection risk under immunosuppression with no wound/line documented. Does not invent wound or line observations.
    function CP_INF_IMMUNO() {
      return { goalLong: '退院までに、感染の徴候（発熱・咽頭痛・咳・口腔内や皮膚の発赤など）を認めず、感染予防の行動を自分の言葉で説明できる',
        goalShort: '最初の評価日までに、感染の徴候が出ていないことが確認でき、手洗い・うがいなどの予防行動を実演できる',
        op: ['体温・発熱の有無と推移（発熱時は悪寒・発汗・随伴症状とあわせて、感染か疾患の活動性かを医師と評価する）', '咽頭痛・咳・口腔内の状態・皮膚の発赤など、感染の徴候', 'WBC・好中球・CRPの推移（原本で確認できた値のみ使い、単位や桁が不明な値は確認してから評価する）', 'ステロイド・免疫抑制薬の薬剤名・用量・開始日と、副作用の有無'],
        tp: ['手洗い・うがい・口腔ケア・清潔保持を支援し、環境を整える', '人混みや面会の制限が必要かを医師と相談し、本人・家族と調整する', '発熱や感染の徴候があれば、院内の報告基準に沿って医師へ報告する'],
        ep: ['手洗い・うがい・マスクの方法を説明し、実際にやってもらって確認する', '発熱・のどの痛み・咳などが出たら我慢せずすぐ伝えること、ステロイド・免疫抑制薬は自己判断で中止しないことを説明し、本人の言葉で言ってもらう'] };
    }
    // Nutrition model for patients with no documented surgery/fasting. No intake or weight targets are invented: they are set after confirming current values.
    function CP_NUTR_NONSURGICAL(c) {
      return { goalLong: '退院までに、現在の食事摂取量・体重を確認したうえで、本人に合った食事の整え方を看護師と一緒に決め、自分の言葉で説明できる',
        goalShort: '最初の評価日までに、食事摂取量・食欲・体重の現在値が確認でき、摂取量と体重の目標を医療者と決められる',
        op: ['食事・水分の摂取量（割・mL）・食欲と、摂取できない理由（症状・薬剤・口腔・疲労）', '体重の推移（同じ条件で測る）。入院前の体重・体重減少が本人の記録で確認できるか', 'Alb・TPなどの検査値（原本で確認できた値のみ使う）', (c && /ステロイド|プレドニゾロン|PSL/.test(c.text || '') ? '食習慣（外食の頻度・内容・食事の時間）と、治療薬（ステロイドなど）による食欲・血糖・体重の変化' : '食習慣（食事の内容・時間・間食）と、食欲・体重の変化')],
        tp: ['食事摂取量を確認し、少ないときは医師・栄養士へ報告して食事内容・補助食品などを相談する', '食欲や疲労に合わせて、食べやすい形態・量・時間を調整する'],
        ep: [c && /外食|ステロイド|プレドニゾロン|PSL/.test(c.text || '') ? '退院後の食事（外食の選び方・食事の時間・治療薬との関係）を、本人の生活に合わせて一緒に整理し、自分の言葉で説明してもらう' : '退院後の食事の内容・量・時間を、本人（と食事をつくる家族）の生活に合わせて一緒に整理し、自分の言葉で説明してもらう'] };
    }
    const CP_DOMAINS = [
      { key: 'inf', re: /感染/, words: /感染|発熱|体温|創部|刺入部|発赤|WBC|CRP/,
        op: [['体温・熱型', /体温|発熱|熱型|℃/], ['創部・刺入部の発赤・腫脹・熱感・痛み', /発赤|腫脹|熱感|創部|刺入部/], ['滲出液・ドレーン排液・尿の性状', /滲出|排液|ドレーン|尿の(?:性状|色|混濁)|性状/], ['WBC・CRPなどの検査値', /WBC|CRP|白血球|検査/]],
        goal: c => `退院まで、感染を疑う発熱を認めず、${c.urinary ? '尿の混濁がなく、' : ''}創部・刺入部に発赤・腫脹・熱感・異常な滲出液を認めない` },
      { key: 'leak', re: /縫合不全/, words: /ドレーン|排液|腹痛|発熱|吻合|縫合不全/,
        op: [['ドレーン排液の量・性状', /ドレーン|排液/], ['発熱・腹痛・腹部の張り', /発熱|腹痛|腹部/], ['WBC・CRP・体温の推移', /WBC|CRP|体温|検査/]],
        goal: () => '術後の経過中、縫合不全を疑う徴候（発熱・腹痛の増強・排液の性状変化）がない' },
      { key: 'dislocation', re: /脱臼/, words: /脱臼|肢位|内旋|内転|屈曲|外転枕|荷重|人工骨頭|人工関節/,
        op: [['股関節の肢位（屈曲・内転・内旋の有無）と、医師・PTが指示した制限', /肢位|屈曲|内旋|内転|外転枕|制限/], ['突然の強い股関節痛・下肢の短縮や変形・回旋位（脱臼を疑う急な変化）', /股関節痛|短縮|変形|回旋|痛/], ['移乗・起き上がり・排泄・更衣の動作', /移乗|起き上が|排泄|更衣|動作/], ['脱臼予防についての理解と、動くことへの不安', /理解|不安|脱臼/]],
        goal: () => '退院まで人工骨頭の脱臼を起こさず、指示された肢位・荷重の制限を守りながら日常生活動作を行える' },
      { key: 'vte', re: /血栓|塞栓|DVT/, words: /下肢|腫脹|ホーマンズ|ダイマー|弾性|フットポンプ|足関節/,
        op: [['下肢の腫脹・痛み・色・左右差', /下肢|腫脹|左右差|ふくらはぎ|下腿/], ['ホーマンズ徴候', /ホーマンズ/], ['Dダイマー', /ダイマー|D-?dimer/i], ['胸痛・呼吸困難・SpO2の急な低下（肺塞栓）', /胸痛|呼吸困難|SpO2|肺塞栓/]],
        goal: () => '離床するまで、下肢の腫脹・痛み・左右差がなく、胸痛・呼吸困難などの肺塞栓の徴候が見られない' },
      { key: 'bleed', re: /出血/, words: /出血|皮下出血|血便|INR|抗凝固/,
        op: [['皮下出血・歯肉出血・血尿・血便などの出血の徴候', /皮下出血|歯肉|血尿|血便|出血/], ['PT-INR などの検査値', /INR|凝固|検査/], ['血圧・脈拍', /血圧|脈拍|バイタル/]],
        goal: () => '入院中、出血の徴候がなく、出血に気づいたときにすぐ看護師に伝えられる' },
      { key: 'glu', re: /血糖/, words: /血糖|低血糖|インスリン/,
        op: [['血糖値（測る時間）', /血糖/], ['低血糖症状（冷汗・手のふるえ・意識の変化）', /低血糖|冷汗|ふるえ/], ['食事摂取量', /摂取量|食事/], ['インスリン・内服の量と時間', /インスリン|内服|血糖降下/]],
        goal: () => '入院中、血糖値が70〜200mg/dLの範囲を保ち、低血糖の症状が出たときに自分で看護師に伝えられる' },
      { key: 'swallow', re: /嚥下|誤嚥/, words: /嚥下|むせ|誤嚥|食形態|とろみ/,
        op: [['むせ・咳込み（いつ・何で）', /むせ|咳込/], ['食事の形態・姿勢・一口量', /形態|姿勢|一口|とろみ/], ['口の中の食べ残し', /口腔|残渣|食べ残し/], ['発熱・呼吸音・痰（誤嚥性肺炎の徴候）', /発熱|体温|呼吸音|痰/]],
        goal: () => '次の評価日までに、むせ込みなく嚥下調整食を全量食べられ、発熱がない' },
      { key: 'resp', re: /気道|呼吸|ガス交換|換気|無気肺|肺炎|排痰/, words: /呼吸|SpO2|痰|喀痰|深呼吸|酸素/,
        op: [['SpO2', /SpO2|酸素飽和/], ['呼吸数・呼吸の深さ・リズム', /呼吸数|呼吸の(?:深さ|様式|リズム)|呼吸状態/], ['呼吸音（副雑音）', /呼吸音|副雑音|ラ音|聴診/], ['痰の量・性状・自分で出せるか', /痰|喀痰|分泌物/], ['息苦しさ（呼吸困難感）', /息苦し|呼吸困難|息切れ/]],
        goal: c => `次の評価日までに、自分で痰を出すことができ、SpO2 ${c.spo2 && c.spo2 < 95 ? 94 : 95}%以上を保てる（呼吸音の副雑音が減る）` },
      { key: 'pain', re: /疼痛|痛/, words: /痛|NRS|鎮痛/,
        op: [['痛みの強さ（NRSなど）', /NRS|VAS|フェイス|スケール|強さ|程度/], ['痛みの部位', /部位|場所/], ['痛みの性質（ズキズキ・鈍いなど）', /性質|性状|ズキズキ|鈍い|鋭い/], ['持続時間・出現する時間', /持続|時間|いつ|出現/], ['体動・咳・深呼吸との関連', /体動|動く|動作|離床|咳|深呼吸|体位/], ['鎮痛薬の使用と使用後の変化', /鎮痛|PCA|使用後|効果|頓用/], ['表情・睡眠・活動への影響', /表情|睡眠|眠|活動|ADL/]],
        goal: c => `次の評価日までに、安静時の${c.painSite || '痛み'}が${c.nrs != null ? `NRS${c.nrs}から` : ''}NRS${c.nrs != null ? Math.max(0, Math.min(3, c.nrs - 2)) : 3}以下となり、苦痛なく休息できる` },
      { key: 'fall', re: /転倒|転落/, words: /転倒|転落|ふらつ|ナースコール|履物|ベッド柵/,
        op: [['ふらつき・歩行の状態', /ふらつ|歩行|歩き方/], ['夜間の行動・トイレの回数', /夜間|トイレ|排尿/], ['転倒に関係する薬（睡眠薬・降圧薬・利尿薬）', /睡眠薬|降圧|利尿|薬/], ['認知・せん妄の有無', /認知|せん妄|見当識/], ['ベッド周りの環境・履物', /環境|ベッド|柵|履物|靴/]],
        goal: () => '入院中、転倒・転落が起こらず、トイレに行くときはナースコールで看護師を呼べる' },
      { key: 'delirium', re: /せん妄|混乱/, words: /せん妄|見当識|昼夜|夜間/,
        op: [['意識・見当識（日時・場所）', /意識|見当識/], ['夜間の言動・睡眠', /夜間|睡眠|眠/], ['点滴・ドレーンを抜こうとする行動', /自己抜去|抜こう|ルート|ドレーン/], ['痛み・脱水・低酸素などの誘因', /痛|脱水|酸素|SpO2/]],
        goal: () => '術後3日目まで、日時・場所がわかり、夜は眠ることができる' },
      { key: 'skin', re: /褥瘡|皮膚/, words: /褥瘡|発赤|体位変換|除圧|DESIGN/,
        op: [['皮膚の発赤の部位・大きさ（DESIGN-R）', /発赤|DESIGN|部位|大きさ/], ['圧迫・ずれ・湿潤', /圧迫|ずれ|湿潤|汗|失禁/], ['体位変換の状況', /体位変換|除圧/], ['栄養状態（Alb・摂取量）', /Alb|アルブミン|栄養|摂取/]],
        goal: c => `次の評価日までに、${c.skin || '圧迫部位の発赤'}が消え、新しい発赤ができない` },
      { key: 'ileus', re: /消化管運動|イレウス|腸閉塞/, words: /腸蠕動|排ガス|腹部膨満|離床/,
        op: [['腸蠕動音', /蠕動/], ['排ガス・排便', /排ガス|排便/], ['腹部膨満・腹痛', /膨満|腹痛|お腹/], ['悪心・嘔吐', /悪心|嘔吐|吐き気/]],
        goal: () => '次の評価日までに排ガスがあり、腹部膨満・嘔吐が見られない' },
      { key: 'const', re: /便秘/, words: /排便|便|腹部|水分/,
        op: [['排便の回数・最後の排便', /排便|最終/], ['便の性状', /性状|硬さ|ブリストル/], ['腹部膨満・腸蠕動音・排ガス', /膨満|蠕動|排ガス/], ['食事・水分の量・活動量', /食事|水分|活動/]],
        goal: () => '次の評価日までに自然排便があり、お腹の張りの訴えがない' },
      { key: 'urine', re: /排尿|尿閉/, words: /尿|排尿|導尿/,
        op: [['尿量・排尿の回数', /尿量|排尿|回数/], ['残尿感・下腹部の張り', /残尿|下腹部|膀胱/], ['尿の性状', /性状|混濁|色/]],
        goal: () => '次の評価日までに、自分で排尿でき、残尿感・下腹部の張りの訴えがない' },
      { key: 'nausea', re: /悪心|嘔気|吐き気/, words: /悪心|嘔吐|吐き気|制吐/,
        op: [['悪心・嘔吐の有無・回数・出る時間', /悪心|嘔吐|吐き気|回数/], ['食事・水分がとれているか', /食事|水分|摂取/], ['原因になる薬', /薬|オピオイド|麻薬/]],
        goal: () => '次の評価日までに、吐き気の訴えがなく、食事を5割以上食べられる' },
      { key: 'fluidEx', re: /体液量過剰/, words: /体重|浮腫|水分|IN|OUT|出納/,
        op: [['体重（毎日同じ条件で）', /体重/], ['浮腫の部位・程度', /浮腫|むくみ/], ['水分出納（IN/OUT）・尿量', /出納|IN|OUT|尿量/], ['息苦しさ・SpO2・呼吸音', /息苦し|SpO2|呼吸音|呼吸困難/]],
        goal: () => '次の評価日までに、体重が入院時より1kg以上減り、下腿の浮腫が軽くなる（息苦しさの訴えがない）' },
      { key: 'fluidLow', re: /体液量不足|脱水/, words: /尿量|出納|口渇|水分|皮膚の乾燥/,
        op: [['水分出納（IN/OUT）・尿量・尿の色', /出納|IN|OUT|尿量|尿の色/], ['口の中・皮膚の乾燥・口渇', /乾燥|口渇|ツルゴール/], ['血圧・脈拍・ふらつき', /血圧|脈拍|ふらつ/], ['BUN・Cr・Na・Kなどの検査値', /BUN|Cr|Na|K\b|電解質|検査/]],
        goal: () => '次の評価日までに、1日の尿量が1000mL以上となり、口渇の訴えがない' },
      { key: 'nutr', re: /栄養/, words: /摂取|食事|体重|Alb|栄養/,
        op: [['食事摂取量（何割）', /摂取量|割|食事/], ['体重の変化', /体重/], ['Alb・TPなどの検査値', /Alb|アルブミン|TP|検査/], ['食べられない理由（悪心・痛み・嚥下・食欲）', /悪心|食欲|嚥下|理由/]],
        goal: () => '次の評価日までに、食事を毎食7割以上食べられ、体重が今より減らない' },
      { key: 'mobility', re: /可動性|移動/, words: /麻痺|MMT|移乗|寝返り|関節/,
        op: [['麻痺・筋力（MMT）', /麻痺|MMT|筋力/], ['寝返り・起き上がり・移乗の介助量', /寝返り|起き上が|移乗|介助/], ['関節の動く範囲・痛み', /関節|可動域|ROM|痛/], ['皮膚の圧迫（同じ姿勢が続くか）', /圧迫|体位|発赤/]],
        goal: () => '次の評価日までに、介助を受けながら車椅子へ移乗できる' },
      { key: 'act', re: /活動|セルフケア|ADL|廃用/, words: /活動|歩行|ADL|清潔|更衣|息切れ|疲労/,
        op: [['活動の前後のバイタル（脈拍・SpO2・血圧）', /前後|脈拍|SpO2|血圧|バイタル/], ['息切れ・疲れ', /息切れ|疲|倦怠/], ['歩行・移動の状態', /歩行|移動|離床/], ['ADL（清潔・更衣・排泄）のできる所・介助が要る所', /ADL|清潔|更衣|排泄|入浴|自立/]],
        goal: () => '次の評価日までに、休憩を入れながら病棟のトイレまで歩いて行け、歩行後もSpO2が医師の指示した目標範囲（または普段の値）を保てる' },
      { key: 'sleep', re: /睡眠|眠/, words: /睡眠|眠|覚醒/,
        op: [['睡眠時間・途中で目が覚めた回数', /睡眠時間|中途覚醒|覚醒|回数|眠/], ['眠れない理由（痛み・トイレ・不安・環境）', /理由|痛|トイレ|不安|環境|音/], ['日中の様子（眠気・活動）', /日中|眠気|昼/]],
        goal: () => '次の評価日までに、夜に5時間以上続けて眠れたと言える' },
      { key: 'comm', re: /コミュニケーション|言語/, words: /文字盤|筆談|ジェスチャー|理解|表出/,
        op: [['言葉の理解・表出の程度', /理解|表出|言葉/], ['使える伝え方（文字盤・筆談・ジェスチャー）', /文字盤|筆談|ジェスチャー|手段/], ['伝わらないときの表情・いらだち', /表情|いらだ|イライラ/]],
        goal: () => '次の評価日までに、文字盤などを使って、自分の要望を看護師に伝えられる' },
      { key: 'mgmt', re: /自主管理|健康管理|自己管理/, words: /塩分|内服|服薬|体重測定|理解/,
        op: [['病気・治療の理解（自分の言葉で説明できるか）', /理解|説明でき/], ['入院前の生活（食事・塩分・内服の習慣）', /生活|食事|塩分|内服|服薬|習慣/], ['家族の支援・協力', /家族|支援/]],
        goal: () => '退院までに、1日の塩分の目安と毎日の体重測定の理由を自分の言葉で説明できる' },
      { key: 'know', re: /知識/, words: /理解|説明|パンフレット/,
        op: [['今わかっていること・わからないこと（質問の内容）', /理解|質問|わから/], ['説明を聞く準備（体調・意欲）', /意欲|体調|準備/], ['家族の理解', /家族/]],
        goal: () => '退院までに、退院後の内服・生活の注意点を自分の言葉で説明できる' },
      { key: 'body', re: /ボディイメージ|障害受容/, words: /ストーマ|受け止め|言動|表情|気持ち/,
        op: [['体の変化についての言動・表情', /言動|表情|発言|気持ち/], ['患部・ストーマを見る・触るか', /見る|触|ストーマ|患部/], ['セルフケアへの参加', /セルフケア|参加|交換|自分で/], ['家族の反応・支援', /家族/]],
        goal: c => c.stoma ? '次の評価日までに、ストーマを自分で見ることができ、パウチ交換の手順を1つ以上自分で行える' : '次の評価日までに、体の変化について自分の気持ちを看護師に話すことができる' },
      { key: 'anx', re: /不安|恐怖/, words: /不安|表情|言動|睡眠|説明/,
        op: [['表情・言動（不安の言葉）', /表情|言動|発言|言葉/], ['不安の内容（何が心配か）', /内容|何が|心配/], ['睡眠・食欲', /睡眠|眠|食欲/], ['家族の支援', /家族/]],
        goal: () => '次の評価日までに、心配なことを自分の言葉で看護師に話せ、夜は眠れたと言える' }
    ];

    CP_DOMAINS.unshift({ key: 'fatigue', re: /^(?!.*(?:活動耐性|息切れ|セルフケア|廃用))[^]*?(?:疲労|倦怠)/, words: /疲労|倦怠|活動|休息|睡眠|ADL|更衣|清潔/,
      op: [['疲労の強さ・時間帯・活動との関係・休息後の変化', /疲労|倦怠|休息|回復/], ['日常生活（更衣・清潔・移動・食事）の負担', /ADL|日常生活|更衣|清潔|移動/], ['睡眠・日中の休息', /睡眠|眠|休息/], ['疲労に伴う症状（発熱・関節痛）', /発熱|関節|痛み|症状/]],
      goal: () => '最初の評価日までに、疲労が強くなる活動を把握し、休息を取り入れた過ごし方を看護師と一緒に決められる' });
    // 教科書の看護計画（診断ごとのOP/TP/EP・看護目標の指標）から一般化した領域。固有の患者・語句には依存しない
    CP_DOMAINS.unshift(
      { key: 'perfusion', re: /脳組織灌流|脳血流|末梢組織灌流|組織灌流|心拍出量/, words: /血圧|意識|麻痺|NIHSS|MMT|抗凝固|服薬|頭痛|瞳孔|構音/,
        op: [['意識レベル（JCS/GCS）・瞳孔・神経症状（NIHSS・麻痺・構音障害・視野）の変化', /意識|JCS|GCS|瞳孔|NIHSS|麻痺|構音|視野|神経/], ['血圧・脈拍（不整脈の有無）・体温', /血圧|脈拍|不整脈|心電図|バイタル/], ['頭痛・嘔気・めまいなど頭蓋内圧亢進や再発を疑う症状', /頭痛|嘔気|嘔吐|めまい|頭蓋内/], ['抗凝固薬・降圧薬の服薬状況（飲み忘れ・自己中断）と出血の徴候', /服薬|内服|抗凝固|飲み忘れ|出血/], ['PT-INR・Dダイマー・脱水などの検査値', /INR|ダイマー|検査|脱水|Hb|Ht/]],
        goal: () => '入院中、新たな神経症状（意識の低下・麻痺の進行・言葉の出にくさ）が出現せず、血圧が医師の指示範囲内に保たれる' },
      { key: 'drugAE', re: /副作用|有害事象|薬物療法|化学療法|分子標的|抗がん剤/, words: /副作用|皮疹|下痢|間質性|呼吸困難|肝機能|内服|皮膚/,
        op: [['薬の副作用症状の出現時期・程度（皮疹・下痢・口内炎・倦怠感・咳や息切れなど）', /皮疹|下痢|口内炎|倦怠|咳|息切れ|副作用/], ['検査値（肝機能・腎機能・白血球・好中球など）', /肝機能|腎機能|AST|ALT|Cr|WBC|好中球|検査/], ['SpO2・呼吸状態（間質性肺炎など重い副作用の早期発見）', /SpO2|呼吸/], ['服薬状況（飲み忘れ・自己中断）と本人の副作用の受け止め', /服薬|内服|飲み忘れ|受け止め/], ['日常生活への影響（食事・睡眠・仕事）', /食事|睡眠|生活|仕事/]],
        goal: () => '退院までに、薬の主な副作用と受診が必要な症状を自分の言葉で説明でき、副作用が重症化せず内服を継続できる' },
      { key: 'renal', re: /腎機能|腎不全|腎臓|高カリウム|電解質|透析/, words: /Cr|eGFR|尿量|K|カリウム|リン|体重|浮腫|透析|食事|塩分/,
        op: [['尿量・体重・浮腫（水分出納）と血圧', /尿量|体重|浮腫|出納|血圧/], ['検査値（Cr・BUN・eGFR・K・P・Hb）の推移', /Cr|BUN|eGFR|K|カリウム|リン|Hb|検査/], ['高カリウムの徴候（脈の乱れ・しびれ・脱力）と心電図', /カリウム|脈|不整脈|心電図|しびれ|脱力/], ['食事内容（塩分・たんぱく質・カリウム・リン・水分）の摂取状況', /塩分|たんぱく|カリウム|リン|水分|食事/], ['（透析・腹膜透析の場合）排液の性状・出口部・シャントの状態', /排液|出口部|シャント|透析/]],
        goal: () => '退院までに、1日の塩分・水分・カリウムの目安を自分の言葉で説明でき、体重増加が指示範囲内に保たれる' },
      { key: 'selfesteem', re: /自尊感情|自己概念|役割遂行|無力/, words: /気持ち|言動|表情|役割|家族|仕事|できる/,
        op: [['自分についての発言（できない・迷惑をかけている等）と表情・意欲', /発言|言動|表情|意欲|気持ち/], ['できていること・できるようになったこと（小さな変化）', /できて|できる|変化/], ['家族・周囲の関わり方と本人の役割', /家族|役割|周囲/], ['リハビリ・セルフケアへの参加', /リハビリ|セルフケア|参加/]],
        goal: () => '退院までに、できるようになったことを1つ以上自分の言葉で話せ、今後の生活について前向きな発言が聞かれる' }
    );
    CP_DOMAINS.unshift(
      { key: 'pd', re: /腹膜透析|PD|在宅透析|透析.{0,6}(?:自己管理|セルフケア|手技)|バッグ交換/, words: /バッグ交換|出口部|排液|無菌|手洗い|手指衛生|混濁|腹膜炎|連絡/,
        op: [['手指の巧緻性・視力・理解力・学び方（手技を安全に行えるか）', /巧緻|視力|理解|学び|学習|認知/], ['出口部の発赤・腫脹・疼痛・浸出液（膿の有無）', /出口部|発赤|腫脹|疼痛|浸出|膿/], ['排液の量・色・透明度（混濁）・腹痛・注排液時の痛み', /排液|混濁|透明|腹痛|注排液/], ['体重・血圧・浮腫・尿量・正味除水量の記録', /体重|血圧|浮腫|尿量|除水|記録/], ['自宅の交換場所・勤務時間・家族の支援（実施できる環境か）', /自宅|交換場所|勤務|家族|支援|環境/], ['排便状況（便秘はカテーテルの機能に影響する）', /排便|便秘/]],
        goal: () => '退院までに、手洗いから接続・排液観察・記録までを決められた手順どおりに1人で実施でき、排液の混濁・腹痛・接続部の汚染があったときはPD施設へ連絡すると説明できる' }
    );
    { const sd = CP_DOMAINS.splice(CP_DOMAINS.findIndex(d => d.key === 'sleep'), 1)[0]; CP_DOMAINS.splice(CP_DOMAINS.findIndex(d => d.key === 'delirium'), 0, sd); }

    CP_DOMAINS.splice(CP_DOMAINS.findIndex(d => d.key === 'skin'), 0, { key: 'dmfoot', re: /足潰瘍|足病変|糖尿病性足|足壊疽/, words: /足|潰瘍|滲出|免荷|発赤|靴/,
      op: [['潰瘍の大きさ・深さ・滲出液・発赤・熱感・臭い', /大きさ|深さ|滲出|発赤|熱感|臭/], ['足趾・足底の感覚（モノフィラメント）と足背動脈の触知', /感覚|モノフィラメント|足背|触知/], ['足の皮膚（乾燥・亀裂・胼胝・水疱）と靴・靴下', /乾燥|亀裂|胼胝|水疱|靴/], ['血糖値・WBC・CRP', /血糖|WBC|CRP/], ['免荷（荷重制限）が守れているか', /免荷|荷重/]],
      goal: () => '次の評価日までに、潰瘍が直径1.5cm以下となり、滲出液・発赤が見られない' });
    CP_DOMAINS.splice(CP_DOMAINS.findIndex(d => d.key === 'know'), 0, { key: 'fam', re: /家族/, words: /家族|妻|夫|食事|指導|説明/,
      op: [['家族の言葉・不安・負担', /言葉|不安|負担/], ['家族が理解していること・できていること', /理解|できて/], ['面会時の様子・協力の状況', /面会|協力/]],
      goal: () => '退院までに、家族が患者の食事・服薬・症状が出たときの対応を、自分の言葉で説明できる' });

    function cpAnalgesiaTp(c, act) {
      if (c && c.pca) return `すでに${c.epidural ? '硬膜外' : ''}PCAなどで鎮痛が行われているため、追加の鎮痛薬は医師・麻酔科の指示を確認してから使う。${act}の前に、痛みが抑えられているか、PCAを患者が必要なときに自分で使えているかを確認する`;
      return `鎮痛薬は、薬の種類・投与経路（内服・坐薬・注射など）ごとに効果が出る時間が違うため、医師の指示と薬剤情報で確認し、効果が出る時間に合わせて${act}ができるよう調整し、効果を再評価する`;
    }
    function cpAnalgesiaSafetyOp(c) {
      return c && c.opioid ? `鎮痛薬（オピオイド${c.epidural ? '・硬膜外' : ''}）の安全面：呼吸数・SpO2、眠気・鎮静の程度、血圧低下、悪心・かゆみ${c.epidural ? '、下肢のしびれ・脱力' : ''}を観察する` : '';
    }
    const CP_MODELS = {
      pain: c => ({ goalLong: c.nrs != null && c.nrs <= 3 ? `退院までに、${c.painSite || '痛み'}が本人の許容範囲内にコントロールされ、痛みを我慢せずに看護師へ伝えながら、必要な日常生活動作を行える` : `退院までに、${c.painSite || '痛み'}が患者と相談した許容範囲に収まり、痛みを我慢せずに自分から看護師へ伝えながら、トイレまで歩ける`,

        goalShort: c.nrs != null && c.nrs <= 3 ? '次の評価日までに、体動時の疼痛が患者と相談した許容範囲に収まり、必要な深呼吸や体位変換を実施できる'
          : `次の評価日までに、安静時の${c.painSite || '痛み'}が${c.nrs != null ? `NRS${c.nrs}から` : ''}NRS3以下となり、苦痛なく休息できる`,
        opExtra: [cpAnalgesiaSafetyOp(c)].filter(Boolean),
        tp: [cpAnalgesiaTp(c, '体動・清拭・歩行'), '創部を圧迫しないよう、枕を使って膝を軽く曲げた体位に整える', '起き上がるときは創部を手で支えられるよう、ゆっくり一緒に動く'],
        ep: ['痛みは我慢せず、0〜10の数字（NRS）で伝えてよいことを説明し、今の痛みを数字で答えてもらって確認する', '創部を手で支えて起き上がる方法を実演し、1回やってもらう'] }),
      inf: c => {
        if (c && c.immunoOnly) return CP_INF_IMMUNO();
        const line = /ドレーン|カテーテル|バルーン|膀胱留置/.test((c && c.text) || '');
        return { goalLong: '退院まで、感染を疑う発熱を認めず、傷に感染の徴候（発赤・腫脹・熱感・異常な滲出液・においの増加）が出ない',
        goalShort: '次の評価日までに、傷のまわりの発赤・腫脹・熱感・滲出液が、初回の記録（初回所見）より増えず、発熱が続かない',
        tp: [`処置の前後に手指消毒を行い、傷${line ? '・刺入部' : ''}は清潔な操作で処置する`, '医師の指示（洗浄の方法・使う軟膏や被覆材・回数）を確認し、指示どおりに処置する', '体温の上昇や、初回所見より傷の悪化があれば、院内の報告基準・医師の指示に従って報告する'],
        ep: ['傷を触らない、食事前・トイレ後に手を洗うことを説明し、自分で手洗いをしてもらって確認する'],
        opExtra: ['WBC・CRPの推移（術後の炎症反応との区別のため、体温・創部所見・排液と合わせて評価する）'],
        opFirst: '初回所見（傷の大きさ・発赤・腫脹・熱感・滲出液・におい）を記録して、経過を比べる基準にする' }; },
      glu: () => ({ goalLong: '退院までに、低血糖の症状と安全な対処を自分の言葉で説明・実演でき、症状が出たときは自分から知らせられる',
        goalShort: '次の評価日までに、①低血糖の症状に気づいたらナースコールで知らせられる ②ブドウ糖の摂り方を看護師の前で実演できる ③注射の前に食事がとれるかを確認する理由を自分の言葉で言える',
        tp: ['インスリンは、製剤の種類（持効型・超速効型など）・投与時刻・直前の血糖値・食事の摂取状況を確認し、医師の指示・院内の手順に沿って実施する（食事がとれないとき・血糖が低いときの確認条件は、指示を確認してから書く）',
          '低血糖の症状があれば、すぐ血糖を測る。意識がはっきりして安全に飲み込めるときだけ、指示のブドウ糖を摂ってもらい、15分後に再測定する。まだ低いときは、手順に沿ってもう一度対応し、医師へ報告して、症状（冷や汗・手の震え・意識）を再評価する',
          '意識がはっきりしない・飲み込めないときは、口からは与えず、すぐ人を呼んで緊急対応にし、医師へ報告する'],
        ep: ['低血糖の症状（冷や汗・手の震え・動悸・ふらつき）と、意識がはっきりして飲み込めるときだけブドウ糖を摂ること、症状が強い・飲み込めないときは自分で対処せず周りの人に人を呼んでもらうこと（院内は緊急対応、自宅は119番）を説明し、ブドウ糖の摂り方を実演してもらって確認する',
          '15分後も低いとき・症状が続くときは、もう一度摂って連絡することを説明し、自分の言葉で言ってもらう', 'ブドウ糖は常に手元に置くよう伝え、置き場所を一緒に決める'] }),
      dmfoot: () => ({ goalLong: '退院までに、足の潰瘍が悪くならずに経過し、毎日自分で足の裏を観察して、傷・赤みに気づいたらすぐ受診できる',
        goalShort: '①次の評価日までに、潰瘍が初回の記録より広がらず・深くならず、周りの皮膚の発赤・腫脹・熱感・滲出液が悪化しない ②次の評価日までに、鏡を使った足の裏の観察を実演でき、傷・赤みを見つけたら看護師に知らせると言える',
        tp: ['医師の指示（洗浄の方法・軟膏の種類・回数・免荷の方法）を確認し、指示どおりに処置して、清潔な操作で潰瘍を保護する', '免荷が指示されているときは、歩くときの靴・補助具を一緒に確認し、病室外の移動は付き添う', '足を毎日洗い、指の間までよく拭いて乾かす方法を一緒に行う'],
        ep: ['痛くなくても毎日、足の裏・指の間を鏡で見ること（傷・赤み・水疱・靴ずれ）を説明し、実際に鏡で見てもらって確認する', '足に合った靴を選ぶこと、素足・湯たんぽなど熱いものを避けることを説明し、理由を自分の言葉で言ってもらう'],
        opFirst: '初回所見（潰瘍の大きさ・深さ・周りの皮膚・滲出液）を記録して、経過を比べる基準にする' }),
      mgmt: c => /インスリン|糖尿病/.test(c.text || '') ? ({ goalLong: '退院までに、食事・インスリン・受診を続ける具体的な計画（外食時の選び方・注射の時間・受診日）を自分で立てて説明できる',
        goalShort: '次の評価日までに、インスリンの単位を、手順表を見ながら3回続けて正しく設定でき、外食・コンビニでの食品の選び方の例を2つ言える',
        op: ['通院を中断した理由・内服が不規則だった理由（費用・仕事・病気の理解・負担）を本人から聞いて確認する', 'インスリンの単位設定を間違えた原因（視力・手指の操作・理解）を確認し、正しく設定できるかを複数回観察する', '血糖測定の実施と記録の状況を観察する', '食事の内容・時間・間食・飲酒の状況を観察する', '病気・治療の理解（自分の言葉で説明できるか）と、妻の関わり・協力の状況を観察する'],
        tp: ['インスリン注射の手技を、手順表を使って毎日一緒に行い、できた点とできなかった点をその場で伝える', '栄養士の指導の日時を確認して同席し、指導の内容（外食・菓子パン中心、夕食が21時以降の生活に合わせた、昼食の選び方・夕食の時間と量・間食）を、患者さんの1日の流れに当てはめて一緒に整理する', '仕事に戻った後の1日の流れ（昼食・注射・測定）を一緒に書き出し、続けられそうな方法を選んでもらう'],
        ep: ['インスリンの打ち方（単位・部位をかえること・保管）を実演してもらい、間違いを一緒に確認する', '外食・コンビニでの食品の選び方と、夕食が遅くなるときの工夫を、栄養士の指導内容に合わせて補足し、翌日、自分の言葉で言ってもらう', ...(/喫煙|タバコ/.test(c.text || '') ? ['喫煙・飲酒の習慣が血糖・血管・足の血流に関係することを説明し、本人が続けられそうな目標を1つ決める'] : ['飲酒が血糖に関係することを説明し、本人が続けられそうな目標を1つ決める'])] })
        : ({ goalLong: '退院までに、1日の塩分の目安・毎日の体重測定の理由・内服を続ける方法を自分の言葉で説明できる',
        goalShort: '次の評価日までに、毎朝の体重測定を1人で行って記録でき、塩分の多い食品を3つ挙げられる',
        tp: ['体重測定の手順（排尿後・同じ時間・同じ服装）を一緒に行い、記録表に書く', '内服の管理方法（お薬カレンダー・1回分ずつの分包）を一緒に選ぶ', '食事の場面で、塩分の少ない選び方を一緒に確認する'],
        ep: ['体重が増えたとき・息苦しいときは受診することを説明し、自分の言葉で言ってもらう', '漬物・汁物などの塩分の多い食品を示し、減らし方を本人と一緒に決める'] }),
      fam: () => ({ goalLong: '退院までに、家族が患者の食事・服薬・症状が出たときの対応を、自分の言葉で説明できる',
        goalShort: '次の評価日までに、家族が低血糖の症状と安全な対応（意識の確認・飲み込めるときだけブドウ糖・飲み込めなければ119番）を自分の言葉で説明できる',
        tp: ['面会時に10分ほど時間をとり、困っていることを聞く', '栄養士の指導の日時を家族に伝え、同席できるよう調整する'],
        ep: ['低血糖の症状と、意識がはっきりして飲み込めるときだけブドウ糖を飲ませること、意識がおかしい・飲み込めないときは口に入れず119番に連絡すること、15分後も低いときはもう一度対応して連絡することを説明し、同じ内容を自分の言葉で言ってもらう', '献立は栄養士の指導で説明されるので、看護師は「飲酒の相談の仕方（責めずに本人の目標を一緒に決める）」と「仕事復帰後の昼食・注射の工夫」を一緒に考える'] }),
      anx: c => ({ goalLong: '退院までに、不安を感じたときに自分から看護師に話し、対処の方法を使える',
        goalShort: `最初の評価日までに、${/低血糖/.test(c.text || '') ? '低血糖への心配' : '心配なこと'}を自分の言葉で看護師に話せ、${/低血糖/.test(c.text || '') ? '心配への対処（ブドウ糖を手元に置く・症状が出たら知らせる）を言える' : '心配への対処を1つ言える'}`,
        tp: ['疲労の程度や本人の希望に合わせて、安心して話せる機会を確保し、不安を否定せずに聴く（時間を守ることより、安心して話せることを優先する）', ...(/低血糖/.test(c.text || '') ? ['低血糖が起きたときの対処の手順を一緒に紙に書き、枕元に置く'] : ['心配なことを一緒に紙に書き出し、答えられるものから説明する'])],
        ep: ['不安なときは我慢せず、いつでも看護師を呼んでよいことを説明し、呼び方を言ってもらって確認する', '不安の内容（病気・再燃・治療・仕事・退院後の生活など）のうち、本人が知りたいことを確認し、説明が必要なことは医師・多職種と共有して、療養や退院後の生活を一緒に整理する'],
        op: ['不安の内容（何が心配か）・強さ・強くなる場面と、睡眠・食欲・療養への影響を、まず確認する', '表情・言動（不安の言葉）を観察する', '病気・再燃・治療・仕事について、理解していることと分からないことを確認する', 'これまでの対処方法と、家族など相談できる人の有無・支援を確認する'] }),
      resp: c => ({ goalLong: '退院までに、自分で痰を出せ、SpO2が医師の指示した目標範囲（または普段の値）を保って病棟内を歩ける',
        goalShort: '次の評価日までに、深呼吸と咳で痰を自分で出すことができ、SpO2が医師の指示した目標範囲（または普段の値）を保てる',
        op: ['SpO2・呼吸数・呼吸の深さ（低下・増加は無気肺や肺炎の早期のサイン）', '呼吸音（副雑音・左右差・減弱）', '痰の量・性状と、自分で喀出できているか', '咳嗽の強さ（創部痛で咳を我慢していないか）と、体温・熱型', '疼痛の程度（NRS）と、深呼吸・咳嗽・体位変換への影響'],
        opExtra: [cpAnalgesiaSafetyOp(c)].filter(Boolean),
        tp: [cpAnalgesiaTp(c, '深呼吸・咳嗽・離床'), c.orthoLimb ? '深呼吸と咳嗽は、医師・PTの指示した肢位・荷重の範囲で、患肢を動かさずにできる体位で行ってもらう（創部痛・循環動態が許す範囲で）' : '咳嗽のときは枕・バスタオルで創部を保護し、深呼吸3回のあとに咳をしてもらう（創部痛・循環動態が許す範囲で）', '許可された安静度の範囲で、体位調整・離床（ベッド上座位→端座位→立位）を進め、実施の前後でSpO2・呼吸状態を確認する', '呼吸訓練器具を使うときは、医師の指示と使用方法に従い回数・頻度を決めて一緒に行う。SpO2低下・呼吸困難が出たら中止し、医師へ報告する'],
        ep: ['呼吸訓練の目的（無気肺・肺炎の予防）と正しい方法（深呼吸→咳嗽）を説明し、患者自身に実施してもらい、手技と理解を確認する（「分かりました」の返事だけで習得したとはみなさない）', '痛みを我慢せず、痛くて深呼吸・咳ができないときは伝えてよいこと（鎮痛の方法は医師の指示で決まること）を伝え、痛みの伝え方（NRS）を確認する'] }),
      ileus: c => ({ goalLong: '退院までに、排ガス・排便があり、腹部症状なく食事を摂れる', goalShort: '次の評価日までに排ガスがあり、腹部膨満・嘔吐が見られない',
        opExtra: [cpAnalgesiaSafetyOp(c)].filter(Boolean),
        op: ['腹部膨満・腹痛の有無と程度（腸管運動の回復の遅れの早期のサイン）', '悪心・嘔吐の有無・回数・性状', '排ガス・排便の有無と時期（排ガスがないことだけでイレウスとは判断せず、腹部症状・嘔吐・痛み・術後経過と合わせて評価する）', '腸蠕動音（他の所見と合わせて評価する）', ...(/胃管|NGチューブ|ドレーン/.test(c.text || '') ? ['胃管・ドレーンの排液の量・性状'] : []), ...(/点滴|出納|絶飲食|飲水|水分/.test(c.text || '') ? ['水分出納（IN/OUT）と、飲水・食事の摂取状況'] : []), '術後経過（離床の進み具合・鎮痛薬やオピオイドの使用）'],
        tp: ['医師の許可の範囲で早期離床（端座位・歩行）を進め、実施の前後に腹部症状（膨満・腹痛・悪心）を確認する', '指示された食事開始・食上げの段階を確認し、腹部症状がなければ、一口量・食べる速さを調整して介助する', '腹部膨満・反復する嘔吐・強い腹痛などが出たら、次の食事・飲水を進めず、院内の報告基準に従って速やかに医師へ報告し、食事・補液・検査などの指示を確認する（食事の中止・変更・再開は医師の指示による）', '痛みで体動が制限されているときは、' + cpAnalgesiaTp(c, '離床')],
        ep: ['歩くことが腸の動きの回復に役立つことを説明し、離床のしかたを一緒に確認する', '腹部の張り・吐き気・痛みが出たら我慢せずすぐ知らせること、食事は看護師と確認しながら進めることを説明し、自分の言葉で言ってもらう'] }),
      nutr: c => c.surgical === false ? CP_NUTR_NONSURGICAL(c) : ({ goalLong: '退院までに、必要な摂取量を維持し、体重が減らない', goalShort: '次の評価日までに、食事を毎食7割以上食べられ、体重が今より減らない',
        opExtra: [c.weightLoss ? `術前からの体重減少（${c.weightLoss}）と、術前の食習慣・食事量を踏まえて、栄養状態の弱さを評価する` : ''].filter(Boolean),
        op: ['食事・水分の摂取量（割・mL）と、摂取できない理由（悪心・疼痛・嚥下・食欲）', '体重の推移（同じ条件で測る）', 'Alb・TPなどの検査値（絶飲食・手術の影響を考えて、経過で評価する）', '絶飲食・食事開始の指示と、輸液など栄養補給の内容', '口腔内の状態・義歯・食形態が合っているか'],
        tp: [c.orthoLimb ? '術後の食事の指示を確認し、座位の姿勢や食器の位置を整え、自分で食べられる部分は自力で、できない部分を介助する' : '食事開始・食上げの指示を確認し、段階に合わせた食形態・一口量で介助する', '食事の前に口腔ケアと座位の体位調整を行い、痛みや吐き気があれば、指示の範囲で鎮痛・制吐を調整してから摂取を促す', '摂取量が少ないときは医師・栄養士へ報告し、補助食品などの導入を相談する'],
        ep: ['手術後の食事の進め方（量・速さ・よく噛む）と、むかつき・膨満が出たときの知らせ方を説明し、自分の言葉で言ってもらう', ...(c.gastric ? ['食事が始まってから退院前までの回復の段階に合わせて、少量を回数多く食べること・ダンピング症候群の症状と対処・栄養外来などでの経過観察・（胃全摘の場合）ビタミンB12補充の必要性を、医師・栄養士から指示・説明があった範囲で一緒に確認する'] : [])] }),
      act: c => (!c.risk && /疲労|倦怠/.test(c.text || '') && !/息切れ|呼吸困難|COPD|心不全|肺炎/.test(c.text || '')) ? CP_MODELS.fatigue(c) : c.risk ? ({ goalLong: '', goalShort: '',
        op: ['安静度の指示（ベッド上安静・離床許可の範囲）と、実際の活動状況', '離床・体位変換の前後の脈拍・血圧・SpO2と、自覚症状（息切れ・めまい・疲労）', '筋力・関節の動く範囲・ADL（できる所・介助が要る所）', '下肢の腫脹・痛み（廃用・血栓の早期発見）'],
        tp: ['医師が指示した安静度の範囲で、体位変換・関節運動・離床（ベッド上座位→端座位→立位）を段階的に進める', cpAnalgesiaTp(c, '離床') + '。離床の前に脈拍・血圧・SpO2を確認してから始める。ふらつき・息切れ・SpO2低下があれば中止し、医師へ報告する', 'ADLは、できる部分は自分で行ってもらい、介助が必要な動作を見きわめて介助する'],
        ep: ['体を動かす目的（筋力低下・肺炎・血栓の予防）と、動くときに痛みやつらさがあれば伝えてよいこと、無理せず休むことを説明し、自分の言葉で言ってもらう'] })
        : ({ goalLong: '退院までに、休憩を入れながら病棟内を歩け、活動後のSpO2・脈拍が安定している', goalShort: '次の評価日までに、休憩を入れながら病棟のトイレまで歩け、歩行後もSpO2 90%以上を保てる',
        tp: ['活動（歩行・清拭）は短い距離・短い時間から始め、休憩を入れながら進め、活動の前後で脈拍・SpO2・息切れを確認する', '活動中に息切れ・SpO2低下・脈拍の急な上昇があれば、中止して休息をとり、医師へ報告する', '活動と休息の時間配分を、患者と一緒に決める'],
        ep: ['息切れを感じたら休むこと、無理せずに伝えることを説明し、自分の言葉で言ってもらう'] }),
      // v.265: post-operative bleeding (risk vs. occurrence). Without a surgical record the generic bleeding domain is used instead.
      bleed: c => (!c.surgical ? null : {
        goalLong: c.risk === false ? '術後出血が止まり、バイタルサイン・排液・Hbが安定して経過する' : '術後の出血を起こさず、起きたときは早期に発見されて対応される',
        goalShort: c.risk === false ? '次の評価日までに、排液・創部の出血が増えず、血圧・脈拍が安定している' : '次の評価日までの観察期間中、ドレーン排液・創部・バイタルサインに出血を疑う変化がなく、あればすぐに報告・対応できる',
        op: ['ドレーン排液の量・性状（淡血性から鮮血性への変化・量の増加）', '創部・ガーゼ・ドレッシングの出血や血腫', '血圧・脈拍・顔色・冷汗・意識（循環の変化。帰室時の値と比べて推移を見る）', 'Hb・Htの推移（術前・術後を同じ条件で比べる。値だけで判断せず、排液・バイタルサインと合わせて評価する）', '腹痛・腹部膨満の増強', '水分出納（IN/OUT）と尿量'],
        tp: ['観察の間隔は、術式・帰室直後の状態・院内の基準に従って決める（頻度を固定しない）', '出血を疑う変化（排液の増加・鮮血性、血圧低下・脈拍増加、顔色不良・冷汗）があれば、安静を保ち、院内の報告基準に従ってすぐ医師へ報告し、指示された検査・処置の準備をする', '体位変換・離床・移乗のときに、ドレーンが引っ張られたり屈曲したりしない位置と固定を保つ', '排液・創部の状態は、前回との違いがわかるよう同じ方法で記録する'],
        ep: ['創部や腹部の急な痛み・張り、ふらつき・冷汗・動悸があれば我慢せずすぐ知らせることを説明し、自分の言葉で言ってもらう', 'ドレーンや管を自分で触らないこと、引っ張らないように動く方法を説明し、動く場面で一緒に確認する'] }),
      dislocation: c => ({ goalLong: '退院まで人工骨頭の脱臼を起こさず、医師・PTから指示された肢位・荷重の制限を守りながら、日常生活動作を安全に行える',
        goalShort: '次の評価日までに、禁止されている股関節の動き（医師の指示による）を自分の言葉で説明でき、見守り・介助のもとで安全に移乗できる',
        op: ['股関節の肢位（屈曲・内転・内旋の有無）と、医師・PTが指示した肢位・荷重の制限の内容', '突然の強い股関節痛、下肢の短縮・変形・足先の向きの変化（脱臼を疑う急な変化。見られたら動かさずすぐ報告する）', '移乗・起き上がり・排泄・更衣のときの動作と、制限を守れているか', '脱臼予防についての理解の程度と、荷重・動くことへの不安の言葉', ...(c.painSite || c.nrs ? ['動作時の痛みの強さ（痛みで動作がぎこちなくなり、禁止肢位をとりやすくなっていないか）'] : [])],
        tp: ['医師の肢位・荷重の指示に従い、外転枕などで患肢を保持し、体位変換は患肢をそろえて介助する', 'PTと連携し、移乗・立位・歩行の方法と介助の仕方を統一する', '椅子・便座・ベッドの高さや、ナースコールと物品の位置を調整し、無理な前かがみ・ひねりが必要にならないようにする', '脱臼を疑う所見があれば、動作を中止して安静を保ち、速やかに医師へ報告する'],
        ep: ['医師から指示された禁止の動き（足を組む・深く曲げる・内側にひねるなど、指示の内容による）と、その理由を説明する', '更衣・排泄・起き上がりの安全な動作を一緒に行い、本人が自分の言葉と動作で説明できるか確認する', ...(c.text && /畳|布団|階段|独居|一人暮らし/.test(c.text) ? ['畳に布団を敷く生活や階段の昇降について、退院後の注意点を本人と一緒に考える'] : ['退院後の生活（床からの立ち座り・入浴・階段）の注意点を、本人の生活に合わせて説明する'])] }),
      vte: () => ({ goalLong: '', goalShort: '',
        op: ['下肢の腫脹・痛み・色・左右差（片側の腫れや痛みは深部静脈血栓症を疑うサイン。ホーマンズ徴候が陰性でも血栓は否定できないため、他の所見と合わせて見る）', '胸痛・突然の呼吸困難・SpO2の低下・頻脈（肺塞栓を疑う急な変化。見られたらすぐ報告する）', '弾性ストッキング・フットポンプの装着状況（ずれ・しわ・圧迫による皮膚の障害）', '離床の進み具合と、足を自分で動かせているか（血流の停滞を減らす行動の実施状況）', '水分の摂取・輸液の状況（血液が濃くなると固まりやすくなるため）'],
        tp: ['医師の指示と院内の手順に従って弾性ストッキング・フットポンプを使用し、ずれ・しわがないかを確認する', '医師の許可が出てから、足関節の底背屈運動を床上で促し、離床（端座位→立位→歩行）を段階的に進める。実施の頻度は院内の手順・医師の指示による', '食事・水分の指示の範囲で水分摂取を確認する（絶飲食中は輸液の内容と量を確認する）', '下肢の腫脹・痛み、胸痛・呼吸困難があるときは、マッサージや歩行はせず安静を保ち、すぐ医師へ報告して指示を待つ'],
        ep: ['足を動かすことと離床が血栓の予防になる理由を説明し、動いてよい時期は医師の許可後であることを伝える', 'ふくらはぎの痛み・腫れ、胸の痛み・息苦しさがあれば我慢せずすぐ知らせるよう説明し、知らせる方法（ナースコール）を本人と確認する', '弾性ストッキングを着ける目的と、ずれ・しわ・痛みに気づいたときは自分で外さず知らせることを説明し、理解の程度を本人の言葉で確認する'] }),
      leak: () => ({ goalLong: '', goalShort: '',
        op: ['ドレーン排液の量・性状の変化（淡血性・漿液性から混濁・便汁様・消化液様へ変わることは縫合不全を疑うサインのため、変化を前回と比べて見る）', '発熱・頻脈・腹痛の増強・腹部の張り・悪心嘔吐（腹腔内の炎症を示すことがある。術後の経過日数と合わせて見る）', '腹痛の部位・強さ・性状の変化と、体動や咳で強くなるか', 'WBC・CRP・体温の推移（術後の炎症反応との区別が必要なため、1回の値で判断せず経時的に見る）', '食事の開始時期と開始後の腹部症状（医師の指示に従って進め、変化があれば報告する）'],
        tp: ['ドレーンの固定・屈曲・閉塞・抜けがないかを確認し、排液の量・色・性状を院内で決められた間隔で記録する', '発熱・腹痛の増強・排液の性状変化があるときは、医師へ報告し、指示された検査・処置の準備を行う', '食事の開始・食上げは医師の指示に従って進め、開始後は腹部症状を確認する', '動くときはドレーンが引っ張られないよう固定の位置を整え、体位変換・離床に付き添う'],
        ep: ['腹痛が強くなる・熱が出る・吐き気が続くなどがあれば我慢せず知らせるよう説明する', 'ドレーンは排液の状態を確認するための管であることと、動くときに引っ張らないための注意を説明し、理解の程度を確認する'] }),
      fall: c => c && c.surgical ? ({ goalLong: '入院中、転倒・転落を起こさずに離床を進められる', goalShort: '離床を開始した後、立ち上がる前にナースコールで看護師を呼び、ふらつきを自分で知らせられる',
        op: ['離床の許可内容（安静度）と、初回離床時の血圧・脈拍・ふらつき・めまい・冷汗（安静後や貧血の影響による起立時の変化を見る）', '鎮痛薬（硬膜外・PCA・オピオイドなど）による眠気・ふらつき・せん妄の有無', '下肢の筋力・足の運び・立位の安定', 'ドレーン・点滴・カテーテルなどのライン類の本数・位置・取り回し'],
        tp: ['初回の離床は医師の許可後に看護師が付き添って行い、端座位でふらつきと血圧の変化を確認してから立位・歩行へ進める', 'ライン・ドレーン類を整理し、引っかからない位置に固定する。点滴スタンド・ナースコールの位置を整える', '滑りにくい履物を使い、動く前に呼ぶよう促す。ふらつきがあるときは付き添って歩行する'],
        ep: ['手術後は安静や鎮痛薬、貧血の影響で立ち上がるときにふらつきやすいことを説明し、立つ前にいったん座って待つこと、ふらつきを感じたらすぐ知らせることを伝える', 'ナースコールの使い方を、実際に押す場面で確認する'] }) : ({ goalLong: '入院中、転倒・転落が起こらず、トイレや移動のときは自分から看護師を呼べる',
        goalShort: '次の評価日までに、トイレに行くときは毎回ナースコールを押して看護師を呼べる',
        tp: ['ナースコールを手の届く位置に置き、ベッド周りの床・履物を整える', '夜間のトイレは、就寝前に誘導し、起きるときは見守って付き添う', 'ふらつきのある日は、歩行時に腕を支えて一緒に歩く'],
        ep: ['なぜ呼んでよいか（ふらつきで転ぶと骨折する）を説明し、ナースコールの押し方を実際に押してもらって確認する'] })
    };
    // Fatigue / activity-rest model (general). Target values are never invented; activity and rest are balanced from observed fatigue.
    CP_MODELS.fatigue = c => ({ goalLong: '退院までに、疲労の程度に合わせて活動と休息を調整し、必要な日常生活を無理なく行う方法を説明できる',
      goalShort: '最初の評価日までに、疲労が強くなる活動を把握し、休息を取り入れた過ごし方を看護師と一緒に決められる',
      op: ['疲労の強さ、時間帯、活動との関係、休息後の変化を確認する', '更衣・清潔・移動・食事など、日常生活のどこに負担があるかを確認する', '睡眠時間・眠りの質、日中の休息と、休んだ後の回復感を確認する', '発熱・関節痛など、疲労に伴う症状と、治療開始後の変化を確認する'],
      tp: ['本人が優先したい活動を確認し、負担の大きい活動の前後に休息を組み込む', '疲労が強い場面では必要な援助を行い、本人が無理なくできる部分は継続できるようにする', '疲労や症状の変化を医療チームと共有し、その時点の状態に合わせて活動量を調整する'],
      ep: ['疲労や痛みを我慢して活動を続けず、早めに伝えるよう説明する', '退院後の仕事・家事について、活動を分ける、途中で休む、周囲に援助を頼む方法を一緒に考え、本人の言葉で説明してもらう', ...(/光線過敏|紫外線|蝶形紅斑/.test((c && c.text) || '') ? ['日光（紫外線）で症状が悪化しやすいことを説明し、帽子・長袖・日焼け止めなどの対策を、本人の生活に合わせて続けられる方法として一緒に確認する'] : [])] });
    function cpModelFor(plan, ctx) {
      const d = cpDomainOf(plan);
      if (!d || !CP_MODELS[d.key]) return null;
      const risk = cpIsRisk(plan);
      const m = CP_MODELS[d.key]({ ...(ctx || {}), risk });
      if (!m) return null;
      const op = m.op ? [...m.op] : (d.op || []).slice(0, 5).map(([l]) => `${l}を観察する`);
      if (m.opFirst) op.unshift(m.opFirst);
      if (m.opExtra) op.push(...m.opExtra);

      if (d.key === 'inf' && !/ドレーン|カテーテル|バルーン|膀胱留置/.test((ctx && ctx.text) || '')) { const k = op.findIndex(t => /ドレーン/.test(t)); if (k >= 0) op[k] = '傷の滲出液の量・色・においを観察する'; }
      if (d.key === 'inf' && /糖尿病/.test((ctx && ctx.text) || '')) op.push('血糖値の推移（高血糖は傷が治りにくく、感染しやすい）を観察する');
      let out = { ...m, op };
      // Infection risk with no wound, surgery or drain documented: only the access device (e.g. IV line) is evidence.
      // Replace wound / post-operative wording so a surgical template is never imported (no invented findings).
      if (d.key === 'inf' && !(ctx && ctx.immunoOnly)) {
        const t = ((ctx && ctx.text) || '').replace(/創傷治癒/g, '');
        if (!/創|傷口|潰瘍|褥瘡|ドレーン|手術|術後|熱傷|縫合|膀胱留置|バルーン/.test(t)) {
          out = { ...m,
            goalLong: '点滴など血管内に入れた管を使っている間、挿入部に感染の徴候（発赤・腫脹・熱感・痛み・排膿）が出ず、発熱が続かない',
            goalShort: '管を使っている間、毎日の観察で挿入部の発赤・腫脹・痛みが出ていないことを確認できる',
            tp: ['挿入部に触れる前後に手指消毒を行い、清潔な操作で扱う', '医師の指示と院内の手順に沿って、固定・被覆材の交換や管の入れ替えを行う', '挿入部の異常や体温の上昇があれば、院内の報告基準・医師の指示に従って報告する'],
            ep: ['管の挿入部を触らないこと、赤み・痛み・はれに気づいたらすぐ伝えることを説明し、自分の言葉で言ってもらう'] };
          const lineOp = ['挿入部（発赤・腫脹・熱感・痛み・排膿）と固定・被覆材の状態', '体温・発熱の有無と推移', 'WBC・CRPの値がある場合は、その推移（原本で確認できた値のみ使う）'];
          out.op = lineOp;
        }
      }

      if (risk) { const g = cpRiskGoalFor(plan, ctx || {}); out.goalLong = g.long; out.goalShort = g.short; }

      // Diabetes self-management additions: each line is added only when the record itself contains the matching finding.
      if (d.key === 'glu') {
        const T = String((ctx && ctx.text) || '').normalize('NFKC');
        const add = (arr, line) => { if (!arr.includes(line)) arr.push(line); };
        out.op = [...(out.op || [])]; out.tp = [...(out.tp || [])]; out.ep = [...(out.ep || [])];
        const noAct = /(?:低血糖|測定値)[^。\n]{0,24}(?:補食|ブドウ糖)[^。\n]{0,10}(?:とろうとしない|摂らない|とらない|しない)|補食をとろうとしない/.test(T);
        const sameSite = /注射部位[^。\n]{0,24}(?:同じ|ほぼ同じ|偏)/.test(T);
        const sport = /部活|運動|水泳|体育/.test(T);
        const school = /学校|担任|養護教諭|先生/.test(T);
        const teen = /(?:^|[^\d])1[0-9]歳|中学|高校/.test(T);
        if (noAct) {
          add(out.op, '血糖の測定値に応じた行動（補食・看護師への報告）を、本人が自分で実行できたか（測定ができることと分けて記録する）');
          add(out.tp, '測定値が低いときは、本人が自分で判断して補食できるか見守り、できなければその場で一緒に確認する（本人の判断を先回りして代行しない）');
          add(out.ep, '「測定値が70mg/dL未満のとき」など場面を想定して、補食の内容と報告の手順を本人に説明・実演してもらい、理解の程度を確認する');
        }
        if (sameSite) {
          add(out.op, 'インスリン注射部位（硬結・脂肪肥厚・皮下出血）と、注射部位を変えているか');
          add(out.ep, '注射部位を毎回少しずつ変える方法を、部位の図を使って本人と確認し、自分の言葉で説明してもらう');
        }
        if (sport) {
          add(out.op, '運動の前後の血糖値と、補食の準備の有無');
          add(out.ep, '運動の前後に血糖を測ること、補食を携帯すること、運動中に症状が出たときの対応を、本人と一緒に確認する');
        }
        // Patient-centred goal: an activity the patient wants to keep or resume (named from the record) becomes part of the plan, not only background.
        const wish = T.match(/(部活動?|水泳|スポーツ|クラブ|練習|競技)[^。\n]{0,12}(?:戻りたい|続けたい|再開|復帰|やりたい)|(?:戻りたい|続けたい|再開したい)[^。\n]{0,6}(部活動?|水泳|スポーツ|クラブ)/);
        const resumed = /(部活動?|水泳|スポーツ|クラブ)[^。\n]{0,10}(?:再開した|復帰した|参加している)/.test(T);
        if (sport && (wish || resumed)) {
          const act = (wish && (wish[1] || wish[2])) || (T.match(/部活動?|水泳|スポーツ|クラブ/) || ['活動'])[0];
          add(out.tp, `本人が続けたい${act}を目標に含め、安全に続けるための手順（測定の時機・補食・連絡・指導者との共有）を本人・家族・学校と一緒に決める（運動の可否や投与量の調整は医師の指示による。一律に制限しない）`);
          add(out.op, `${act}の前後・最中・後の血糖の推移と、症状がなくても測れているか（症状がないことは低血糖がないことの根拠にしない）`);
          add(out.ep, '運動で血糖が下がることがあること、症状がなくても測ること、補食の使い方と困ったときの連絡を、本人の練習内容に合わせて確認する');
        }
        if (/(?:祖母|母親|母|父親|父|家族)[^。\n]{0,16}(?:疲れ|疲労|負担|体調を崩|睡眠不足|仕事を(?:休|減|調整)|勤務を(?:変|調整))/.test(T)) {
          add(out.op, '誰が食事・測定・注射・送迎・受診のどの世話を担っているか、家族の疲労・睡眠・勤務の変化、本人が担えている部分');
          add(out.tp, '見守りを続けながら役割を本人の準備状況に合わせて少しずつ移し、家族の休息と相談先を確保する');
        }
        if (school) add(out.tp, '家族・学校の先生と、低血糖時の対応・補食の置き場所・連絡の手順を共有する（医師の指示と学校の決まりに沿って）');
        if (teen) add(out.tp, '家族の見守りは続けつつ、本人が決める場面を少しずつ増やす（本人の意思と家族の関わり方を分けて確認する）');
        const postD = /退院後|外来(?:受診|にて)/.test(T);
        if ((noAct || sameSite) && postD) {
          out.goalLong = '退院後も、血糖の測定値に応じて補食と報告を自分で判断して行え、注射部位を変えながら、家族・学校の支援を受けてインスリンを続けられる';
          out.goalShort = '次回の外来までに、測定値が低いときの補食と報告の手順を、場面を想定して自分の言葉で説明・実演でき、注射部位を変える方法を示せる';
        } else if (noAct || sameSite) {
          out.goalShort = '次の評価日までに、測定値が低いときの補食と報告の手順を、場面を想定して自分の言葉で説明・実演でき、注射部位を変える方法を示せる';
        }
      }
      const edu = cpEducationLines((ctx && ctx.text) || '', !(ctx && ctx.surgical === false)).filter(e => e.dom === d.key).map(e => e.line);
      if (edu.length) out.ep = cpUnionLines(edu, out.ep || []);
      // Shared phase adaptation: when the record already documents a post-discharge follow-up, inpatient goal wording is moved to the follow-up period.
      if (ctx && /退院後|外来(?:受診|にて)/.test(String(ctx.text || ''))) {
        const to = (g, from, rep) => String(g || '').replace(from, rep);
        out.goalLong = to(out.goalLong, /^(?:退院までに|入院中)、/, '退院後も、');
        out.goalShort = to(out.goalShort, /^(?:(?:計画開始から)?\d+日(?:後|以内)(?:までの観察期間中|に)?|(?:次の|最初の)評価日(?:までの観察期間中|までに))、/, '次回の外来までに、');
      }
      // v.324: observations from the recorded causes and the drugs in use, help and teaching from the restrictions in force
      if (ctx && ctx.cp && typeof rcPlanLines === 'function') { try { out = rcMergePlan({ ...out }, rcPlanLines(ctx.cp, plan, out)); } catch (e) { /* optional */ } }
      return cpPolishModel(out);
    }
    function cpDomainOf(plan) {
      const head = String((plan && plan.problem) || '').normalize('NFKC');
      return CP_DOMAINS.find(d => d.re.test(head)) || null;
    }

    function cpRecordContext(cp) {
      const items = ((cp && cp.items) || []).filter(i => i && !i.deleted && !i.aiSuggested && !i.diseaseGeneral && i.text && i.type !== 'unnecessary');
      const text = [String((cp && cp.sourceText) || ''), ...items.map(i => i.text)].join('\n').normalize('NFKC');
      const last = (re) => { const all = [...text.matchAll(re)]; return all.length ? all[all.length - 1] : null; };
      const nrs = last(/NRS\s*[:：]?\s*(\d{1,2})(?!\d)/g);
      const spo2 = last(/SpO2\s*[:：]?\s*(\d{2,3})\s*%/g);
      // v.278: the pain site is named only when the record ties the pain to it ("創部" appearing elsewhere in the record is not a pain site).
      const site = /創部痛|創痛|創(?:部)?[^\n。]{0,6}痛(?!み止め)|痛[^\n。]{0,6}創部|切開部[^\n。]{0,6}痛/.test(text) ? '創部痛' : /腰痛/.test(text) ? '腰痛' : '';
      const skin = (text.match(/(仙骨部|踵部?|大転子部|尾骨部)[^\n]{0,6}発赤/) || [])[1];
      return { nrs: nrs ? Number(nrs[1]) : null, spo2: spo2 ? Number(spo2[1]) : null, painSite: site, skin: skin ? `${skin}の発赤` : '',
        stoma: /ストーマ|ストマ|人工肛門/.test(text), urinary: /膀胱留置|バルーン|尿道カテーテル/.test(text), text,

        pca: /PCA|硬膜外/.test(text), epidural: /硬膜外/.test(text), opioid: /フェンタニル|モルヒネ|オピオイド|オキシコドン|ペンタゾシン|トラマドール|PCA|硬膜外/.test(text),
        surgical: /術後|術前|手術(?!歴)|術式|全摘|切除(?!歴)|開腹|腹腔鏡|オペ/.test(typeof kwStripHistory === 'function' ? kwStripHistory(text) : text), orthoLimb: /人工骨頭|人工関節|股関節|大腿骨|膝関節|THA|TKA|BHA|骨折|骨接合/.test(text) && !/胃|腸|直腸|肝|膵|胆|脾|開腹|腹腔鏡|食道|開胸|胸腔|肺切除|肺葉|乳房|子宮|卵巣|腎|膀胱|前立腺/.test(text.replace(/術後呼吸器|消化管|腸蠕動|排便|腹部膨満|腸管/g, '')), immunoOnly: /免疫抑制|ステロイド|プレドニゾロン|PSL|白血球(?:減少|低下)/.test(text) && !/創|傷口|ドレーン|カテーテル|褥瘡|潰瘍|刺入/.test(text.replace(/口腔潰瘍/g, '')), gastric: /胃(?:全摘|切除|亜全摘)/.test(text), gastricTotal: /胃全摘|胃を全摘/.test(text),
        weightLoss: ((text.match(/(\d+\s*(?:か月|ヶ月|カ月|週間?)(?:で|間に|間で)?\s*(?:体重(?:が)?)?\s*\d+(?:\.\d+)?\s*kg\s*(?:減|低下|やせ|減少))/) || text.match(/(体重(?:が)?\s*\d+(?:\.\d+)?\s*kg\s*(?:減|低下|減少))/) || [])[1] || '').replace(/\s+/g, '') };
    }

    const CP_GOAL_DEADLINE = /\d+\s*(?:日|週間?|時|か月|ヶ月|カ月)(?:後|間|目|以内|まで)?|本日|今日|明日|今週|退院(?:時|まで|後)|術後\s*\d+\s*日|離床まで|入院中|勤務終了|\d{1,2}\/\d{1,2}/;
    const CP_GOAL_MEASURE = /\d|NRS|VAS|SpO2|回|割|％|%|mL|kg|自立|できる|言える|話せる|説明でき|見られない|起こらず|起こらない|ない$|なく|がない|以内|以下|以上|未満/;
    const CP_GOAL_NURSE = /(?:させる|させない|を行う|行う$|を促す|を指導する|指導する|援助する|観察する|を図る|に努める|ケアする)/;
    const CP_GOAL_ABSTRACT = /(?:軽減|改善|安定|緩和|減少|増加|向上|保持|維持|解消|消失|安心|理解)(?:する|される|できる|が図れる|を図る|している)?。?$/;

    const CP_GOAL_UNREALISTIC = /\d{1,2}\s*時(?:まで|に|頃)|本日(?:中|まで)|今日(?:中|まで)|今夜|当日中|\d+\s*時間(?:後|以内)|数時間/;
    const CP_GOAL_VAGUE_DEADLINE = /数日|数週間?|数か月|近日|近いうち|早期|早め|しばらく|なるべく早く|そのうち|入院中のどこか/;
    const CP_GOAL_VAGUE_VERB = /(?:理解|イメージ|意識|認識|把握|知識|関心|自覚)\s*(?:を持つ|を持てる|が持てる|を深める|が深まる|を得る|を高める|する|できる|している|できている)(?=[。\s]|$)|イメージを持/;
    const CP_GOAL_CONCRETE_ACT = /説明(?:でき|する|して)|実演|復唱|言える|話せる|述べ|挙げ|示せ|行える|自分で(?:測定|注射|交換|行)|\d+\s*(?:つ|項目|回|個)/;
    function cpGoalCheck(goal) {
      const g = String(goal || '').normalize('NFKC').trim();
      if (!g) return { empty: true, deadline: false, subject: false, change: false, measure: false, abstract: false, msgs: ['目標がまだ書かれていません。「いつまでに」「患者が」「どうなる」「何をもって達成と判断するか」を入れて書いてみましょう'] };
      const unrealistic = CP_GOAL_UNREALISTIC.test(g);
      const vagueDeadline = CP_GOAL_VAGUE_DEADLINE.test(g);
      const deadline = CP_GOAL_DEADLINE.test(g) && !vagueDeadline && !unrealistic;
      const nurse = CP_GOAL_NURSE.test(g);
      const measure = CP_GOAL_MEASURE.test(g.replace(CP_GOAL_DEADLINE, ''));
      const abstract = CP_GOAL_ABSTRACT.test(g) && !/\d/.test(g.replace(CP_GOAL_DEADLINE, ''));
      const change = g.length >= 6;

      const vagueVerb = CP_GOAL_VAGUE_VERB.test(g) && !CP_GOAL_CONCRETE_ACT.test(g);
      const msgs = [];
      if (unrealistic) msgs.push(`「${(g.match(CP_GOAL_UNREALISTIC) || [''])[0]}」は、実習中に評価しにくい期限です。実習の日数で評価できる期限（例：次の評価日までに、実習最終日までに、退院までに）に直します`);
      if (vagueDeadline) msgs.push(`「${(g.match(CP_GOAL_VAGUE_DEADLINE) || [''])[0]}」では、いつ評価するのかがわかりません。日付・術後〇日目・退院までに、のように期限をはっきり書きます`);
      if (vagueVerb) msgs.push(`「${(g.match(CP_GOAL_VAGUE_VERB) || [''])[0]}」だけでは、できたかどうかを見て判断できません。「自分の言葉で〇〇を説明できる」「看護師の前で〇〇を実演できる」のように、観察できる行動で書きます`);
      if (abstract || (!deadline && !measure)) msgs.push('目標が抽象的です。いつまでに・どの程度まで改善するかを設定してみてください');
      if (!deadline && !vagueDeadline && !unrealistic) msgs.push('「いつまでに」がありません（例：次の評価日までに、実習最終日までに、退院までに）');
      if (nurse) msgs.push('看護師がすることの書き方になっています。目標は「患者が」どうなるかで書きます（看護師がすることはTPへ）');
      if ((!measure || abstract) && !vagueVerb) msgs.push('何をもって達成と判断するかがわかりません（例：NRS3以下、SpO2 95%以上、トイレまで歩ける、自分の言葉で説明できる）');
      return { empty: false, deadline, subject: !nurse, change, measure: measure && !abstract && !vagueVerb, abstract: abstract || vagueVerb, msgs };
    }

    const CP_TP_SPECIFIC = /\d|時|毎|ごと|前|後|まで|ように|方法|回|分|枕|クッション|側臥位|ファーラー|座位|〜|から|ずつ|一緒|見守|介助|声をかけ|確認し|調整|使い|使って/;

    const CP_TP_OBS = /(?:状況|状態|様子|程度|有無|変化|症状|反応|経過|値|量)(?:を|の)?(?:把握|観察|確認|測定|チェック)(?:する|します)?。?$|(?:を|の)(?:把握|観察|モニタリング|モニター|チェック)(?:する|します)?。?$/;
    function cpObservationLines(lines) { return (lines || []).filter(l => CP_TP_OBS.test(String(l).normalize('NFKC').trim())); }
    const CP_EP_VAGUE = /(?:方法|対応|注意点|必要性|重要性|内容|こと|仕方)(?:を|について)?(?:伝える|説明する|指導する|話す|教える)。?$/;
    // v.272: 記録で使う言葉への整え（生成した計画の文末・依頼表現）。「〜してもらう」「言ってもらう」など本人に頼む形を、観察・確認・促しの形にする。手入力の文は変えない。
    const CP_VERB_DICT = { 'やっ': 'やる', 'し': 'する', '見': '見る', '押し': '押す', '行っ': '行う', '使っ': '使う', '試し': '試す', '書い': '書く', '測っ': '測る', '練習し': '練習する', '実演し': '実演する', '実施し': '実施する' };
    const CP_TE_DICT = { 'やっ': 'やる', '行っ': '行う', '使っ': '使う', '試し': '試す', '見': '見る', '押し': '押す', '書い': '書く', '測っ': '測る', '持っ': '持つ', '飲ん': '飲む', '取っ': '取る', '着け': '着ける', '付け': '付ける', '話し': '話す', '伝え': '伝える', '選ん': '選ぶ', '考え': '考える', '呼ん': '呼ぶ', '摂っ': '摂る', '頼ん': '頼む', '休ん': '休む' };
    function cpPolishLine(line) {
      let t = String(line == null ? '' : line);
      if (!/もらっ?[いうえて]|もらって|もらい/.test(t)) return t;
      t = t.replace(/(?:自分の|本人の|ご自身の)言葉で(?:言って|説明して|話して|言い返して)もらう/g, '自分の言葉で説明できるか確認する')
        .replace(/(?:自分の|本人の|ご自身の)言葉で(?:言って|説明して|話して|言い返して)もらい/g, '自分の言葉での説明を確認し')
        .replace(/(?:自分の|本人の)言葉で言い返してもらって/g, '自分の言葉での説明を確認して')
        .replace(/言い返してもらい/g, '自分の言葉での説明を確認し')
        .replace(/実際に([^、。」]{0,12}?)(やっ|し|見|押し|行っ|使っ|試し)てもらって確認する/g, (m, a, v) => `実際に${a}${CP_VERB_DICT[v] || v + 'る'}場面で確認する`)
        .replace(/(実演|実施|練習|復唱)してもらい/g, '$1の場面を設け')
        .replace(/(実演|実施|練習)してもらう/g, '$1する場面を設ける')
        .replace(/患者自身に(実施|実演|練習)してもらい/g, '患者自身が$1する場面を設け')
        .replace(/(答え|伝え|示し|話し)てもらって確認する/g, '$1られるか確認する')
        .replace(/言ってもらって確認する/g, '言葉にして伝えられるか確認する')
        .replace(/言ってもらう/g, '言葉にして伝えられるか確認する')
        .replace(/呼び方を言ってもらって確認する/g, '呼び方を確認する')
        .replace(/(やっ|行っ|使っ|試し|見|押し|書い|測っ|持っ|飲ん|取っ|着け|付け|話し|伝え|選ん|考え|呼ん|摂っ|頼ん|休ん)[てで]もらっ?(い|う|て)/g, (m, v, e) => `${CP_TE_DICT[v] || v}よう促${e === 'う' ? 'す' : e === 'い' ? 'し' : 'して'}`)
        .replace(/([ぁ-んァ-ヶ一-龥ー]{1,10})してもらい/g, '$1するよう促し')
        .replace(/([ぁ-んァ-ヶ一-龥ー]{1,10})してもらう/g, '$1するよう促す')
        .replace(/([ぁ-んァ-ヶ一-龥ー]{1,10})してもらって/g, '$1するよう促して');
      return t;
    }
    const cpPolishList = list => Array.isArray(list) ? list.map(cpPolishLine) : list;
    function cpPolishModel(m) { if (!m) return m; const o = { ...m }; ['op', 'tp', 'ep'].forEach(k => { if (o[k]) o[k] = cpPolishList(o[k]); }); ['goalLong', 'goalShort'].forEach(k => { if (o[k]) o[k] = cpPolishLine(o[k]); }); return o; }
    const CP_EP_CHECK = /復唱|説明してもら|説明できる|説明を確認|説明できるか|伝えられるか|場面で確認|場面を設け|実演|デモ|やってもら|言ってもら|話してもら|理解(?:度|を確認)|確認する|確認し|質問|チェックリスト|テスト|ティーチバック/;
    function cpVagueLines(lines) {
      return (lines || []).filter(l => { const t = String(l).normalize('NFKC'); return t.length < 16 && !CP_TP_SPECIFIC.test(t); });
    }

    function cpMapProblemFor(cp, plan) {
      const map = typeof normalizeRelationMap === 'function' && cp && cp.relationMap ? normalizeRelationMap(cp.relationMap) : null;
      if (!map || !map.nodes) return null;
      const probs = map.nodes.filter(n => n.type === 'nursing_problem');
      const key = s => String(s || '').normalize('NFKC').replace(/[\s（）()]/g, '');
      const dom = cpDomainOf(plan);
      const node = probs.find(n => key(n.label) === key(plan.problem))
        || probs.find(n => key(n.label).includes(key(plan.problem)) || key(plan.problem).includes(key(n.label)))
        || (dom && probs.find(n => cpDomainOf({ problem: n.label }) === dom));
      if (!node) return null;
      return { node, evidence: cpMapEvidence(map, node) };
    }
    function cpMapEvidence(map, node) {
      const seen = new Set(typeof findRelationEvidence === 'function' ? findRelationEvidence(map, node.id).nodeIds : [node.id]);
      const stack = [node.id];
      while (stack.length) {
        const id = stack.pop();
        map.edges.forEach(e => { if (e.target === id && !['contradicts', 'related_to', 'preceded_by', 'managed_by', 'addresses'].includes(e.relation) && !seen.has(e.source)) { seen.add(e.source); stack.push(e.source); } });
      }

      const dz = new Set();
      const dstack = map.nodes.filter(n => n.type === 'disease').map(n => n.id);
      dstack.forEach(id => dz.add(id));
      while (dstack.length) { const id = dstack.pop(); map.edges.forEach(e => { if (e.target === id && !dz.has(e.source)) { dz.add(e.source); dstack.push(e.source); } }); }
      return map.nodes.filter(n => seen.has(n.id) && n.id !== node.id && !dz.has(n.id) && n.observed !== false && n.source !== 'knowledge'
        && !/^治療[:：]/.test(String(n.label)) && !map.nodes.some(d => d.type === 'disease' && String(d.label).slice(0, 10) === String(n.label).slice(0, 10)) && ['symptom', 'lab', 'vital', 'medication', 'assessment', 'patient_fact'].includes(n.type)).map(n => { const t = String(n.label); return /^[（(].*[)）]$/.test(t) ? t.slice(1, -1) : t; }).slice(0, 8);
    }

    function cpEvidenceKeys(evidence) {
      const keys = new Set();
      (evidence || []).forEach(t => {
        const s = String(t).normalize('NFKC');
        [['NRS', /NRS/], ['SpO2', /SpO2/], ['WBC', /WBC/], ['CRP', /CRP/], ['体温', /体温|℃/], ['血糖', /血糖|HbA1c/], ['Alb', /Alb/], ['体重', /体重/], ['浮腫', /浮腫|むくみ/],
          ['痰', /痰/], ['発赤', /発赤/], ['排便', /排便|便/], ['排ガス', /排ガス/], ['腹部膨満', /膨満/], ['むせ', /むせ/], ['麻痺', /麻痺|MMT/], ['睡眠', /眠/], ['Dダイマー', /ダイマー/], ['PT-INR', /INR/]]
          .forEach(([k, re]) => { if (re.test(s)) keys.add(k); });
      });
      return [...keys];
    }

    function reviewCarePlan(cp, plan) {
      const p = normalizeCarePlan({ ...plan });
      const dom = cpDomainOf(p);
      const ctx = cpRecordContext(cp);
      const goal = p.goalShort || p.goalLong;
      const body = [p.goalShort, p.goalLong, ...p.op, ...p.tp, ...p.ep].join('\n').normalize('NFKC');
      const opText = p.op.join('\n').normalize('NFKC');
      const out = [];
      const push = (key, msgs, { level, ...extra } = {}) => out.push({ key, label: CP_REVIEW_ITEMS.find(i => i.key === key).label, level: msgs.length ? (level || 'warn') : 'ok', msgs, ...extra });

      const fit = [];
      if (!p.problem.trim()) fit.push('看護問題が書かれていません');
      else if (!dom) fit.push('看護問題の種類を読み取れませんでした（計画の内容が看護問題に合っているか、自分で確かめてください）');
      else if (body && !dom.words.test(body)) fit.push(`「${p.problem}」の計画ですが、目標・OP・TP・EPに、この問題に関係する言葉（${String(dom.words.source).split('|').slice(0, 4).join('・')}など）が見当たりません`);
      push('fit', fit, { level: !dom && p.problem.trim() ? 'info' : 'warn' });

      const gc = cpGoalCheck(goal);
      const goalExample = dom && dom.goal ? dom.goal(ctx) : '';
      const goalMsgs = [...gc.msgs];
      if (!String(p.goalLong || '').trim()) goalMsgs.push('長期目標が空欄です。退院時・退院後にどうなっていてほしいか（期限つき）を書き、短期目標はそこへ向かう途中の段階にします');
      const inline = carePlanInlineNotes(cp, p);
      goalMsgs.push(...inline.goal);
      push('goal', goalMsgs, { goal: gc, example: goalMsgs.length ? goalExample : '' });

      const opMsgs = [], add = [];
      if (!p.op.length) opMsgs.push('OP（観察計画）がまだありません');
      if (dom && dom.op) {
        const miss = dom.op.filter(([, re]) => !re.test(opText)).map(([l]) => l);
        if (miss.length) { opMsgs.push(`${p.problem || 'この'}の計画ですが、OPに「${miss.join('」「')}」が不足していないか確認してください`); add.push(...miss); }
      }
      const vagueVital = p.op.filter(l => /^(?:バイタル(?:サイン)?(?:を|の)?(?:観察|測定|確認)(?:する)?|全身状態(?:を|の)?観察(?:する)?)$/.test(String(l).normalize('NFKC').replace(/[。\s]/g, '')));
      if (vagueVital.length) opMsgs.push(`「${vagueVital[0]}」だけでは、何を何のために見るのかがわかりません。見る値と、どうなったら報告するか（例：体温38℃以上・SpO2 93%以下で報告）を書いてみましょう`);
      opMsgs.push(...inline.op);
      push('op', opMsgs, { add });

      const tpMsgs = [];
      if (!p.tp.length) tpMsgs.push('TP（援助計画）がまだありません');
      cpVagueLines(p.tp).forEach(l => tpMsgs.push(`「${l}」：いつ・どのように・どのくらい行うかを書いてみましょう（例：${/体位/.test(l) ? '創部を圧迫しないよう、枕を使って膝を軽く曲げた側臥位にする。2時間ごとに体位を変える' : /清拭|清潔/.test(l) ? '午前中の鎮痛薬が効いている時間に、背部・下肢の清拭を介助する' : /歩行|離床|リハビリ/.test(l) ? '鎮痛薬を使って30分後に、看護師が付き添って病棟の廊下を1往復歩く' : '誰が・いつ・何を使って・どこまで行うか'}）`));
      const obsTp = cpObservationLines(p.tp);
      obsTp.forEach(l => tpMsgs.push(`「${l}」は観察・把握なので、TPではなくOP（観察計画）に書きます。TPには、看護師が実施する援助（例：一緒に手技を行う、体位を整える、介助する）を書きます`));
      push('tp', tpMsgs, { moveToOp: obsTp });

      const epMsgs = [];
      if (!p.ep.length) epMsgs.push('EP（教育計画）がまだありません。患者・家族に何を伝え、何ができるようになってほしいかを書いてみましょう');
      p.ep.filter(l => /説明する|指導する|伝える/.test(l) && String(l).length < 14).forEach(l => epMsgs.push(`「${l}」：何を説明するのか（内容）を書いてみましょう`));
      if (dom && dom.key === 'pain' && p.ep.length && !/我慢|伝え|知らせ|ナースコール/.test(p.ep.join(''))) epMsgs.push('痛みを我慢せずに伝えてよいこと（伝え方）がEPに入っているか確認してください');
      if (dom && ['fall', 'bleed', 'glu'].includes(dom.key) && p.ep.length && !/ナースコール|伝え|知らせ|呼/.test(p.ep.join(''))) epMsgs.push('危ないとき・症状が出たときに、看護師をどう呼ぶか（伝えるか）がEPに入っているか確認してください');
      p.ep.filter(l => CP_EP_VAGUE.test(String(l).normalize('NFKC').trim()) && String(l).length < 24 && !/[：:（(、]/.test(l)).forEach(l => epMsgs.push(`「${l}」：何を説明するのか（具体的な内容。例：症状・そのときの行動・連絡の仕方）と、理解をどう確認するか（自分の言葉で説明してもらう・実演してもらう）まで書いてみましょう`));
      if (p.ep.length && !CP_EP_CHECK.test(p.ep.join('\n').normalize('NFKC'))) epMsgs.push('理解をどう確認するか（例：自分の言葉で説明してもらう、実演してもらう、パンフレットを見ながら質問を聞く）がEPに入っていません');
      push('ep', epMsgs);

      const indMsgs = [];
      const specific = [/\d/, /創部|仙骨部|下肢|右|左/, ctx.stoma ? /ストーマ|パウチ/ : null, /「[^」]+」/].filter(Boolean);
      const own = (typeof findDrugsInText === 'function' ? findDrugsInText(ctx.text).map(x => x.drug && x.drug.name).filter(Boolean) : []).filter(nm => body.includes(nm));
      if (body.trim() && !own.length && !specific.some(re => re.test(body))) indMsgs.push('この患者の記録にある値・言葉・治療（NRSの値、部位、使っている薬、本人の言葉など）が計画に入っていません。どの患者にも当てはまる計画になっていないか確認してください');
      push('individual', indMsgs);

      const mp = cpMapProblemFor(cp, p);
      const evidence = (p.evidence && p.evidence.length ? p.evidence : (mp ? mp.evidence : []));
      const evMsgs = [];
      if (!evidence.length) push('evidence', ['関連図にこの看護問題が無いため、根拠データと照らし合わせられません（関連図を作るか、根拠を自分で確かめてください）'], { level: 'info' });
      else {
        const keys = cpEvidenceKeys(evidence).filter(k => !new RegExp(k === '体温' ? '体温|℃|熱' : k === '排便' ? '排便|便' : k.replace(/[-]/g, '.?'), 'i').test(body));
        if (keys.length) evMsgs.push(`根拠データの「${keys.join('」「')}」が、目標・OPで見る値になっていません（根拠になった値の変化を追えるようにしましょう）`);

        const goalNrs = [...String(goal || '').normalize('NFKC').matchAll(/NRS\s*(\d+)/g)].map(m => Number(m[1])).pop();
        if (dom && dom.key === 'pain' && ctx.nrs != null && goalNrs != null && goalNrs >= ctx.nrs) evMsgs.push(`目標のNRSが、今の記録（NRS${ctx.nrs}）より下がっていません`);
        evMsgs.push(...inline.evidence);
        push('evidence', evMsgs, { evidence });
      }
      const kn = cpKnowledgeSuggestions({ ...p, evidence }, cp);
      if (kn.length) push('knowledge', kn.map(k => k.msg), { level: 'info', knowledge: kn });
      const hr = cpHighRiskCombos([p.problem, ...(Array.isArray(evidence) ? evidence : [evidence]), p.note, ...(p.op || []), ...(p.tp || [])].join('\n'));
      if (hr.length) push('knowledge', hr.map(h => h.msg), { level: 'info', highRisk: hr });
      return { domain: dom ? dom.key : null, items: out, goalExample, evidence, model: cpModelFor(p, { ...ctx, cp }) };
    }
    // Review notes shown next to the plan text (never rewrites the user's wording).
    // 看護計画と充足判定の連動（一般条件）: 計画の根拠カードが属するニーズ（最も多いもの）の充足判定を見て、判定と計画が食い違うときだけ知らせる。
    // 判定が「充足」＝いまも必要かの確認、「情報不足」＝先に不足情報の確認、「未充足」で未充足の根拠が計画の根拠に入っていない＝入れる候補。
    const cpSufMemo = { key: '', res: null };
    function cpSufficiencyNote(cp, plan) {
      try {
        const ids = new Set((plan.evidenceIds || []).map(String));
        if (!ids.size || typeof judgeSufficiencyByRules !== 'function') return '';
        const count = {};
        (cp.items || []).filter(i => i && !i.deleted && ids.has(String(i.id))).forEach(i => (i.hendersonIds || []).forEach(h => { count[h] = (count[h] || 0) + 1; }));
        const top = Object.keys(count).sort((x, y) => count[y] - count[x])[0];
        if (!top) return '';
        const key = JSON.stringify((cp.items || []).map(i => [i && i.id, i && i.text, i && i.hendersonIds, i && i.timestamp, i && i.deleted]));
        if (cpSufMemo.key !== key) { cpSufMemo.key = key; cpSufMemo.res = judgeSufficiencyByRules(cp); }
        const v = ((cpSufMemo.res || {})[top] || {}).all || {};
        const need = (HENDERSON_NEEDS.find(n => String(n.id) === String(top)) || {}).name || `欲求${top}`;
        const dom = typeof cpDomainOf === 'function' ? cpDomainOf(plan) : null;
        const risk = typeof cpIsRisk === 'function' && cpIsRisk(plan);
        // 予防の計画（リスク状態）は、いま充足していても必要なので「充足」は知らせない。未充足の根拠は、この計画の領域に関係するカードだけを挙げる。
        if (v.verdict === 'met') return risk ? '' : `この計画の根拠は主に「${need}」のカードです。充足判定では「充足」なので、いまも必要な計画か、根拠の日時（最新の状態）を確認してください`;
        if (v.verdict === 'unknown') return `この計画の根拠は主に「${need}」のカードです。充足判定は「情報不足」なので、計画の前に不足している情報の確認が必要か見てください`;
        if (v.verdict === 'unmet') { const byId = {}; (cp.items || []).forEach(i => { byId[String(i.id)] = i; });
          const miss = (v.evidence || []).map(String).filter(id => !ids.has(id) && dom && dom.words && byId[id] && dom.words.test(String(byId[id].text || ''))); if (miss.length) return `充足判定の「${need}」の未充足の根拠カード（${miss.slice(0, 3).join('・')}）が、この計画の根拠に入っていません`; }
      } catch (e) { /* 連動の通知は補助。失敗しても計画の表示は止めない */ }
      return '';
    }
    function carePlanInlineNotes(cp, plan) {
      const p = normalizeCarePlan({ ...plan });
      const t = cpEvidenceTexts(cp);
      const norm = a => (a || []).map(x => cpNorm(x));
      const out = { goal: [], op: [], evidence: [] };
      const evLines = norm(p.evidence);
      const planLines = [...norm(p.op), ...norm(p.tp), ...norm(p.ep)];
      const dom = cpDomainOf(p);
      const key = dom ? dom.key : '';
      { const sn = cpSufficiencyNote(cp, p); if (sn) out.evidence.push(sn); }
      if (key === 'inf') {
        const bad = [...evLines, ...planLines].filter(l => /(?:血管内|ライン|ルート|点滴|硬膜外)[^\n]{0,24}(?:HCV|HBV|抗体|梅毒|感染症)|(?:HCV|HBV|抗体|梅毒)[^\n]{0,24}(?:血管内|ライン|ルート)/.test(l));
        if (bad.length) out.evidence.push(`「${bad[0].slice(0, 36)}」：感染症検査（HCV・HBVなど）の結果は、ラインの感染リスクの根拠ではありません。A・Vライン、末梢静脈ライン、硬膜外チューブ、膀胱留置カテーテルなど、実際の挿入物の記録に置き換えてください`);
        const wc = planLines.filter(l => /WBC|白血球|CRP/.test(l));
        if (wc.length > 1) out.op.push('WBC・CRPの観察が複数の項目に分かれています。1つのOPにまとめられます');
      }
      if (key === 'act') {
        const bad = [...evLines, ...planLines].filter(l => /済ませる|外食|朝食|昼食|夕食|食事|間食/.test(l) && !/ADL|歩行|移動|離床|活動|体動|テニス|自立/.test(l));
        if (bad.length) out.evidence.push(`「${bad[0].slice(0, 36)}」は食事の記録で、ADL・活動の根拠ではありません。術前の「ADLすべて自立」「週末にテニス」と、術後の「自主的な体動なし」などを比べて使ってください`);
      }
      if (/胃管/.test(planLines.join('\n')) && /胃管[^\n]{0,24}抜去|抜去[^\n]{0,12}胃管/.test(t.all)) out.op.push('記録では胃管は退室時に抜去されています。胃管排液の観察が、いまの計画に残っていないか確認してください');
      if (/予定術式/.test(evLines.join('\n')) && /実施|腹腔鏡下[^\n]{0,30}実施|術式名/.test(t.all)) out.evidence.push('「予定術式」より、手術当日の実施術式（術式名）を優先して根拠にしてください');
      const goals = [p.goalShort, p.goalLong].filter(Boolean).map(cpNorm);
      goals.forEach(g => {
        if (/SpO2\s*\d{2}\s*%/i.test(g) && !/酸素|室内気|RA|L\s*\/\s*分|経鼻/.test(g)) out.goal.push('SpO2の目標に、酸素の投与条件（酸素○L/分で、または室内気で）が書かれていません。酸素投与中の値と室内気の値は分けて評価します');
        if (/(?:異常|症状)[^。\n]{0,6}(?:時|とき)[^。\n]{0,10}(?:対応できる|対処できる|対応する)/.test(g)) out.goal.push('「異常時に対応できる」は援助する側の行動です。患者が症状を伝えられる・伝えた内容に看護師が対応する、の2つに分けて書いてください');
        if (/\d+\s*日後/.test(g) && !/術後|入院|開始|から|起点/.test(g)) out.goal.push('「○日後」の起点（術後何日目から・計画開始日から）が書かれていません');
        if (/必要量|見込み以上|十分/.test(g) && !/\d/.test(g)) out.goal.push('「必要量」「見込み以上」は判断の基準が曖昧です。数値の目標は医師・栄養士に確認して設定してください（資料にない数値は補いません）');
        if (key === 'pain' && /NRS\s*[3-9]\s*以下/.test(g) && /NRS\s*[0-3]\b/.test(t.now) && !/安静時|体動時|動作時|起き上がり|深呼吸/.test(g)) out.goal.push('現在すでにNRSが低いため、「NRS以下」だけでは改善を捉えにくいです。安静時と体動時を分け、深呼吸・起き上がりなど実施したい動作ができたかも目標に入れてください');
      });
      // 教科書の補足資料から一般化した確認メモ（計画の文面は書き換えない）
      const allPlan = planLines.join('\n') + '\n' + goals.join('\n');
      if (/180\s*\/\s*105/.test(allPlan) && /脳梗塞|脳塞栓|脳卒中/.test(t.all + allPlan)) out.goal.push('血圧「180/105mmHg以下」は再灌流治療直後の急性期の管理目標です。3日目以降は一律の目標ではなく、医師が設定した個別の目標に従い、急な上げ下げを避ける視点で書いてください');
      if (/知識不足/.test(p.problem || '') && /飲み忘れ|服薬(?:でき|を)?(?:て)?いな|内服(?:を)?(?:中断|中止)/.test(t.all)) out.evidence.push('服薬の飲み忘れがある場合は「知識不足」と決めつけず、いつ・どんな場面（多忙・外出など）で忘れたかを確認し、生活に合う服薬の仕組みづくりまで計画に含めてください');
      if (/失語/.test(allPlan) && /構音障害/.test(t.all) && !/失語|呼称|復唱|言語理解/.test(t.all)) out.op.push('記録は「構音障害」で、失語の評価（言葉の理解・呼称・復唱）は見当たりません。失語と構音障害は別のもので、失語の評価が未記載なら確認が必要と書いてください');
      if (/嚥下|誤嚥/.test(allPlan) === false && /自力摂取|自分で食べ/.test(t.all) && /脳梗塞|脳出血|脳卒中/.test(t.all) && !/嚥下|むせ/.test(allPlan)) out.op.push('脳卒中では「自分で食べられる」ことが嚥下の安全を意味しません。嚥下スクリーニング・むせ・湿性嗄声の観察が計画に見当たりません');
      if (/体液量過剰/.test(p.problem || '') && !/体重|浮腫|尿量|肺音|呼吸困難/.test(t.all)) out.evidence.push('体液量過剰の根拠になる体重・浮腫・尿量・肺音・呼吸困難の記録が見当たりません。評価が必要な「リスク」として書くか、先にそれらのデータを集めてください');
      if (/eGFR|腎機能/.test(allPlan) && /透析|腹膜透析|PD/.test(allPlan) && /eGFR\s*[0-9.]+[^\n]{0,12}(?:だから|のため|ので)[^\n]{0,10}透析/.test(allPlan)) out.evidence.push('透析の開始は、eGFRの値だけでなく症状・体液量・検査値の異常・栄養・本人の希望を合わせて判断します。根拠にそれらを加えてください');
      if (key === 'drugAE' && !/呼吸困難|息切れ|咳|発熱|間質性/.test(allPlan)) out.op.push('分子標的薬などの副作用では、頻度が低くても重い間質性肺疾患を見逃さないため、新しい息切れ・乾いた咳・発熱・SpO2の低下の観察と、出たらすぐ連絡する指導が必要です');
      if (key === 'drugAE' && /副作用|症状/.test(allPlan) && !/自分の言葉|説明できる|連絡|相談/.test(allPlan)) out.goal.push('副作用の目標は「ゼロにする」ではなく、患者が重くなる前に症状に気づき、自己判断で休薬せず連絡・相談できること（自分の言葉で説明できる）にしてください');
      if (key === 'pd' && !/混濁|腹膜炎/.test(allPlan)) out.op.push('腹膜透析では、排液の混濁や腹痛は腹膜炎を疑う最優先のサインです。排液の色・透明度の観察と、「濁ったら次の受診まで待たず施設へ連絡する」指導が計画に見当たりません');
      if (key === 'pd' && /接続|バッグ交換|無菌/.test(allPlan) && !/汚染|触れ|外れ|漏れ/.test(allPlan)) out.op.push('接続部に触れた・外れた・漏れたなど汚染が疑われるときの対応（操作を続けず施設へ連絡）が計画（教育）に見当たりません');
      if (key === 'renal' && !/尿蛋白|アルブミン|ACR|蛋白尿/.test(allPlan)) out.op.push('腎機能は、Cr・eGFRだけでなく尿蛋白（アルブミン尿）とその経過も合わせて観察します');
      if (key === 'renal' && /血圧/.test(allPlan) && !/家庭血圧|起立|ふらつ|K|カリウム/.test(allPlan)) out.op.push('CKDの血圧は、数値だけでなく家庭血圧、立ちくらみ・転倒、体重・浮腫、K値、服薬状況（ACE阻害薬・ARBなど）も一緒に見ます');
      if (/血圧|降圧/.test(allPlan) === false && key === 'perfusion') out.op.push('血圧・脈拍（不整脈の有無）の観察が計画に見当たりません');
      return out;
    }
    function carePlanInlineNotesHtml(cp, p) {
      let n;
      try { n = carePlanInlineNotes(cp, p); } catch (e) { return ''; }
      const block = (label, list) => list.length ? `<div class="cp-inline"><b>${label}</b><ul>${list.map(m => `<li>${escapeHtml(m)}</li>`).join('')}</ul></div>` : '';
      const html = block('目標への見直し点', n.goal) + block('根拠への見直し点', n.evidence) + block('観察計画への見直し点', n.op);
      return html ? `<div class="cp-inline-notes" role="note"><span class="my-asm-label"><i class="fa-solid fa-lightbulb"></i> 文章はそのままです。見直す点だけ添えています</span>${html}</div>` : '';
    }
    function cpReviewCount(review) { return review.items.filter(i => i.level === 'warn').length; }

    // ==========================================================================

    // ==========================================================================
    const CP_RISK_RE = /リスク|可能性|おそれ|危険/;
    function cpNorm(t) { return String(t || '').normalize('NFKC'); }
    function cpIsRisk(plan) { return CP_RISK_RE.test(cpNorm(plan && plan.problem)); }

    const CP_SUBTYPES = {
      resp: [[/気道浄化|排痰|喀痰/, 'clear'], [/ガス交換|換気/, 'gas'], [/合併症|無気肺|肺炎|呼吸器/, 'comp']],
      pain: [[/慢性/, 'chronic']], nutr: [[/過剰/, 'over']], inf: [[/創|手術部位|SSI/, 'wound'], [/尿路|カテーテル/, 'uti']], anx: [[/死/, 'death']]
    };
    // v.273: 自動作成した計画の生成版。文の作り方を変えたときに上げると、古い版の自動作成分だけが次に開いたとき新しい内容へ更新される（手で書いた・直した計画は対象外）。
    const CP_GEN_VERSION = 2;
    // 自動作成のまま利用者が手を入れていない計画（看護問題の名前を打ち直した計画、目標・OP/TP/EPを編集した計画は含まない）。
    function cpIsAutoPlan(p) {
      return !!p && !p.deleted && ['rules', 'map', 'import', 'ai'].includes(p.source) && !p.userEdited && !p.problemUserSet;
    }
    function cpPlanSnapshot(p) {
      return { at: new Date().toISOString(), fromVersion: Number(p.genVersion) || 0, problem: p.problem, goalLong: p.goalLong, goalShort: p.goalShort, op: [...(p.op || [])], tp: [...(p.tp || [])], ep: [...(p.ep || [])], relatedNeeds: [...(p.relatedNeeds || [])], evidence: [...(p.evidence || [])] };
    }
    // 古い版で作られた（または関連図の看護問題と名前が変わった）自動作成の計画を、関連図の看護問題に合わせて作り直す。
    // 実施・評価の記録がある計画は触らない。更新前の内容は計画に残す。途中で失敗したら更新前に戻す。同じ処理を繰り返しても何も増えない。
    function cpUpdateStalePlans(cp, map) {
      const nodes = map ? map.nodes.filter(n => n.type === 'nursing_problem') : [];
      const flat = t => String(t || '').normalize('NFKC').replace(/[\s()（）]/g, '');
      const claimed = new Set();
      let updated = 0, kept = 0;
      carePlanList(cp).forEach(p => {
        if (!cpIsAutoPlan(p)) return;
        const key = cpPlanKey(p);
        const node = nodes.find(n => !claimed.has(n.id) && cpPlanKey({ problem: String(n.label).replace(/（候補）$/, '').trim() }) === key);
        if (node) claimed.add(node.id);
        const newName = node ? String(node.label).replace(/（候補）$/, '').trim() : '';
        const renamed = !!newName && flat(newName) !== flat(p.problem);
        const stale = (Number(p.genVersion) || 0) < CP_GEN_VERSION;
        if (!renamed && !stale) { if (node && p.mapNodeId !== node.id) p.mapNodeId = node.id; return; }
        if ((p.records || []).length) { kept++; return; }
        const before = cpPlanSnapshot(p), saved = { problem: p.problem, mapNodeId: p.mapNodeId, genVersion: p.genVersion, genKey: p.genKey, status: p.status, reasonNeeded: p.reasonNeeded, userEdited: p.userEdited };
        try {
          if (renamed) p.problem = newName;
          if (node) p.mapNodeId = node.id;
          regenerateCarePlanSections(cp, p);
          p.regenBackups = [...(Array.isArray(p.regenBackups) ? p.regenBackups : []), before].slice(-3);
          p.reasonNeeded = true;
          updated++;
        } catch (err) {
          console.warn('Care plan update failed; restored:', err);
          Object.assign(p, saved, { goalLong: before.goalLong, goalShort: before.goalShort, op: before.op, tp: before.tp, ep: before.ep });
        }
      });
      return { updated, kept };
    }
    function cpPlanKey(plan) {
      const head = cpNorm(plan && plan.problem);
      const dom = cpDomainOf(plan);
      const risk = cpIsRisk(plan) ? 'R' : 'A';
      if (dom) {
        const sub = ((CP_SUBTYPES[dom.key] || []).find(([re]) => re.test(head)) || [null, ''])[1];
        return `${dom.key}${sub ? '.' + sub : ''}:${risk}`;
      }
      return 'x:' + risk + ':' + head.replace(/[\s（）()]/g, '').replace(/に関連した|による|に伴う|リスク状態|（候補）/g, '');
    }

    function cpUnionLines(a, b) {
      const out = [...(a || [])];
      (b || []).forEach(l => { if (!out.some(x => cpNorm(x).replace(/\s/g, '') === cpNorm(l).replace(/\s/g, '') || cpSimilar(x, l))) out.push(l); });
      return out;
    }
    function mergeDuplicateCarePlans(cp, now = new Date().toISOString()) {
      const groups = new Map();
      carePlanList(cp).forEach(p => { const k = cpPlanKey(p); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); });
      let merged = 0;
      groups.forEach(g => {
        if (g.length < 2) return;
        g.sort((a, b) => (b.records.length - a.records.length) || ((Number(a.order) || 0) - (Number(b.order) || 0)));
        const keep = g[0];
        g.slice(1).forEach(d => {
          ['op', 'tp', 'ep', 'evidence'].forEach(f => { keep[f] = cpUnionLines(keep[f], d[f]); });
          keep.relatedNeeds = [...new Set([...(keep.relatedNeeds || []), ...(d.relatedNeeds || [])])];
          keep.reasons = [...(keep.reasons || []), ...(d.reasons || [])];
          keep.records = [...keep.records, ...d.records].sort((a, b) => String(a.at).localeCompare(String(b.at)));
          ['goalLong', 'goalShort', 'note'].forEach(f => { if (!String(keep[f] || '').trim() && String(d[f] || '').trim()) keep[f] = d[f]; });
          keep.mergedFrom = [...(keep.mergedFrom || []), d.id];
          cp.carePlans[d.id] = { id: d.id, deleted: true, updatedAt: now, problemKey: carePlanProblemKey(d.problem), canonKey: cpPlanKey(d), mergedInto: keep.id };
          merged++;
        });
        keep.updatedAt = now;
      });
      return merged;
    }

    function cpExplainDistinct(cp) {
      const list = carePlanList(cp);
      list.forEach(p => {
        const k = cpPlanKey(p).split(':')[0];
        const other = list.find(q => q.id !== p.id && cpPlanKey(q).split(':')[0] === k);
        if (other) p.distinct = `「${other.problem}」とは別の問題です：${cpIsRisk(p) ? 'こちらはまだ起きていない合併症の予防（リスク）' : 'こちらはすでに現れている問題への援助'}として分けています`;
        else delete p.distinct;
      });
    }

    const CP_EVID_RULES = [
      { key: 'resp', sub: 'clear', actual: /排痰困難|喀出(?:困難|不良|できな)|痰(?:が)?(?:貯留|絡|多量|粘稠|出せな)|副雑音(?!なし|は聴取されず|なく|を認めず|なし)|ラ音(?!なし)|咳(?:嗽)?(?:が)?弱|咳(?:が)?出せ|SpO2\s*(?:[0-8]\d|9[0-3])\s*%/, riskRe: /術後|全身麻酔|開腹|喫煙|COPD|創部痛|疼痛|臥床|安静|咳嗽|痰/, contra: /(?:自己)?喀出(?:良好|可能|できて|できている)|副雑音(?:なし|は聴取されず|なく)/, riskName: '術後呼吸器合併症リスク状態', why: '湿性咳嗽・痰の記載だけでは、気道浄化が非効果的とは言えません（咳の強さ・痰の貯留・呼吸音・酸素化の確認が必要）' },
      { key: 'resp', sub: 'gas', actual: /SpO2\s*(?:[0-8]\d|9[0-3])\s*%|酸素(?:投与|吸入)|PaO2|チアノーゼ|呼吸困難|頻呼吸|努力呼吸/, riskRe: /術後|全身麻酔|COPD|喫煙|肺/, contra: /SpO2\s*9[5-9]\s*%|SpO2\s*100\s*%/, riskName: '術後呼吸器合併症リスク状態', why: '酸素化の低下や呼吸困難などの所見がないため、ガス交換障害とは言えません' },
      { key: 'act', actual: /息切れ|動悸|労作時|易疲労|疲労感|倦怠感|(?:歩行|活動|離床|労作)(?:後|時|中)(?:に)?[^。\n]{0,10}(?:SpO2|脈拍|息切れ|めまい|ふらつ)|脈拍(?:が)?上昇/, riskRe: /安静|臥床|離床|術後|活動制限/, riskName: '廃用症候群リスク状態', why: '術後の床上安静（医学的な指示）だけでは、活動耐性の低下とは言えません（労作時の症状・バイタルの変化など、実際の耐性低下の所見が必要）。安静度の指示による制限と、身体の活動耐性の低下は分けて考えます' },
      { key: 'nutr', actual: /摂取量(?:が)?(?:低下|減少|少な|[0-4]\s*割)|(?:食事|食べ)(?:が)?(?:とれ|摂れ|食べられ)(?:ない|ず)|食欲(?:不振|低下)|体重(?:が)?(?:減少|減った)|BMI\s*(?:1[0-7]|18\.[0-4])|摂取不足|[0-4]\s*割(?:摂取|程度)/, riskRe: /絶飲食|絶食|禁食|NPO|術後|摂取制限/, riskName: '栄養摂取量不足リスク状態', why: '絶飲食（医学的な指示）やAlb低下だけでは、栄養摂取量不足や低栄養状態とは言えません（実際の摂取量・体重の変化などの確認が必要）' },
      { key: 'ileus', actual: /腹部膨満(?:が|あり|著明|強)|嘔吐(?:あり|を認|\d+\s*回)|排ガス(?:なし|停止|無し|なく)|腸蠕動(?:音)?(?:低下|減弱|消失)|イレウス(?:と診断|を発症)/, riskRe: /術後|開腹|腹部手術|麻薬|オピオイド|絶飲食|消化管/, riskName: '消化管運動機能障害リスク状態', why: '腹部膨満・嘔吐・排ガス停止などの所見がないため、消化管運動機能障害（イレウス）が起きているとは言えません' },
      { key: 'inf', actual: /発熱|熱発|3[7-9](?:\.\d)?\s*℃|創部(?:の)?(?:発赤|腫脹|熱感|滲出|膿|排膿)|排膿|膿性|尿(?:の)?混濁|感染徴候(?:あり|を認|が見られ)/, riskRe: /創|ドレーン|カテーテル|バルーン|膀胱留置|点滴|ルート|刺入|術後|糖尿病/, riskName: '感染リスク状態', why: 'WBC・CRPの上昇だけでは感染とは言えません（術後の炎症反応との区別のため、発熱・創部所見・排液・検査値の推移を合わせて評価します）' },
      { key: 'pain', actual: /痛|NRS|疼痛|苦痛表情|顔をしかめ/, riskRe: /術後|創/, riskName: '', why: '痛みの訴え・NRSなどの記録が見当たりません' },
      { key: 'anx', actual: /不安|心配|緊張|恐怖|眠れ|落ち着かな/, riskRe: /術後|手術|入院/, riskName: '', why: '不安を示す言動・訴えの記録が見当たりません' }
    ];

    function cpEvidenceTexts(cp) {
      const items = ((cp && cp.items) || []).filter(i => i && !i.deleted && !i.aiSuggested && !i.diseaseGeneral && i.text && i.type !== 'unnecessary');
      const all = [String((cp && cp.sourceText) || ''), ...items.map(i => i.text)].join('\n');
      const now = items.length ? items.filter(i => i.admissionPhase !== 'preadmission' && i.assessmentColumn !== 'preadmission' && !(Object.values(i.assessmentCols || {}).length && Object.values(i.assessmentCols).every(c => c === 'preadmission')) && !/^入院前/.test(String(i.timestamp || ''))).map(i => i.text).join('\n') : all;
      return { all: cpNorm(all), now: cpNorm(now) }; // No fallback from historical-only cards into the current period.
    }
    function cpEvidenceNotes(rule, t) {
      const msgs = [];
      if (rule.key === 'resp') {
        const found = [[/浅/, '浅い呼吸'], [/酸素\s*\d+\s*L|酸素(?:投与|吸入)/, '酸素投与'], [/湿性咳嗽/, '湿性咳嗽'], [/FEV1?\.?0?%?|1秒率/, '1秒率'], [/頻呼吸|呼吸困難/, '呼吸困難・頻呼吸']].filter(([re]) => re.test(t.now)).map(([, n]) => n);
        if (found.length) msgs.push(`呼吸の所見（${found.join('・')}）があるため、呼吸状態のさらなるアセスメント（咳の強さ・痰の喀出・呼吸音・SpO2）が必要です。肺炎・無気肺・気道浄化の障害と確定するものではありません（疑い・リスクとして扱います）`);
        if (/酸素/.test(t.now) && /SpO2/.test(t.now)) msgs.push('SpO2は、酸素投与中の値と室内気の値を分けて評価します（酸素投与中の値から、室内気での酸素化を推測しません）');
      }
      if (rule.key === 'inf') {
        const dev = [[/ドレーン/, 'ドレーン'], [/膀胱留置|バルーン|尿道カテーテル/, '尿道カテーテル'], [/(?<![A-Za-z])CV(?![A-Za-z])|中心静脈|末梢ライン|点滴|ルート/, '血管内ライン'], [/創|手術/, '手術創']].filter(([re]) => re.test(t.all)).map(([, n]) => n);
        if (dev.length) msgs.push(`感染のリスク要因（${dev.join('・')}）と、実際の感染の徴候（発熱・創部の発赤や腫脹・排液の性状の変化）は分けて評価します`);
      }
      return msgs;
    }
    function validateCarePlanEvidence(cp, plan) {
      const dom = cpDomainOf(plan);
      const head = cpNorm(plan.problem);
      const t = cpEvidenceTexts(cp);
      // A plan's own evidence text cannot establish a current observation unless it is present in current records.
      const ev = cpNorm((plan.evidence || []).filter(e => t.now.includes(cpNorm(e))).join('\n'));
      const sub = dom ? ((CP_SUBTYPES[dom.key] || []).find(([re]) => re.test(head)) || [null, ''])[1] : '';
      const rule = dom && (CP_EVID_RULES.find(r => r.key === dom.key && r.sub === sub) || CP_EVID_RULES.find(r => r.key === dom.key && !r.sub));
      if (!rule) return { kind: 'unchecked', msgs: [] };
      const actual = rule.actual.test(t.now + '\n' + ev);
      const risk = rule.riskRe.test(t.all + '\n' + ev);
      const contra = rule.contra && rule.contra.test(t.now);
      const asRisk = cpIsRisk(plan);
      if (asRisk) return risk ? { kind: 'risk', msgs: cpEvidenceNotes(rule, t) } : { kind: 'insufficient', msgs: ['リスクの要因（手術・処置・既往など）が記録から読み取れません。現時点では判断するための情報が不足しています'] };
      if (actual && contra) return { kind: 'conflict', msgs: ['この問題を示す所見と、打ち消す所見の両方があります。判定を保留し、最新の所見で確かめてください'] };
      if (actual) return { kind: 'existing', msgs: [] };
      if (risk && rule.riskName) {
        const msgs = [`${rule.why}。いま起きている問題としてではなく、「${rule.riskName}」として扱うのが妥当と考えられます`];
        msgs.push(...cpEvidenceNotes(rule, t));
        return { kind: 'risk', msgs, riskName: rule.riskName };
      }
      return { kind: 'insufficient', msgs: [`${rule.why}。現時点では判断するための情報が不足しています`] };
    }

    function applyCarePlanValidation(cp, plan) {
      const v = validateCarePlanEvidence(cp, plan);
      plan.validation = { kind: v.kind, msgs: v.msgs };
      if (v.kind === 'risk' && v.riskName && !cpIsRisk(plan) && ['rules', 'map', 'import', 'ai'].includes(plan.source)) {
        plan.problemOriginal = plan.problem;
        plan.problem = v.riskName;
        plan.validation = { kind: 'risk', msgs: [`「${plan.problemOriginal}」は、いま起きている問題と言える所見がないため、「${v.riskName}」にしました。${v.msgs[0] || ''}`] };
        plan.goalLong = ''; plan.goalShort = ''; plan.op = []; plan.tp = []; plan.ep = [];
      }
      return plan.validation;
    }

    const CP_PRIORITY_BASE = { resp: 90, bleed: 88, leak: 82, vte: 80, swallow: 76, glu: 78, delirium: 70, pain: 72, fluidLow: 68, fluidEx: 68, ileus: 66, inf: 64, fall: 60, nausea: 55, nutr: 50, urine: 50, act: 48, mobility: 46, skin: 46, const: 45, anx: 40, sleep: 35, dmfoot: 62, mgmt: 38, know: 36, fam: 34, comm: 42, body: 40 };
    function cpPriorityOf(cp, plan) {
      const dom = cpDomainOf(plan);
      const ctx = cpRecordContext(cp);
      const k = dom ? dom.key : '';
      const why = [];
      let s = CP_PRIORITY_BASE[k] || 30;
      if (['resp', 'bleed', 'vte', 'swallow'].includes(k)) why.push('気道・呼吸・循環に関わる');
      const risk = cpIsRisk(plan);
      if (!risk) { s += 8; why.push('すでに現れている問題である'); } else if (s >= 60) why.push('起きると重大な合併症のリスクがある');
      if (k === 'resp' && ctx.spo2 != null && ctx.spo2 < 94) { s += 15; why.push(`SpO2 ${ctx.spo2}%の記録`); }
      if (k === 'glu') {
        const bgs = [...ctx.text.matchAll(/(?:血糖(?:値)?|BS|BG)\s*[:：]?\s*(\d{2,3})\s*(?:mg\/dL|mg\/dl)?/g)].map(m => Number(m[1]));
        const hi = bgs.length ? Math.max(...bgs) : null, lo = bgs.length ? Math.min(...bgs) : null;
        if (!/退院後|外来(?:受診|にて)/.test(ctx.text) && (/ケトアシドーシス|尿中ケトン\s*(?:\(?\+|強陽性|陽性)/.test(ctx.text) || (hi != null && hi >= 400))) { s += 15; why.push(hi != null ? `血糖${hi}mg/dLやケトン体の記録（命に関わる高血糖）` : 'ケトアシドーシスの記録'); }
        else if (lo != null && lo < 70) { s += 12; why.push(`低血糖（${lo}mg/dL）の記録`); }
      }
      if (k === 'fluidLow' && !/退院後|外来(?:受診|にて)/.test(ctx.text) && /ケトアシドーシス|尿中ケトン\s*(?:\(?\+|強陽性|陽性)/.test(ctx.text)) { s += 10; why.push('高血糖・ケトン体による脱水が起こりやすい'); }
      if (k === 'pain' && ctx.nrs != null) { if (ctx.nrs >= 7) { s += 10; why.push(`NRS${ctx.nrs}の強い痛み`); } else if (ctx.nrs <= 3) { s -= 10; why.push(`NRS${ctx.nrs}で現在は落ち着いている`); } else why.push(`NRS${ctx.nrs}`); }
      if (/術後/.test(ctx.text) && ['resp', 'ileus', 'vte', 'inf'].includes(k)) { s += 5; why.push('術後の時期に起こりやすい'); }
      if (k === 'pain' && /痛(?:い|み)(?:が)?(?:強|つらい|辛い)|我慢できない/.test(ctx.text)) { s += 6; why.push('患者の痛みの訴え'); }
      if (k === 'anx' && /不安|心配/.test(ctx.text)) { s += 6; why.push('患者の不安の訴え'); }
      if (['act', 'mobility'].includes(k) && /安静|ベッド上|床上/.test(ctx.text)) { s -= 5; why.push('現在は安静度の指示がある'); }
      return { score: s, reason: why.length ? why.join('・') + 'ため' + '、この順番にしました' : '生命への影響や発生しやすさ、経過を踏まえた順番にしました' };
    }
    // Overlapping plans of one domain (e.g. unstable-glucose risk and ineffective self-management) keep their own goals, but an observation/care line that
    // is word-for-word identical to a line of a higher-priority plan of the same domain is written once (generated plans only; user edits are never touched).
    function cpDedupeOverlappingPlans(cp) {
      const list = carePlanList(cp).slice().sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
      const seen = new Map();
      list.forEach((p, n) => {
        const d = cpDomainOf(p), key = d ? d.key : '';
        if (!key) return;
        const generated = ['rules', 'map', 'import'].includes(p.source);
        const prior = seen.get(key);
        if (prior && generated && !p.userEdited) {
          const removed = [];
          ['op', 'tp', 'ep'].forEach(sec => {
            const keep = (p[sec] || []).filter(t => !prior.lines.has(sec + '|' + t));
            // A section is never emptied: at least two own lines must remain, otherwise the plan keeps the shared lines.
            if (keep.length >= 2 && keep.length !== (p[sec] || []).length) { removed.push(sec); p[sec] = keep; }
          });
          if (removed.length) p.overlapNote = `「${prior.problem}」と同じ観察・援助は、そちらの計画に書いてあります（重ねて書いていません）`;
        }
        const lines = prior ? prior.lines : new Set();
        ['op', 'tp', 'ep'].forEach(sec => (p[sec] || []).forEach(t => lines.add(sec + '|' + t)));
        if (!prior) seen.set(key, { lines, problem: p.problem });
      });
    }
    function prioritizeCarePlans(cp) {
      const list = carePlanList(cp);
      if (!list.length) return;
      const scored = list.map(p => ({ p, ...cpPriorityOf(cp, p) }));
      scored.forEach(x => { x.p.priorityReason = x.reason; });
      if (list.some(p => p.orderLocked)) return;
      scored.sort((a, b) => b.score - a.score || (Number(a.p.order) || 0) - (Number(b.p.order) || 0));
      scored.forEach((x, n) => { x.p.order = n + 1; });
      try { cpDedupeOverlappingPlans(cp); } catch (e) { /* display-only helper */ }
    }

    const CP_RISK_GOALS = {
      resp: c => ({ long: '退院までに、呼吸器合併症（肺炎・無気肺）の徴候（発熱・SpO2低下・呼吸音の変化・痰の増加）を認めず、自分で深呼吸と咳嗽を行える', short: `${c.post ? '次の評価日まで' : '次の評価日までの観察期間中'}、発熱・SpO2の低下（${c.spo2 ? `記録した値（${c.spo2}%）から下がる、または酸素の必要量が増える` : '医師の指示した目標範囲（または術前の値）を下回る、または酸素の必要量が増える'}こと${/酸素\s*[0-9]|O2\s*[0-9]|酸素(?:投与|吸入)/i.test(String(c.text || '')) ? '。酸素投与の有無・流量を併記して同じ条件で比べる' : ''}）・呼吸音の変化がなく、創部を保護しながら深呼吸と咳嗽を自分で実施できる` }),
      ileus: () => ({ long: '退院までに、消化管運動の回復が順調に経過し、食事が進められる', short: '次の評価日までの観察期間中、腹部膨満・反復する嘔吐・排ガス停止などの異常を認めず、異常が起きたときにすぐに対応できる' }),
      inf: c => c && c.immunoOnly ? { long: CP_INF_IMMUNO().goalLong, short: CP_INF_IMMUNO().goalShort } : (!/創|傷口|潰瘍|褥瘡|ドレーン|手術|術後|熱傷|縫合|膀胱留置|バルーン/.test(String((c && c.text) || '').replace(/創傷治癒/g, '')) ? { long: '点滴など血管内に入れた管を使っている間、挿入部に感染の徴候（発赤・腫脹・熱感・痛み・排膿）を認めない', short: '管を使っている間、毎日の観察で挿入部の発赤・腫脹・痛みが出ていないことを確認できる' } : { long: '退院まで、創部・刺入部に感染の徴候（発赤・腫脹・熱感・滲出液・においの増加）を認めない', short: '次の評価日までの観察期間中、創部・刺入部の所見が初回の記録より悪化せず、発熱が持続せず、異常があればすぐに報告・対応できる' }),
      dislocation: () => ({ long: '退院まで人工骨頭の脱臼を起こさず、医師・PTから指示された肢位・荷重の制限を守りながら、日常生活動作を安全に行える', short: '次の評価日までに、禁止されている股関節の動き（医師の指示による）を自分の言葉で説明でき、見守り・介助のもとで安全に移乗できる' }),
      vte: () => ({ long: '離床が進むまで、下肢の腫脹・痛み・左右差や肺塞栓の徴候（胸痛・呼吸困難）を認めない', short: '次の評価日までの観察期間中、下肢の腫脹・痛みがなく、許可された範囲で足関節運動・離床を行える' }),
      bleed: () => ({ long: '入院中、出血の徴候を認めない', short: '次の評価日までの観察期間中、出血の徴候（創部・ドレーン排液・皮下出血・血便など）を認めず、気づいたときに看護師へ伝えられる' }),
      nutr: c => ({

        long: c.gastric ? '退院までに、指示された食事内容で栄養士の示す必要量をめざして摂れ、体重が術後の見込み以上に減らず、少量頻回の食べ方とダンピング症状への対処を自分の言葉で説明できる' : '退院までに、指示された食事内容で必要量を摂り、体重の減少を認めない',
        short: '食事再開後の最初の評価日までに、医師が指示した食事の段階（食種・量）を、悪心・嘔吐・膨満感を伴わずに進められ、毎食の摂取量と水分量が記録で確認できる' }),
      act: () => ({ long: '退院までに、廃用による筋力・歩行能力の低下を認めず、ADLを自立（または術前の水準）まで戻す', short: '次の評価日までに、許可された安静度の範囲で離床が進み、離床時にふらつき・息切れ・SpO2低下を認めない' }),
      glu: c => {
        const T = String((c && c.text) || '').normalize('NFKC');
        const post = /退院後|外来(?:受診|にて)/.test(T);
        const noAct = /補食をとろうとしない|(?:低血糖|測定値)[^。\n]{0,24}補食[^。\n]{0,10}(?:とろうとしない|しない)/.test(T);
        const sameSite = /注射部位[^。\n]{0,24}(?:同じ|ほぼ同じ|偏)/.test(T);
        if (post) return { long: '退院後、学校や部活動の場面でも、低血糖に自分で気づいて補食と連絡ができ、家族・学校の支援を受けながら自己管理を続けられる', short: '次回の外来までに、低血糖の疑いがあるときの対応を、場面を想定して自分の言葉で説明でき、家族・学校の先生と対応の手順を共有できている' };
        if (noAct || sameSite) return { long: '退院までに、血糖の測定値に応じて補食と報告を自分で判断して行え、注射部位を変えながら安全にインスリンを続けられる', short: '次の評価日までに、測定値が低いときの補食と報告の手順を、場面を想定して自分の言葉で説明・実演でき、注射部位を変える方法を示せる' };
        return { long: '入院中、血糖値が大きく変動せず、低血糖の症状に自分で気づいて知らせられる', short: '次の評価日までの観察期間中、低血糖（70mg/dL未満）を認めず、症状が出たときはすぐ看護師に知らせられる' };
      },
      leak: () => ({ long: '退院までに縫合不全を生じることなく、指示された食事摂取の段階へ移行できる', short: '次の評価日までの観察期間中、発熱・腹痛の増強・頻脈・異常なドレーン排液の性状変化を認めない' }),
      fall: () => ({ long: '入院中、転倒・転落を起こさない', short: '次の評価日までの観察期間中、転倒・転落がなく、移動時は看護師を呼べる' })
    };
    function cpRiskGoalFor(plan, ctx) {
      const dom = cpDomainOf(plan);
      const c = { ...ctx, post: /術後/.test((ctx && ctx.text) || '') };
      if (dom && CP_RISK_GOALS[dom.key]) return CP_RISK_GOALS[dom.key](c);
      const label = (dom && dom.op && dom.op[0] && dom.op[0][0]) || '関連する観察項目';
      const prob = String(plan.problem || '').replace(/(?:の)?リスク状態$/, '').replace(/^.*に関連した/, '');
      return { long: `入院中、${prob}の徴候を認めず、安全に経過する`, short: `次の評価日までの観察期間中、${label}などの異常を認めず、異常があればすぐに報告・対応できる` };
    }

    function cpEducationLines(text, surgical = true) {
      const t = cpNorm(text);
      const out = [];
      if (/呼吸(?:訓練|練習|リハ)|スパイロ|インセンティブ/.test(t) && /目的|なぜ|何のため|やり方|方法|合って|どう(?:すれ|やっ)|質問|わから|分から/.test(t)) out.push({ dom: 'resp', line: '呼吸訓練の目的（無気肺・肺炎の予防）と正しい方法を説明し、患者自身に実施してもらい、手技と理解を確認する（「分かりました」の返事だけで習得したとはみなさず、実施する様子を見て確認する）' });
      if (/食事|食べ|食べて|飲水|飲んで/.test(t) && /いつから|いつ(?:から)?食べ|食べてい?い|大丈夫|質問|どのくらい/.test(t)) out.push({ dom: 'ileus', line: '術後の食事の開始時期・進め方・食べるときの注意（少量ずつ・ゆっくり・腹部症状が出たら知らせる）を説明し、患者の疑問に答えたうえで、自分の言葉で言ってもらい理解を確認する' });
      if (/合併症|イレウス|感染|縫合不全/.test(t) && /心配|不安|怖|大丈夫か/.test(t)) out.push({ dom: 'anx', line: `患者が心配している${surgical ? '術後' : ''}合併症について、予防の方法と、早期に知らせてほしい症状を説明し、質問を聞いて理解を確認する` });
      return out;
    }

    const CP_CASE_TERMS = [[/ストーマ|パウチ/, 'ストーマ'], [/股関節|脱臼肢位|人工骨頭/, '股関節'], [/インスリン/, 'インスリン'], [/胃管|NGチューブ|経鼻胃管/, '胃管'], [/膀胱留置|バルーン|尿道カテーテル/, '尿道カテーテル'], [/ドレーン/, 'ドレーン'], [/酸素(?:投与|吸入|カニュ)/, '酸素投与'], [/(?<![A-Za-z])CV(?![A-Za-z])|中心静脈/, '中心静脈カテーテル'], [/弾性ストッキング|フットポンプ/, '弾性ストッキング']];
    function cpForeignTerms(cp, plan) {
      const text = cpEvidenceTexts(cp).all;
      const body = cpNorm([plan.problem, plan.goalLong, plan.goalShort, ...plan.op, ...plan.tp, ...plan.ep].join('\n'));
      return CP_CASE_TERMS.filter(([re]) => re.test(body) && !re.test(text)).map(([, name]) => name);
    }

    // ==========================================================================
    // Generated-result provenance: every stored generated result (diagnosis, plan, summary, evaluation)
    // is bound to the patient ID and the source revision it was produced from. A result whose binding
    // does not match the patient being shown or exported is excluded until it is regenerated.
    // The patient's original records and manual edits are never touched by this check.
    // ==========================================================================
    const GENERATED_RESULT_FIELDS = [
      { key: 'labEvaluationResult', label: '検査データ臨床評価' },
      { key: 'contradictionResult', label: 'S/O矛盾チェック' },
      { key: 'diagnosisResult', label: '看護診断候補' },
      { key: 'timelineResult', label: '経時変化サマリー' },
      { key: 'carePlanResult', label: '看護計画（AI）' }
    ];
    // Case-specific clinical terms. A generated text that contains them while the patient's own records do not is treated as foreign.
    const GEN_FOREIGN_TERMS = [
      [/大腿骨|人工骨頭|人工股関節|BHA|THA|股関節/, '大腿骨・股関節の手術'],
      [/酸化マグネシウム|マグミット/, '酸化マグネシウム'],
      [/歩行訓練|歩行器|荷重/, '歩行訓練・荷重'],
      [/NRS|ペインスケール|VAS/, '疼痛スケール'],
      [/術後\s*\d+\s*日|POD\s*\d|術後\s*[一二三四五六七八九十]+日/, '術後日数'],
      [/長男|次男|長女|次女|キーパーソン/, '家族の支援者'],
      [/創部痛|手術創|術創|ドレーン|PCA|硬膜外/, '術後の創部・ドレーン管理'],
      [/ストーマ|パウチ/, 'ストーマ'],
      [/インスリン|血糖測定/, 'インスリン'],
      [/HBs|HCV|HBV|梅毒|感染症検査/, '感染症検査']
    ];
    function sourceRevisionOf(cp) {
      const t = String((cp && cp.sourceText) || '').replace(/\s+/g, '');
      let h = 2166136261;
      for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
      return `r${t.length}-${h.toString(16)}`;
    }
    // Keyword proposals derived only from this patient's manual tag additions; the user approves each one before it becomes a shared rule.
    const IMPROVEMENT_STOP_WORDS = /^(?:患者|本人|状況|入院|退院|現在|以前|普段|最近|症状|状態|生活|記録|訴え|食事|睡眠|排泄|発言|様子)$/;
    function buildImprovementProposals(cp) {
      const items = ((cp && cp.items) || []).filter(i => i && !i.deleted && !i.diseaseGeneral && i.text);
      const rules = (typeof globalAppData !== 'undefined' && globalAppData.customTagRules) || [];
      const byKey = new Map();
      items.forEach(i => {
        const added = Array.from(new Set((i.editLog || []).filter(e => e && e.kind === 'tagAdd' && e.hId).map(e => Number(e.hId))));
        added.filter(h => (i.hendersonIds || []).includes(h) && !(detectMultipleHendersonTags(i.text) || []).includes(h)).forEach(h => {
          const text = String(i.text).normalize('NFKC');
          const runs = (text.match(/[一-龥ァ-ヶー]{2,8}/g) || []).filter(r => !IMPROVEMENT_STOP_WORDS.test(r));
          const keyword = runs.sort((a, b) => b.length - a.length)[0];
          if (!keyword) return;
          if (isBuiltInKeywordOf(h, keyword) || rules.some(r => r.keyword === keyword && r.hendersonIds.includes(h))) return;
          const key = `${h}:${keyword}`;
          const cur = byKey.get(key) || { keyword, hendersonId: h, count: 0, example: text.slice(0, 40) };
          cur.count++; byKey.set(key, cur);
        });
      });
      // A keyword whose tag the user also removed from a card containing it is contested and is never proposed.
      return Array.from(byKey.values()).filter(pr => !items.some(i => String(i.text).normalize('NFKC').includes(pr.keyword) && (i.editLog || []).some(e => e && e.kind === 'tagRemove' && Number(e.hId) === pr.hendersonId))).slice(0, 10);
    }
    // Knowledge requests: the app inspects where its own rules fall short for this patient and asks the user for the missing medical knowledge.
    // Only medical terms are listed (never whole patient sentences, names or dates).
    const KR_STOP = /^(?:患者|本人|状況|入院|退院|現在|以前|普段|最近|記録|様子|自分|家族|今日|昨日|明日|病院|病棟|看護師|医師|午前|午後|生活|仕事|必要|確認|予定|女性|男性|長女|次女|長男|次男|三男|三女|母親|父親|両親|息子|友達|友人|先生|一人|先週|今週|来週|夜中|自宅|学校|準備|大丈夫|返答|心配|希望|気分|笑顔|問題|完全|往復|回診|安静時|帰室時|外来|診療科|担当医|備考)$/;
    // Fragments cut out of a verb/time phrase ("毎日飲", "分後") and timing words are not medical terms.
    const KR_STOP_SHAPE = /^(?:毎日|毎回|毎朝|毎晩|先週|今週|来週|数日|何日|日内|分後|時間後|日後|週間)|(?:時|頃|ごろ)$/;
    // Lab-table vocabulary (item names, table headings, units) is handled by the lab tools, not by knowledge requests.
    const KR_LAB_VOCAB = /^(?:項目名|基準値|単位|結果|定性|定量|白血球|赤血球|血小板|血色素|網状赤血球|ヘマトクリット|ヘモグロビン|ダイマー|コレステロール|中性脂肪|ビリルビン|グロブリン|アルブミン|アミラーゼ|コリンエステラーゼ|ウロビリノーゲン|クレアチニン|ナトリウム|カリウム|クロール|カルシウム|マグネシウム|無機リン|フィブリノゲン|プロトロンビン|グルコース|尿素窒素|尿酸|総蛋白|蛋白定性|比重|潜血反応)(?:数|量|値)?$|(?:定性|定量|基準値|検査値|検査結果|検査センター)$/;
    const KR_NON_DRUG = /^(?:ビール|ワイン|ウイスキー|焼酎|コーヒー|ジュース|コーラ|ミルク|ヨーグルト|アイス|ダイマー)$/;
    const KR_HONORIFIC = '(?:様|さん|殿|氏)';
    // Person names on a labelled line ("氏名 ヤマモト ヒカル 様") or a bare "family given 様" line: the whole value and each token.
    function krNames(cp) {
      const values = [];
      const fromLine = l => {
        const t = String(l || '').normalize('NFKC').trim();
        const lab = t.match(/^(?:氏名|名前|患者名|お名前|ふりがな|フリガナ)\s*[:：]?\s*(.+)$/);
        if (lab) { values.push(lab[1]); return; }
        const bare = t.match(new RegExp(`^([^\\s\\d、。:：「」]{1,10}[\\s　][^\\s\\d、。:：「」]{1,10})\\s*${KR_HONORIFIC}$`));
        if (bare) values.push(bare[1]);
      };
      String((cp && cp.sourceText) || '').split(/\r?\n/).forEach(fromLine);
      ((cp && cp.items) || []).forEach(i => { if (i && i.text) { fromLine(i.text); if (/^氏名$/.test(i.fieldLabel || '')) values.push(String(i.text)); } });
      const names = new Set();
      values.forEach(v => {
        const clean = String(v).normalize('NFKC').replace(new RegExp(`\\s*${KR_HONORIFIC}$`), '').trim();
        if (clean.length >= 2) names.add(clean);
        clean.split(/[\s　・]+/).forEach(tok => { if (tok.length >= 2) names.add(tok); });
      });
      return Array.from(names).sort((a, b) => b.length - a.length);
    }
    // A word is worth a knowledge request only if it is a medical term: a known disease/symptom/drug/test/plan-knowledge entry,
    // or shaped like one (disease, symptom, procedure, drug-form endings). Plain nouns, body parts and feeling words are not.
    const KR_MEDICAL_SHAPE = /(?:症|炎|痛|障害|不全|腫|癌|がん|病|疹|熱|血|圧|麻痺|浮腫|出血|閉塞|梗塞|狭窄|潰瘍|術|錠|薬|療法|検査|麻酔|注射|吐|嘔|咳|痰|便秘|下痢|黄疸|脱水|褥瘡|感染|発作|ショック|低下|異常|徐放|カプセル|ドレーン|カテーテル|ストーマ|症候群)$/;
    function krIsMedicalTerm(term) {
      const t = String(term || '').normalize('NFKC');
      if (KR_MEDICAL_SHAPE.test(t)) return true;
      if (typeof DIAGNOSIS_TAG_HINTS !== 'undefined' && DIAGNOSIS_TAG_HINTS.some(h => h.pattern.test(t))) return true;
      if (typeof DISEASE_SYMPTOM_NEEDS !== 'undefined' && DISEASE_SYMPTOM_NEEDS.some(([re]) => re.test(t))) return true;
      if (typeof RM_BRIDGE_RULES !== 'undefined' && RM_BRIDGE_RULES.some(r => r.s.test(t) || r.t.test(t))) return true;
      if (cpKnowledgeRowsFor(t).length) return true;
      if (typeof findDrugsInText === 'function' && findDrugsInText(t).length) return true;
      return typeof mentionsLabItemName === 'function' && mentionsLabItemName(t);
    }
    function krTerms(text) {
      return Array.from(new Set((String(text || '').normalize('NFKC').match(/[一-龥ァ-ヶー]{2,12}/g) || []).filter(t => !KR_STOP.test(t) && !KR_STOP_SHAPE.test(t) && !KR_LAB_VOCAB.test(t))));
    }
    // De-identified context so an AI answering the request can see how a term was used, without names or dates.
    function krDeidentify(text, cp, limit) {
      let t = String(text || '').normalize('NFKC');
      // Names: whole labelled value (family and given name with a space, honorific) and every name token, wherever they appear.
      t = t.replace(new RegExp(`(氏名|名前|患者名|お名前|ふりがな|フリガナ)\\s*[:：]?[ \\t　]*[^\\n]*`, 'g'), '$1: (患者)');
      krNames(cp).forEach(n => { t = t.split(n).join('(患者)'); });
      t = t.replace(new RegExp(`\\(患者\\)(?:[ \\t　]*\\(患者\\))*[ \\t　]*${KR_HONORIFIC}?`, 'g'), '(患者)');
      // A kanji name just before an age ("山田 26歳"); sex words are not names.
      t = t.replace(/(^|[\s　:：])(?!男性|女性|男児|女児)[一-龥]{2,4}(?=[\s　]*\d{1,3}\s*(?:歳|才))/g, '$1(患者)');
      return t.replace(/(?:19|20)\d{2}[\/年.-]\d{1,2}(?:[\/月.-]\d{1,2}日?)?|'?\d{2}\/\d{1,2}\/\d{1,2}|\d{1,2}月\d{1,2}日|\d{1,2}\/\d{1,2}/g, '(日付)')
        .replace(/[一-龥]{1,4}(?:さん|様|氏)/g, '(人物)').replace(/\d{2,4}-\d{2,4}-\d{3,4}/g, '(番号)').slice(0, limit || 160);
    }
    // The record as it was before classification, de-identified, so an outside AI can see the real context.
    function krSourceText(cp) {
      const raw = String((cp && cp.sourceText) || '').trim() || ((cp && cp.items) || []).filter(i => i && !i.deleted && !i.diseaseGeneral && i.text).map(i => i.text).join('\n');
      // Document header/footer lines (institution, staff and signer names, ids, report dates) carry no clinical context and can identify people.
      const kept = raw.split('\n').filter(l => !(typeof isReportMetadataLine === 'function' && isReportMetadataLine(l.trim())) && !/(?:責任者|担当医|主治医|検査技師|報告者|記載者|執刀医|検査者)/.test(l)).join('\n');
      return kept ? krDeidentify(kept, cp, 6000) : '';
    }
    function krPatientSummary(cp) {
      const items = ((cp && cp.items) || []).filter(i => i && !i.deleted && i.text);
      const idLine = items.map(i => String(i.text).normalize('NFKC')).find(t => /\d{1,3}歳/.test(t)) || '';
      const age = (idLine.match(/(\d{1,3})歳/) || [])[1];
      const sex = /女性|女/.test(idLine) ? '女性' : /男性|男/.test(idLine) ? '男性' : '';
      const dx = items.filter(i => /^(?:診断|診断名|病名)$/.test(i.fieldLabel || '')).map(i => String(i.text).replace(/^[^:：]{1,6}[:：]\s*/, '')).join('、');
      return `${age ? `${Math.floor(Number(age) / 10) * 10}代` : '年代不明'}${sex ? `・${sex}` : ''}${dx ? `／診断: ${dx}` : ''}`;
    }
    // How much the app already knows about a term: tag hints, relation-map mechanisms and symptom-need rows that touch it. Very little is treated like nothing.
    const KR_THIN = 2;
    // v.302: 知識の索引。サイトに収録している知識の「タイトル」だけを集め、知識があるかどうかをタイトルで照合する。
    // 本文（観察項目・説明・関連図のつながりの語）は照合に使わない：COPD の行の本文に「肺炎を合併しやすい」とあっても、
    // 肺炎の知識があることにはしない。タイトルの括弧の中（補足の説明）も照合に使わない。
    function knowledgeIndex() {
      const out = [];
      const add = (title, kind, source, key = '') => { const t = String(title || '').normalize('NFKC').trim(); if (t) out.push({ title: t, kind, source, key }); };
      if (typeof CARE_PLAN_KNOWLEDGE !== 'undefined') CARE_PLAN_KNOWLEDGE.forEach(r => add(r.label, '看護計画の知識', 'js/12 CARE_PLAN_KNOWLEDGE', r.key));
      if (typeof RM_PROBLEM_NOTES !== 'undefined') Object.keys(RM_PROBLEM_NOTES).forEach(k => add(k, '看護問題（関連図の説明）', 'js/15 RM_PROBLEM_NOTES'));
      if (typeof CR_TOPICS !== 'undefined') CR_TOPICS.forEach(t => add(t.label, '看護問題の推論', 'js/20 CR_TOPICS', t.id));
      if (typeof AP_DISEASE_VIEWS !== 'undefined') AP_DISEASE_VIEWS.forEach(d => add(d.name, '疾患ごとの観点', 'js/22 AP_DISEASE_VIEWS'));
      if (typeof DRUG_REFERENCE !== 'undefined') DRUG_REFERENCE.forEach(d => add(`${d.name}${(d.brands || []).length ? `（${d.brands.join('・')}）` : ''}`, '薬剤', 'js/14 DRUG_REFERENCE', d.id));
      if (typeof DRUG_CLASS_OBSERVATION !== 'undefined') DRUG_CLASS_OBSERVATION.forEach(c => add(c[0], '薬効分類の観察', 'js/12 DRUG_CLASS_OBSERVATION'));
      if (typeof LAB_STANDARDS !== 'undefined') Object.keys(LAB_STANDARDS).forEach(k => add(k, '検査値', 'js/08 LAB_STANDARDS'));
      if (typeof LAB_REFERENCE_TABLE !== 'undefined') LAB_REFERENCE_TABLE.forEach(l => add(l.key, '検査値（年齢・性別・病態の読み方）', 'js/12 LAB_REFERENCE_TABLE'));
      if (typeof CTX_CONCEPTS !== 'undefined') CTX_CONCEPTS.forEach(c => add(c.label, '概念（注意機構）', 'js/21 CTX_CONCEPTS', c.key));
      return out.map(knowledgeIndexEntry);
    }
    // タイトルの主題：括弧の中を除き、「・」「／」で並べた主題に分ける（薬剤は括弧の中の商品名も、その薬の名前として使う）
    function knowledgeIndexEntry(e) {
        const head = e.title.replace(/[（(][^）)]*[）)]/g, '').trim();
        const brands = e.kind === '薬剤' ? ((e.title.match(/[（(]([^）)]*)[）)]/) || [])[1] || '').split('・') : [];
        e.head = head;
        e.terms = [...new Set([head, ...head.split(/[・／\/、,]/), ...brands].map(x => x.trim()).filter(x => x.length >= 2))];
      return e;
    }
    // 索引でタイトルを探す。完全に一致（exact）、タイトルの主題に含まれる（in-title）、探した語がタイトルの主題を含む（broader）の順に返す。
    function knowledgeIndexFind(term, index) {
      const q = String(term || '').normalize('NFKC').replace(/\s+/g, '').replace(/[（(][^）)]*[）)]/g, '');
      if (q.length < 2) return [];
      const idx = index || knowledgeIndex();
      const hits = [];
      idx.forEach(e => {
        let how = '';
        if (e.terms.some(t => t === q)) how = 'exact';
        else if (e.terms.some(t => t.includes(q))) how = 'in-title';
        // 探した語が、タイトルの主題を含む（「誤嚥性肺炎」に対する「肺炎」）。2字の主題は語の終わりにあるときだけ（種類を表す言い方）
        else if (e.terms.some(t => (t.length >= 3 && q.includes(t)) || (t.length === 2 && q.endsWith(t)))) how = 'broader';
        if (how) hits.push({ ...e, how });
      });
      const rank = { exact: 0, 'in-title': 1, broader: 2 };
      return hits.sort((a, b) => rank[a.how] - rank[b.how]);
    }
    // 索引を文章にする（docs/knowledge-index.md と同じ形。画面の「知識の索引」でも使う）
    function knowledgeIndexText(index) {
      const idx = index || knowledgeIndex();
      const kinds = [...new Set(idx.map(e => e.kind))];
      return [`# 知識の索引（タイトルだけ）`, '', `このサイトに収録している知識のタイトルの一覧（${idx.length}件）。知識があるかどうかは、このタイトルだけで照合する。本文（観察項目・説明・関連図のつながり）に出てくる語は、その知識があることにはしない（例：COPD の行に「肺炎を合併しやすい」とあっても、肺炎の知識があることにはしない）。タイトルの括弧の中は補足の説明で、照合には使わない（薬剤の括弧の中は商品名で、その薬の名前として照合に使う）。`, '',
        ...kinds.flatMap(k => { const list = idx.filter(e => e.kind === k); return [`## ${k}（${list.length}件・${list[0].source}）`, '', ...list.map(e => `- ${e.title}`), '']; })].join('\n');
    }
    window.openKnowledgeIndexSearch = async function() {
      if (typeof openDialog !== 'function') return;
      const q = await openDialog({ title: '知識の索引で探す', message: '病名・症状・薬・検査・看護問題などの名前を入れてください。サイトに収録している知識のタイトルだけを照合します（本文に出てくる語は、その知識があることにはしません）。', inputValue: '', placeholder: '例：肺炎', confirmLabel: '探す' });
      if (!q || q === true) return;
      const hits = knowledgeIndexFind(q);
      const how = { exact: '一致', 'in-title': 'タイトルの一部', broader: '探した語の一部がタイトル' };
      await openDialog({ title: hits.length ? `「${q}」の知識（${hits.length}件）` : `「${q}」の知識は収録されていません`, message: hits.length ? hits.slice(0, 30).map(h => `・${h.title}（${h.kind}／${how[h.how]}）`).join('\n') + (hits.length > 30 ? `\nほか${hits.length - 30}件` : '') : 'タイトルに見つかりませんでした。知識リクエストで追加を依頼できます。', confirmLabel: '閉じる' });
    };
    function krCoverage(term) {
      const t = String(term || '').normalize('NFKC');
      const hints = typeof DIAGNOSIS_TAG_HINTS !== 'undefined' ? DIAGNOSIS_TAG_HINTS.filter(h => h.pattern.test(t)).length : 0;
      const bridges = typeof RM_BRIDGE_RULES !== 'undefined' ? RM_BRIDGE_RULES.filter(r => r.s.test(t) || r.t.test(t)).length : 0;
      const symptoms = typeof DISEASE_SYMPTOM_NEEDS !== 'undefined' ? DISEASE_SYMPTOM_NEEDS.filter(([re]) => re.test(t)).length : 0;
      const plans = cpKnowledgeRowsFor(t).length;
      return { hints, bridges, symptoms, plans, total: hints + bridges + symptoms + plans };
    }
    // Diagnosis candidates from a 診断/既往歴 line. A history sentence (「N歳時に〜で入院」「〜歴なし」) is not itself a term: take the disease names inside it.
    // General condition: the age/period prefix is removed whole, negated or empty history is skipped, and a disease name is recognised by its suffix.
    function krDiagnosisCandidates(label, text) {
      const t = String(text || '').normalize('NFKC').replace(/^[^:：]{1,6}[:：]\s*/, '');
      if (label !== '既往歴') return t.split(/[、,・\/]/);
      const out = [];
      t.split(/[。\n]/).forEach(sent => {
        if (/(?:特記|特になし|なし|無し)\s*$/.test(sent.replace(/[、,]\s*$/, '')) && !/症|炎|病|折|がん|癌|腫/.test(sent.replace(/特記すべき[^、。]*/, ''))) return;
        const body = sent.replace(/^(?:\d{1,3}(?:歳|か月|ヶ月|年)(?:時|ごろ|頃|のとき|の時|前|より|から)?|幼少期|小児期)\s*(?:に|は|、)?/, '');
        (body.match(/[一-龥ァ-ヶ]{1,10}(?:症候群|症|炎|病|骨折|がん|癌|腫瘍|梗塞|出血|障害|不全|喘息|ヘルニア)/g) || []).forEach(d => out.push(d.replace(/^(?:に|で|を|の|は|が|と)/, '')));
      });
      return out;
    }
    function buildKnowledgeRequests(cp) {
      const all = ((cp && cp.items) || []).filter(i => i && !i.deleted && i.text);
      const items = all.filter(i => !(typeof isPatientIdentityLine === 'function' && isPatientIdentityLine(i.text)) && !/^(?:氏名|年齢|性別)$/.test(i.fieldLabel || '') &&
        !(typeof isReportMetadataLine === 'function' && isReportMetadataLine(i.text)) && !(typeof isBareHonorificName === 'function' && isBareHonorificName(i.text)));
      const reqs = [], byKey = new Map();
      const ctxOf = i => { const k = items.indexOf(i); return items.slice(Math.max(0, k - 1), k + 2).filter(x => x.type !== 'unnecessary').map(x => krDeidentify(x.text, cp)); };
      const pnames = krNames(cp);
      const add = (purpose, kind, term, question, context = []) => {
        if (pnames.some(n => term.includes(n) || n.includes(term))) return;
        const key = `${kind}|${term}`;
        const cur = byKey.get(key);
        if (cur) { cur.count++; context.forEach(c => { if (cur.context.length < 3 && !cur.context.includes(c)) cur.context.push(c); }); return; }
        const r = { key, purpose, kind, term, question, context: context.slice(0, 3), count: 1 };
        byKey.set(key, r); reqs.push(r);
      };
      const mapText = cp && cp.relationMap && Array.isArray(cp.relationMap.nodes) ? cp.relationMap.nodes.map(n => `${n.label || ''} ${n.text || ''}`).join('\n').normalize('NFKC') : '';
      const plans = typeof carePlanList === 'function' ? carePlanList(cp || {}) : [];
      // Tagging: words no rule could tag, and disease-list symptoms without a need.
      items.filter(i => i.type !== 'unnecessary' && !(i.hendersonIds || []).length && !i.tagNotNeeded && !(typeof isBasicInfoItem === 'function' && isBasicInfoItem(i)))
        .forEach(i => krTerms(i.text).filter(t => !(detectMultipleHendersonTags(t) || []).length && (i.diseaseGeneral || krIsMedicalTerm(t))).slice(0, 2)
          .forEach(t => add('tag', i.diseaseGeneral ? 'symptom' : 'term', t, `「${t}」は看護でどんな意味がありますか？ ヘンダーソンの14項目のどれに関係しますか（番号と理由）？ 観察すべき点も教えてください。`, ctxOf(i))));
      // Words that are not standard terms: reported with their context for human review, never replaced.
      items.forEach(i => krUnknownTerms(i.text).forEach(u => add('tag', 'unknown_term', u.term, `「${u.term}」は標準用語として特定できません。${u.reason}（前後の文脈：原文を確認し、意味を教えてください）`, ctxOf(i))));
      // Diagnoses: what the rules, care plan and relation map need to know about each one.
      const dxList = [];
      items.filter(i => /^(?:診断|診断名|病名|既往歴)$/.test(i.fieldLabel || '')).forEach(i => krDiagnosisCandidates(i.fieldLabel, i.text).map(x => x.replace(/[()（）].*$/, '').replace(/^\d{1,3}歳\s*/, '').trim()).filter(x => x.length >= 2 && x.length <= 20 && !/(?:なし|無し|ない|あり|中|ため|いる|ます|です)$/.test(x) && !/指摘|されて|していた|ている|^[のにをがはで]|を.|たが$|が$/.test(x)).forEach(d => dxList.push({ d, i })));
      const kIndex = knowledgeIndex();
      dxList.forEach(({ d, i }) => {
        // v.302: 知識があるかは、索引のタイトルだけで照合する（本文に出てくるだけの病名は「知識なし」として依頼する）
        const kHits = knowledgeIndexFind(d, kIndex), kOwn = kHits.filter(h => h.how !== 'broader'), kWide = kHits.filter(h => h.how === 'broader');
        if (!kOwn.length) add('tag', 'diagnosis-missing', d, `「${d}」の知識がサイトに収録されていません（知識の索引のタイトルに見つかりません。ほかの知識の本文に出てくるだけでは、収録とみなしません${kWide.length ? `。より広いタイトルの知識（${[...new Set(kWide.map(h => h.head))].slice(0, 3).join('、')}）はあります` : ''}）。この疾患の看護で観察すること・援助・説明（OP・TP・EP）、関係するヘンダーソンの14項目（番号と理由）、病態の流れ（原因→体の変化→症状・合併症）を教えてください。`, ctxOf(i));
        const cov = krCoverage(d);
        if (cov.hints > 0 && cov.total <= KR_THIN && kOwn.length) add('tag', 'thin-diagnosis', d, `「${d}」について登録済みの知識が少なめです（項目の目安 ${cov.hints}件・関連図の仕組み ${cov.bridges}件・症状の対応 ${cov.symptoms}件）。看護で注目する項目、典型的な症状・合併症・治療とその副作用、関連図でつなげる仕組みを補ってください。`, ctxOf(i));
        if (!DIAGNOSIS_TAG_HINTS.some(h => h.pattern.test(d))) add('tag', 'diagnosis', d, `「${d}」で看護が注目する14項目（番号）と、よく見られる症状・検査所見を教えてください。`, ctxOf(i));
        if (mapText && !mapText.includes(d.slice(0, 4))) add('map', 'map-diagnosis', d, `関連図に「${d}」がありません。この疾患の病態（原因→体の変化→症状）と、起こりうる合併症・看護問題へのつながりを教えてください。`, ctxOf(i));
      });
      // Drugs on the record: known drugs missing from the relation map; unknown drug-like words.
      items.forEach(i => {
        const found = typeof findDrugsInText === 'function' ? findDrugsInText(i.text) : [];
        found.forEach(({ drug, term }) => { if (mapText && !mapText.includes(term)) add('map', 'map-drug', term, `「${term}」（${drug.name || drug.id || '薬剤'}）の作用・主な副作用と、関連図・看護計画で観察すべきことを教えてください。`, ctxOf(i)); });
        (String(i.text).normalize('NFKC').match(/[ァ-ヶー]{3,12}(?=\s*(?:錠|カプセル|散|注|\d+(?:\.\d+)?\s*(?:mg|g|mL|μg|単位)))/g) || [])
          .filter(t => !found.some(f => f.term.includes(t) || t.includes(f.term)) && !KR_NON_DRUG.test(t) && !KR_LAB_VOCAB.test(t) && !(typeof mentionsLabItemName === 'function' && mentionsLabItemName(i.text)))
          .forEach(t => add('map', 'drug', t, `薬剤「${t}」は何の薬ですか？ 作用・主な副作用・看護で観察することを教えてください。`, ctxOf(i)));
      });
      // Relation map: nursing problems whose reasoning chain is too short.
      if (cp && cp.relationMap && typeof rmChainReport === 'function') {
        try { rmChainReport(cp.relationMap).filter(r => r.kind === 'short').forEach(r => add('map', 'mechanism', String(r.label).replace(/^#\s*[\d?？]*[.．:：]?\s*/, ''), `看護問題「${String(r.label).replace(/^#\s*[\d?？]*[.．:：]?\s*/, '')}」はどんな原因から、どんな仕組みで起こりますか（原因→途中の変化→結果）？ この患者で確認すべき情報も教えてください。`, [krPatientSummary(cp)])); } catch (e) {  }
      }
      // Care plans: problems without a plan, and plans with an empty OP/TP/EP section.
      if (cp && cp.relationMap && Array.isArray(cp.relationMap.nodes)) {
        cp.relationMap.nodes.filter(n => n.type === 'nursing_problem').forEach(n => {
          const label = String(n.label || '').trim();
          if (label && !cpKnowledgeRowsFor(label).length && !plans.some(p => String(p.problem || '').includes(label.slice(0, 6)))) add('plan', 'plan-missing', label, `看護問題「${label}」の看護計画を立てるために、目標の目安と、OP（観察）・TP（援助）・EP（教育）の要点を教えてください。`, [krPatientSummary(cp)]);
        });
      }
      if (cp && cp.relationMap && Array.isArray(cp.relationMap.nodes) && typeof RM_BRIDGE_RULES !== 'undefined') {
        cp.relationMap.nodes.filter(n => n.type === 'nursing_problem').forEach(n => {
          const label = String(n.label || '').trim();
          if (label && RM_BRIDGE_RULES.filter(r => r.t.test(label)).length <= 1) add('map', 'thin-problem', label, `看護問題「${label}」につながる原因や途中の仕組みの知識が少なめです。原因→途中の変化→結果の流れと、関連図に足すべき要因（疾患・薬・生活）を教えてください。`, [krPatientSummary(cp)]);
        });
      }
      plans.forEach(p => {
        const empty = CARE_PLAN_SECTIONS.filter(sec => !(p[sec.key] || []).length).map(sec => sec.short);
        if (p.problem && empty.length && !cpKnowledgeRowsFor(p.problem).length) add('plan', 'plan-section', p.problem, `看護計画「${p.problem}」の ${empty.join('・')} が空です。この問題で一般的に行う内容と、その根拠を教えてください。`, [krPatientSummary(cp)]);
      });
      const order = { tag: 0, plan: 1, map: 2 };
      return reqs.sort((a, b) => order[a.purpose] - order[b.purpose] || b.count - a.count).slice(0, 50);
    }
    // One entry per term: several kinds of need for the same term are merged into a single compact line so the file stays short.
    const KR_ASPECT = { term: '14項目のどれに関係するか（番号・理由）と観察点', symptom: '14項目のどれに関係するか（番号・理由）と観察点', diagnosis: '注目する14項目・典型症状・検査所見', 'thin-diagnosis': '登録済みの知識を補う：注目項目・合併症・治療と副作用', 'diagnosis-missing': '収録されていない知識：OP・TP・EP、14項目、病態の流れ', 'map-diagnosis': '病態（原因→体の変化→症状）・合併症・看護問題への流れ', 'map-drug': '作用・主な副作用・観察点', drug: '薬の種類・作用・主な副作用・観察点', mechanism: '原因→途中の変化→結果、患者で確認すべき情報', 'thin-problem': '原因→途中の変化→結果、関連図に足す要因', 'plan-missing': '目標の目安とOP・TP・EPの要点', unknown_term: '標準用語として特定できない語（置き換えず、原文と前後の文脈を人が確認）' };
    function krAspect(r) {
      if (r.kind === 'plan-section') { const m = /の ([OPTE・]+) が空/.exec(r.question); return `${m ? m[1] : ''}が空：一般的な内容と根拠`; }
      return KR_ASPECT[r.kind] || '看護での意味と観察点';
    }
    function knowledgeRequestText(cp, reqs) {
      const label = { tag: 'タグ付け・分類', plan: '看護計画', map: '関連図' };
      const groups = new Map();
      reqs.forEach(r => {
        const g = groups.get(r.term) || { term: r.term, purpose: r.purpose, aspects: [], context: [], count: 0 };
        if (({ tag: 0, plan: 1, map: 2 })[r.purpose] < ({ tag: 0, plan: 1, map: 2 })[g.purpose]) g.purpose = r.purpose;
        const asp = krAspect(r);
        if (!g.aspects.includes(asp)) g.aspects.push(asp);
        r.context.forEach(c => { const short = c.slice(0, 70); if (g.context.length < 2 && !g.context.includes(short)) g.context.push(short); });
        g.count += r.count;
        groups.set(r.term, g);
      });
      let out = `知識リクエスト：${cp && cp.title || ''}（${new Date().toLocaleDateString('ja-JP')}）\n`;
      out += '[Purpose] This is a research request to raise the quality of a Japanese nursing-assessment support website as a whole. The topics below are only points where the site could not decide by its own rules (or held very little knowledge); they were found in one case. Collect knowledge normally: disease-specific, symptom-specific, drug-specific and test-specific knowledge are all wanted and will be stored as knowledge (disease relation maps, care-plan rows, drug rows). Write it so that it holds for every patient with that disease, symptom, drug or test, not only for this case; leave out only facts about the individual patient (names, dates, personal values).\n';
      out += `[Trigger case, as an example only] ${krPatientSummary(cp)}. No personal information is included.\n`;
      out += '[How to research] For each topic, also look at its surroundings (same disease group, same symptom group, related drugs and lab tests, commonly co-occurring problems). If you find knowledge useful to the site that was not requested, add it, with one line on why you thought it was needed (なぜ必要と考えたか).\n';
      out += '[Generalization] For every topic, state the general condition it rests on (disease group, symptom class, lab key, phase, age group) and say whether it also applies to other cases of that group; mark patient-specific or one-case advice as such. Disease-specific content is welcome: the scope line is where you say who it applies to. Prefer answers that can be written as a reusable table row, but never drop disease-specific knowledge just because it is specific.\n';
      out += '[Sources] Prefer textbooks (title, edition, page) and official guidelines (name, year). Mark anything you cannot verify as 未確認 but still include it; missing sources are not a reason to leave something out.\n';
      out += '[Language] Write the answers in Japanese. Keep nursing terms as they are (看護問題, ヘンダーソンの14項目, OP/TP/EP).\n';
      out += '[Delivery] Return the answer as a downloadable Markdown (.md) file if you can create files; otherwise split the answer into parts of at most about 4 topics each and label them Part 1/N, 2/N… so that nothing is cut off. Keep every number, unit, day count and source exactly as written; do not summarize at the end.\n';
      out += '[Answer format] Use exactly this template, once per topic, in the same order as the topic list. Be concise; do not pad.\n';
      out += '  Topic: 「term」\n';
      out += '  1. 内容: 1-3 sentences, general facts only.\n';
      out += '  2. ヘンダーソン14項目: item numbers with a short reason for each.\n';
      out += '  3. 因果: cause → intermediate change → result (only if known).\n';
      out += '  4. 看護: OP (observe) / TP (care) / EP (educate), a few short points each.\n';
      out += '  5. 出典: title, edition, page / guideline name, year.\n';
      out += '  6. 範囲: conditions or exceptions where it does not apply.\n';
      out += '  Write 不明 where unknown. Never fill gaps with guesses. Put added topics last, under the heading 追加提案.\n';
      const src = krSourceText(cp);
      if (src) out += `\n[Original record before classification (names and dates masked)]\nUse it only to understand the context of the topics; do not answer about this patient.\n\n${src}\n`;
      out += '\n[Topics] 記録 shows how the term was used in the record (names and dates masked).\n';
      let n = 0;
      Object.keys(label).forEach(k => {
        const list = Array.from(groups.values()).filter(g => g.purpose === k).slice(0, 30);
        if (!list.length) return;
        out += `\n【${label[k]}】\n`;
        list.forEach(g => {
          out += `${++n}. 「${g.term}」${g.count > 1 ? `（${g.count}か所）` : ''}：${g.aspects.join(' ／ ')}\n`;
          if (g.context.length) out += `   記録: ${g.context.join(' | ')}\n`;
        });
      });
      // v.285: 看護計画・関連図の知識（症状の原因・要因・経過の読み方）は、注意機構に取り込める書式でも返してもらう
      if (typeof ctxProposalGuideText === 'function' && Array.from(groups.values()).some(g => g.purpose !== 'tag')) out += ctxProposalGuideText();
      return out;
    }
    function patientOwnText(cp) {
      const items = ((cp && cp.items) || []).filter(i => i && !i.deleted && !i.diseaseGeneral && i.text).map(i => i.text);
      const notes = ((cp && cp.referenceNotes) || []).map(n => `${n.title || ''}\n${n.text || ''}`);
      return [String((cp && cp.sourceText) || ''), ...items, ...notes].join('\n').normalize('NFKC');
    }
    function foreignTermsInText(cp, text) {
      const own = patientOwnText(cp);
      const body = String(text || '').replace(/<[^>]*>/g, ' ').normalize('NFKC');
      return GEN_FOREIGN_TERMS.filter(([re]) => re.test(body) && !re.test(own)).map(([, name]) => name);
    }
    // Start a generation for a patient. The ticket pins patient ID and source revision at request time.
    function beginGeneration(cp, step) {
      return { patientId: cp.id, sourceRev: sourceRevisionOf(cp), step: String(step || ''), startedAt: new Date().toISOString() };
    }
    // Commit a (possibly late) response. It is written only to the patient that requested it, only if that patient's
    // source is unchanged, and never to whichever patient happens to be current.
    function commitGeneratedResult(ticket, field, value) {
      const patients = (typeof globalAppData !== 'undefined' && globalAppData.patients) || [];
      const target = ticket && patients.find(p => p.id === ticket.patientId);
      if (!target) return { ok: false, reason: 'patient-missing', message: '生成を依頼した患者が見つからないため、結果を保存しませんでした' };
      if (sourceRevisionOf(target) !== ticket.sourceRev) return { ok: false, reason: 'source-changed', message: '生成中に元の記録が変わったため、結果を保存しませんでした。もう一度生成してください' };
      const foreign = foreignTermsInText(target, value);
      if (foreign.length >= 2) return { ok: false, reason: 'foreign-terms', message: 'この患者の記録にない内容が含まれるため、結果を保存しませんでした' };
      target[field] = value;
      if (!target.generatedMeta || typeof target.generatedMeta !== 'object') target.generatedMeta = {};
      target.generatedMeta[field] = { patientId: target.id, sourceRev: ticket.sourceRev, at: new Date().toISOString() };
      return { ok: true };
    }
    // Status of one stored generated result for the patient being shown or exported.
    function generatedResultStatus(cp, field) {
      const value = cp && cp[field];
      if (!value || (typeof value === 'string' && !value.trim())) return { ok: false, empty: true };
      const meta = cp.generatedMeta && cp.generatedMeta[field];
      if (meta) {
        if (meta.patientId !== cp.id) return { ok: false, reason: 'patient-mismatch', message: '別の患者向けに作られた結果です' };
        if (meta.sourceRev !== sourceRevisionOf(cp)) return { ok: false, reason: 'source-changed', message: '作成後に元の記録が変わっています' };
      }
      const foreign = foreignTermsInText(cp, typeof value === 'string' ? value : JSON.stringify(value));
      if (foreign.length >= 2) return { ok: false, reason: 'foreign-terms', message: 'この患者の記録にない内容が含まれています', terms: foreign };
      return { ok: true, unbound: !meta };
    }
    function activeGeneratedResult(cp, field) {
      const st = generatedResultStatus(cp, field);
      return st.ok ? cp[field] : '';
    }
    function quarantinedGeneratedResults(cp) {
      return GENERATED_RESULT_FIELDS.map(f => ({ ...f, status: generatedResultStatus(cp, f.key) })).filter(f => !f.status.ok && !f.status.empty);
    }
    function quarantineNoticeText(cp) {
      const q = quarantinedGeneratedResults(cp);
      return q.length ? `※患者の記録と合わない生成結果（${q.map(f => `${f.label}：${f.status.message}`).join('／')}）は、再生成するまで出力から除外しました。元の記録と手編集は変更していません。` : '';
    }
    // Diagnosis candidates: keep only candidates whose name/evidence do not rely on another patient's findings.
    function activeDiagnosisCandidates(cp) {
      return ((cp && cp.diagnosisCandidates) || []).filter(c => foreignTermsInText(cp, [c && c.name, c && c.reason, ...(Array.isArray(c && c.evidence) ? c.evidence : [c && c.evidence])].join('\n')).length < 2);
    }
    // A care plan is active unless it is bound to a different patient or relies on findings absent from this patient's records.
    function carePlanProvenance(cp, plan) {
      if (plan && plan.patientId && plan.patientId !== cp.id) return { ok: false, message: '別の患者の看護計画です' };
      const foreign = cpForeignTermsAny(cp, plan);
      if (foreign.length >= 2) return { ok: false, message: 'この患者の記録にない内容が含まれています' };
      return { ok: true };
    }
    // Cross-section consistency check: warnings only, nothing is changed. Every generated plan must be complete and rest on the patient's own record.
    // Lab values are read together with the patient's background (disease, drugs, sex/age, pregnancy, kidney/liver). Source: 日本臨床検査医学会 2025 共用基準範囲（成人）+ 解釈補正の表（研究 2026-10）.
    // General condition: lab key + out of the adult common range (sex-specific where the table has it) + a background fact WRITTEN in the record.
    // Disease never replaces the reference range: it only adds interpretation conditions. Child values are not judged with adult ranges. Nothing is inferred from a lab value alone.
    const LAB_REFERENCE_TABLE = [
      { key: 'Hb', ageSpecific: true, re: /(?:\bHb|ヘモグロビン)\s*[:：]?\s*(\d+(?:\.\d+)?)/i, unit: 'g/dL', lo: { M: 13.7, F: 11.6 }, hi: { M: 16.8, F: 14.8 },
        ctx: { elder: '貧血を「加齢だから正常」としない', kidney: 'CKDで低下し得る（腎性貧血）', liver: '出血・栄養・脾機能などで低下し得る', preg: '血漿量の増加で低く見えやすい', drug: [/抗凝固|ワルファリン|NSAID|ロキソ|化学療法|抗がん/, '出血・骨髄抑制・薬剤の影響を確認する'] } },
      { key: 'Cre', ageSpecific: true, re: /(?:\bCre|\bCr\b|クレアチニン)\s*[:：]?\s*(\d+(?:\.\d+)?)/i, unit: 'mg/dL', lo: { M: 0.65, F: 0.46 }, hi: { M: 1.07, F: 0.79 },
        ctx: { elder: 'サルコペニアでは腎機能低下を過小評価し得るため、eGFRを併用する', kidney: '腎疾患の経過。eGFRと併用する', liver: '筋肉量が低いと低く見える場合がある', preg: 'GFR増加で低下傾向になる', drug: [/NSAID|ロキソ|利尿|造影|アミノグリコシド|バンコマイシン|ACE|ARB/, '腎毒性のある薬・脱水による上昇を確認する'] } },
      { key: 'K', ageSpecific: true, re: /(?:\bK\b|カリウム)\s*[:：]?\s*(\d+(?:\.\d+)?)/, unit: 'mmol/L', lo: { M: 3.6, F: 3.6 }, hi: { M: 4.8, F: 4.8 },
        ctx: { elder: '腎機能・薬剤の影響が大きい', kidney: '排泄低下で高Kになり得る', liver: '腎・利尿薬の影響を確認する', preg: '妊娠独自の「正常高K」は設定しない', drug: [/ACE|ARB|アルダクトン|スピロノラクトン|MRA|利尿|フロセミド|ラシックス|インスリン/, '薬剤による変動（ACE阻害薬/ARB/MRAで上昇、ループ・サイアザイドで低下、インスリンで細胞内移行）を確認する'] }, extra: '溶血による偽高値に注意' },
      { key: 'Na', re: /(?:\bNa\b|ナトリウム)\s*[:：]?\s*(\d{3})/, unit: 'mmol/L', lo: { M: 138, F: 138 }, hi: { M: 145, F: 145 },
        ctx: { elder: '口渇の低下や薬剤で異常になりやすい', kidney: '水排泄障害で低Naになり得る', liver: '腹水を伴う肝硬変で低Naになり得る', preg: '施設の基準と妊娠の生理を参照する', drug: [/利尿|SIADH|抗うつ|カルバマゼピン|嘔吐|下痢/, '利尿薬・SIADH関連薬・嘔吐下痢・高血糖の影響を確認する'] } },
      { key: 'CRP', re: /CRP\s*[:：]?\s*(\d+(?:\.\d+)?)/i, unit: 'mg/dL', lo: {}, hi: { M: 0.14, F: 0.14 },
        ctx: { elder: '症状が乏しくても感染を否定できない', kidney: '背景の炎症を考慮する', liver: '重い肝機能低下では反応の解釈に注意する', preg: '妊娠だけで感染と判定しない', drug: [/ステロイド|プレドニ|免疫抑制|生物学的製剤|化学療法/, '免疫抑制・ステロイドでは反応が鈍る場合がある'] } },
      { key: 'Alb', ageSpecific: true, re: /(?:\bAlb|アルブミン)\s*[:：]?\s*(\d+(?:\.\d+)?)/i, unit: 'g/dL', lo: { M: 4.1, F: 4.1 }, hi: {},
        ctx: { elder: '低値を「栄養だけ」としない', kidney: 'ネフローゼでは尿中への喪失', liver: '肝の合成能低下', preg: '希釈の影響', drug: [/輸液|点滴/, '輸液による希釈を考慮する'] } },
      { key: '血糖', re: /(?:空腹時血糖|血糖(?:値)?|\bBS\b|\bGlu\b)\s*[:：]?\s*(\d{2,4})/i, unit: 'mg/dL', lo: { M: 73, F: 73 }, hi: { M: 109, F: 109 },
        ctx: { dm: 'ケトン・pH・脱水の有無と合わせて確認する', elder: '低血糖の症状が非典型なことがある', kidney: 'インスリンの作用が延長しやすい', liver: '糖代謝・摂取の変動', preg: '妊娠の糖代謝は別の基準で評価する', drug: [/インスリン|ステロイド|SU薬|スルホニル|経口血糖/, 'ステロイドで上昇、インスリン等で低下、感染・ストレスで上昇する影響を確認する'] }, extra: '糖尿病の診断の臨床判断値とは別' },
      { key: 'HbA1c', re: /HbA1c\s*[:：]?\s*(\d+(?:\.\d+)?)/i, unit: '%', lo: {}, hi: { M: 6.2, F: 6.2 },
        ctx: { dm: '糖尿病の血糖管理の指標（直近約1〜2か月の平均を反映）。治療中の目標値は医師が個別に決め、非糖尿病の基準範囲とは別。低血糖の有無・食事・注射・自己管理の実施状況と合わせて確認する', elder: '貧血・CKDを考慮する', kidney: '腎性貧血・ESAなどで解釈が変わる', liver: '貧血・出血などで解釈が変わる', preg: '血糖管理をHbA1c単独にしない', drug: [/輸血|溶血|ESA|エリスロポエチン/, '輸血・溶血・出血で赤血球の寿命が変わると解釈が変わる'] } },
      { key: 'pH', re: /\bpH\s*[:：]?\s*(\d\.\d+)/i, unit: '', lo: { M: 7.35, F: 7.35 }, hi: { M: 7.45, F: 7.45 },
        ctx: { dm: '糖尿病ではケトアシドーシスの可能性を血糖・ケトン・HCO3・呼吸数と合わせて確認する（診断名と検査値の整合は、記録された項目だけで見る。記録にない項目は推定しない）', elder: 'PaCO2・HCO3-と組み合わせて解釈する', kidney: '代謝性アシドーシス', liver: '重症病態では乳酸などと合わせる', preg: '妊娠は呼吸の生理が変わる', drug: [/インスリン|ケトン|DKA/, '呼吸不全・DKA・腎不全・嘔吐などの原因を確認する'] } },
      { key: 'WBC', ageSpecific: true, re: /(?:\bWBC|白血球)\s*[:：]?\s*(\d+(?:\.\d+)?)/i, unit: '×10^3/μL', lo: { M: 3.3, F: 3.3 }, hi: { M: 8.6, F: 8.6 },
        ctx: { elder: '感染でも反応が乏しいことがある', kidney: '', liver: '脾機能亢進などで低下し得る', preg: '妊娠では生理的に増加する', drug: [/ステロイド|化学療法|抗がん|免疫抑制/, 'ステロイドで上昇、化学療法で低下する影響を確認する'] }, extra: '分画も必要' },
      { key: 'PT-INR', ageSpecific: true, re: /(?:PT-?INR|\bINR)\s*[:：]?\s*(\d+(?:\.\d+)?)/i, unit: '', lo: {}, hi: { M: 1.1, F: 1.1 },
        ctx: { elder: '', kidney: 'DOACの蓄積は腎機能に依存するが、INRで管理する薬ではない', liver: '凝固因子の合成低下で延長する', preg: '妊娠の凝固の変化をINR単独で評価しない', drug: [/ワルファリン|ワーファリン|抗凝固/, '抗凝固療法中の目標値は別に定められており、この基準範囲は目標ではない'] } },
      { key: 'BNP', ageSpecific: true, re: /\bBNP\s*[:：]?\s*(\d+(?:\.\d+)?)/i, unit: 'pg/mL', lo: {}, hi: { M: 18.4, F: 18.4 },
        ctx: { elder: '年齢で高くなり得る', kidney: '腎機能低下で高くなり得る', liver: '', preg: '妊娠・周産期は臨床背景を考慮する', drug: [/心房細動|心不全|肥満/, '心不全・心房細動・腎機能・肥満などと合わせて解釈する'] }, extra: '心不全の診断は症状・画像と統合する' },
      { key: 'AST', ageSpecific: true, re: /\bAST\s*[:：]?\s*(\d+(?:\.\d+)?)/i, unit: 'U/L', lo: {}, hi: { M: 30, F: 30 },
        ctx: { elder: '筋量・多疾患を考慮する', kidney: '', liver: '肝障害で上昇。末期では値だけで重症度は分からない', preg: '妊娠特有の肝疾患に注意', drug: [/スタチン|抗菌|抗結核|アセトアミノフェン|化学療法/, '薬剤性の肝障害・筋障害を確認する'] }, extra: '筋由来でも上昇する' },
      { key: 'ALT', ageSpecific: true, re: /\bALT\s*[:：]?\s*(\d+(?:\.\d+)?)/i, unit: 'U/L', lo: {}, hi: { M: 42, F: 23 },
        ctx: { elder: '', kidney: '', liver: '肝障害で上昇', preg: '妊娠特有の肝疾患に注意', drug: [/スタチン|抗菌|抗結核|アセトアミノフェン|化学療法/, '薬剤性肝障害を確認する'] } },
      { key: 'TSH', ageSpecific: true, re: /\bTSH\s*[:：]?\s*(\d+(?:\.\d+)?)/i, unit: 'μIU/mL', lo: { M: 0.61, F: 0.61 }, hi: { M: 4.23, F: 4.23 },
        ctx: { elder: '非甲状腺疾患・薬剤を考慮する', kidney: '', liver: '重い全身疾患では解釈に注意する', preg: '妊娠の時期別の基準を使う', drug: [/アミオダロン|ステロイド|甲状腺/, '甲状腺疾患・アミオダロン・ステロイドなどの影響を確認する'] }, extra: '中枢性疾患では通常の解釈が変わる' }
    ];
    function labBackgroundContext(cp) {
      const text = [cp.sourceText || '', ...(cp.items || []).filter(i => i && !i.deleted).map(i => i.text)].join('\n').normalize('NFKC').replace(/[歲嵗]/g, '歳');
      const ageM = text.match(/(\d{1,3})\s*歳(?!時|の頃|ごろ|前)/);
      const age = ageM ? +ageM[1] : null;
      const sex = /女児|女性|女の子|褥婦|産褥|妊婦|妊娠/.test(text) ? 'F' : /男児|男性|男の子/.test(text) ? 'M' : '';
      const has = re => re.test(text);
      return {
        text, age, sex, child: age !== null && age < 18, elder: age !== null && age >= 65,
        kidney: has(/腎不全|腎機能(?:低下|障害)|透析|CKD|腎症|ネフローゼ/), liver: has(/肝炎|肝硬変|肝機能障害|肝がん|肝癌/), preg: has(/妊娠|妊婦|産褥|褥婦|周産期/),
        dm: has(/糖尿病/), insulin: has(/インスリン/), cancer: has(/がん|癌|白血病|リンパ腫|化学療法/), infection: has(/感染|肺炎|発熱|敗血症/), heart: has(/心不全|心筋梗塞|不整脈/), diuretic: has(/利尿薬|フロセミド|ラシックス/)
      };
    }
    function labLatestValue(text, re) {
      let last = null; const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'); let m;
      while ((m = g.exec(text))) last = parseFloat(m[1]);
      return last;
    }
    // 検査値の基準の一本化の入口: 充足判定側（LAB_STANDARDS）の判定が、共通基準範囲表（LAB_REFERENCE_TABLE）と食い違うかを返す。
    // 単位が揃わない・表にない・値がないときは null（比較しない）。性別が不明なら、広い方の範囲（背景メモと同じ扱い）で見る。
    function labTableStatus(key, value, unit, sex) {
      const row = LAB_REFERENCE_TABLE.find(x => x.key === key);
      const norm = u => String(u || '').replace(/mEq\/L/i, 'mmol/L').replace(/\s/g, '');
      if (!row || typeof value !== 'number' || norm(row.unit) !== norm(unit)) return null;
      const pick = (o, wantMin) => { const a = o.M, b = o.F; if (a === undefined && b === undefined) return null; if (sex === 'M') return a; if (sex === 'F') return b; return wantMin ? Math.min(a, b) : Math.max(a, b); };
      const lo = pick(row.lo, true), hi = pick(row.hi, false);
      return lo !== null && value < lo ? 'low' : hi !== null && value > hi ? 'high' : 'normal';
    }
    function labBackgroundNotes(cp) {
      const c = labBackgroundContext(cp), t = c.text, out = [];
      const who = c.age !== null ? `${c.age}歳${c.sex === 'F' ? '女性' : c.sex === 'M' ? '男性' : ''}` : (c.sex === 'F' ? '女性' : c.sex === 'M' ? '男性' : '');
      LAB_REFERENCE_TABLE.forEach(row => {
        const v = labLatestValue(t, row.re);
        if (v === null) return;
        const pick = (o, wantMin) => { const a = o.M, b = o.F; if (a === undefined && b === undefined) return null; if (c.sex === 'M') return a; if (c.sex === 'F') return b; return wantMin ? Math.min(a, b) : Math.max(a, b); };
        let lo = pick(row.lo, true), hi = pick(row.hi, false), recRange = false;
        // v.280: the reference range written on the record itself (基準値: a〜b) is used before the common table — it is the range of the laboratory that measured the value.
        try { const mm = t.match(row.re); const near = mm ? t.slice(mm.index, mm.index + mm[0].length + 70) : ''; const rr = near.match(/基準値\s*[:：]\s*(\d+(?:\.\d+)?)\s*[〜~～-]\s*(\d+(?:\.\d+)?)/); if (rr) { lo = Number(rr[1]); hi = Number(rr[2]); recRange = true; } } catch (e) { /* keep the table range */ }
        const dir = lo !== null && v < lo ? '低い' : hi !== null && v > hi ? '高い' : '';
        const u = row.unit ? ` ${row.unit}` : '';
        const rng = `${lo !== null ? lo : ''}${lo !== null && hi !== null ? '–' : ''}${hi !== null ? (lo === null ? '≤' : '') + hi : ''}${u}`;
        const parts = [];
        if (c.child && row.ageSpecific) { if (!dir) return; out.push(`${row.key} ${v}：小児は成人の基準範囲を使わず、年齢別の基準で評価する`); return; }
        if (!dir) return;
        if (c.dm && row.ctx.dm) parts.push(row.ctx.dm);
        if (c.elder && row.ctx.elder) parts.push(row.ctx.elder);
        if (c.kidney && row.ctx.kidney) parts.push(row.ctx.kidney);
        if (c.liver && row.ctx.liver) parts.push(row.ctx.liver);
        if (c.preg && row.ctx.preg) parts.push(row.ctx.preg);
        if (row.ctx.drug && row.ctx.drug[0].test(t)) parts.push(row.ctx.drug[1]);
        if (!parts.length) return;
        out.push(`${row.key} ${v}：${who ? who + 'の' : ''}${recRange ? '記録の基準値' : '成人の共通基準範囲'}（${rng}）より${dir}。${parts.join('。')}${row.extra ? '（' + row.extra + '）' : ''}。基準範囲は病態で置き換えず、解釈の条件として扱う`);
      });
      return out;
    }
    // Drug classes in use → what to observe and which lab values relate. No dosing advice. A class does not mean a side effect: use + sign/lab change + timing together make the link strong.
    const DRUG_CLASS_OBSERVATION = [
      ['利尿薬', /利尿薬|フロセミド|ラシックス|トルバプタン|スピロノラクトン/, '体重、尿量、血圧、口渇、浮腫、転倒', 'Na・K・Cr'],
      ['抗凝固薬', /抗凝固|ワルファリン|ワーファリン|DOAC|エリキュース|イグザレルト|リクシアナ|ヘパリン/, '皮下出血、血尿、黒色便、意識の変化、転倒', 'Hb・血小板・Cr・肝機能（ワルファリンはPT-INR）'],
      ['ステロイド', /ステロイド|プレドニ|デキサメタゾン|ヒドロコルチゾン/, '体温、感染、血糖、血圧、気分、骨折のリスク', '血糖・WBC・Na/K'],
      ['インスリン', /インスリン/, '食事量、意識、発汗、振戦、血糖、腎機能', '血糖・HbA1c・K'],
      ['降圧薬', /降圧薬|ARB|ACE阻害|カルシウム拮抗|β遮断|ベータ遮断|アムロジピン/, '血圧、立ち上がったときの症状、脈拍、転倒', 'Cr・K・Na（クラスごとに）'],
      ['抗菌薬', /抗菌薬|抗生剤|抗生物質|セフェム|ペニシリン|フロモキセフ/, '発疹、呼吸、便の状態、発熱の経過', 'Cr・AST/ALT・血算'],
      ['化学療法薬', /化学療法|抗がん薬|抗癌剤|抗がん剤/, '発熱、出血、口腔、摂取、薬ごとの症状', 'WBC・好中球・Hb・血小板・Cr・肝機能'],
      ['オピオイド', /オピオイド|モルヒネ|オキシコドン|フェンタニル|オキノーム/, '痛み、意識、呼吸数、便通、吐き気', '腎機能・肝機能（薬により異なる）'],
      ['向精神薬', /向精神薬|抗精神病|抗うつ|睡眠薬|眠剤|ベンゾジアゼピン|リチウム/, '意識、歩行、血圧、食事・体重、精神症状', '血糖・脂質・Na・肝腎機能・必要時ECG'],
      ['NSAIDs', /NSAID|ロキソプロフェン|ロキソニン|ジクロフェナク|イブプロフェン|セレコキシブ/, '胃腸症状、出血、尿量、浮腫、血圧', 'Hb・Cr・K']
    ];
    function drugClassNotes(cp) {
      const t = [cp.sourceText || '', ...(cp.items || []).filter(i => i && !i.deleted).map(i => i.text)].join('\n').normalize('NFKC');
      return DRUG_CLASS_OBSERVATION.filter(r => r[1].test(t)).map(r => `${r[0]}：観察＝${r[2]}／関連する検査値＝${r[3]}`);
    }
    function cpConsistencyWarnings(cp) {
      const out = [];
      carePlanList(cp).forEach((p, n) => {
        const name = p.problem ? `#${n + 1} ${p.problem}` : `#${n + 1}（問題名なし）`;
        if (!String(p.problem || '').trim()) out.push(`${name}：問題名が空のため、完成した計画として扱えません`);
        else if (!String(p.goalLong || '').trim() && !String(p.goalShort || '').trim()) out.push(`${name}：目標が空です`);
        else if (!(p.op || []).length && !(p.tp || []).length && !(p.ep || []).length) out.push(`${name}：OP・TP・EPが空です`);
        const foreign = cpForeignTermsAny(cp, p);
        if (foreign.length) out.push(`${name}：この患者の記録にない用語（${foreign.slice(0, 4).join('・')}）が含まれています。記録と照らして確認してください`);
        if ((p.evidence || []).length === 0 && ['rules', 'map'].includes(p.source)) out.push(`${name}：根拠データが空です`);
      });
      return out;
    }
    function cpForeignTermsAny(cp, plan) {
      const body = [plan.problem, plan.goalLong, plan.goalShort, ...(plan.op || []), ...(plan.tp || []), ...(plan.ep || []), ...(plan.evidence || []), ...(plan.reasons || []).map(r => r && r.text)].join('\n');
      return foreignTermsInText(cp, body);
    }

    function cpResolvePlanId(cp, id) {
      let cur = id, n = 0;
      while (cp.carePlans && cp.carePlans[cur] && cp.carePlans[cur].deleted && cp.carePlans[cur].mergedInto && n++ < 5) cur = cp.carePlans[cur].mergedInto;
      return getCarePlan(cp, cur) ? cur : null;
    }
    function cpSanitizeRefs(cp) {
      const list = carePlanList(cp);
      let removed = 0;
      list.forEach(p => {
        const refs = [];
        (p.refs || []).forEach(r => {
          const id = r && cpResolvePlanId(cp, r.id);
          if (!id || id === p.id || !String(r.why || '').trim()) { removed++; return; }
          if (!refs.some(x => x.id === id)) refs.push({ id, why: r.why });
        });
        p.refs = refs;

        ['op', 'tp', 'ep'].forEach(f => {
          p[f] = p[f].map(line => line.replace(/[（(][^（）()]*「([^」]+)」の計画[^（）()]*[）)]/g, (m, name) => {
            const key = cpNorm(name).replace(/\s/g, '');
            const ok = list.some(q => q.id !== p.id && (cpNorm(q.problem).replace(/\s/g, '').includes(key) || key.includes(cpNorm(q.problem).replace(/\s/g, '').replace(/リスク状態$/, ''))));
            if (!ok) removed++;
            return ok ? m : '';
          }).trim());
        });
      });
      return removed;
    }

    function cpLinkRelatedPlans(cp) {
      const list = carePlanList(cp);
      const gluPlan = list.find(p => (cpDomainOf(p) || {}).key === 'glu');
      const anx = list.find(p => (cpDomainOf(p) || {}).key === 'anx');
      if (gluPlan && anx && /低血糖/.test(cpEvidenceTexts(cp).all) && !(anx.refs || []).some(r => r.id === gluPlan.id)) anx.refs = [...(anx.refs || []), { id: gluPlan.id, why: '低血糖が起きたときの対処手順の説明は、この計画で行う' }];
    }

    const CP_PLACEHOLDER = /患者の状態に合わせて|を和らげる援助|(?:状態|様子)を観察する。?$|経過を(?:見る|みる)。?$|検査値を確認する。?$|(?:状態|経過)を確認する。?$|数日以内に/;
    function cpModelOrFallback(cp, p) {
      let m = reviewCarePlan(cp, p).model;
      const dm = !m && cpDomainOf(p);
      if (dm && dm.op) {
        const c0 = cpRecordContext(cp);
        const topic = dm.op[0]?.[0] || p.problem;
        const care = (cp.items || []).find(i => !i.deleted && i.type === 'o' && dm.words.test(i.text || '') && /介助|見守|清拭|更衣|練習|ケア.*実施/.test(i.text || '') && !/明日|予定|禁止|中止|抜去|OFF/.test(i.text || ''));
        m = { goalLong: '', goalShort: dm.goal ? dm.goal(c0) : '', op: dm.op.slice(0, 5).map(([l]) => `${l}を観察する`),
          tp: [care ? `現在の指示・制限を確認して、記録にある「${care.text}」の援助を行い、実施前後の症状・反応を記録する` : '援助が必要になる場面と本人の希望を確認し、現在の治療・活動上の制限（医師の指示）を踏まえて、実施する援助の手順とタイミングを決める', `「${topic}」の変化があったときは、本人の訴えと観察内容を担当看護師・医師に報告し、対応後の反応を確認する`],
          ep: [`「${topic}」について、気になる変化があれば我慢せず看護師に伝えるよう説明し、伝える方法（ナースコールなど）を本人と確認する`, '実施する援助の目的と注意点を説明し、本人・家族の理解の程度を本人の言葉で確認して、不明な点に答える'],
          fallback: true };
      }
      if (cpIsRisk(p)) { const g = cpRiskGoalFor(p, cpRecordContext(cp)); m = { goalLong: g.long, goalShort: g.short, op: (m && m.op) || [], tp: (m && m.tp) || [], ep: (m && m.ep) || [] }; }
      return m;
    }

    function regenerateCarePlanSections(cp, plan) {
      const m = cpModelOrFallback(cp, plan);
      plan.goalLong = (m && m.goalLong) || ''; plan.goalShort = (m && m.goalShort) || '';
      ['op', 'tp', 'ep'].forEach(k => { plan[k] = m && m[k] ? [...m[k]] : []; });
      plan.genKey = cpPlanKey(plan);
      plan.userEdited = false;
      plan.genVersion = CP_GEN_VERSION;
      plan.updatedAt = new Date().toISOString();
      return plan;
    }

    const CP_ACTUAL_MARKERS = { nutr: /毎食7割以上/, act: /活動耐性|病棟のトイレまで歩け|休憩を入れながら/, ileus: /排ガスがあり、腹部膨満・嘔吐が見られない/ };
    function cpPlanIncoherent(plan) {
      const body = cpNorm([plan.goalLong, plan.goalShort, ...plan.op, ...plan.tp, ...plan.ep].join('\n'));
      const dom = cpDomainOf(plan);
      if (cpIsRisk(plan) && dom && CP_ACTUAL_MARKERS[dom.key] && CP_ACTUAL_MARKERS[dom.key].test(body)) return true;
      if (cpIsRisk(plan) && /(?:リスク(?:状態)?|おそれ)が?(?:改善|軽減|解消)|(?:観察|検査|記録)の?値が?改善に向かう|欲求が自分で満たせる/.test(body)) return true;
      if (CP_PLACEHOLDER.test(body)) return true;
      if (plan.genKey && plan.genKey !== cpPlanKey(plan)) return true;
      return false;
    }

    // v.280: the reason of the order is told as a judgement (生命への影響・発生しやすさ・経過を踏まえた優先).
    function cpPriorityText(r) {
      const t = String(r || '').replace(/ため、この順番にしました$/, '').replace(/から、この順番にしました$/, '').replace(/を踏まえた順番にしました$/, '').trim();
      if (!t) return '';
      return /[ことでる]$/.test(t) && !/を踏まえ/.test(t) ? `${t}ことから、優先して計画する` : `${t}を踏まえて優先する`;
    }
    function cpRecSnip(cp, re, max = 36, skipRe = null) {
      const items = ((cp && cp.items) || []).filter(i => i && !i.deleted && !i.aiSuggested && !i.diseaseGeneral && i.text && i.type !== 'unnecessary');
      for (const i of items) {
        if (skipRe && skipRe.test(`${i.fieldLabel || ''}${i.text}`)) continue;
        const t = cpNorm(i.text).replace(/\s+/g, ' ');
        const m = t.match(new RegExp('[^。\\n、「」]{0,' + Math.floor(max / 2) + '}(?:' + re.source + ')[^。\\n、「」]{0,' + Math.floor(max / 2) + '}'));
        // v.280: the label 「予定術式」 and the scheduled-day note (入院翌々日) are not part of what the evidence says; the operation is quoted by its name.
        if (m) return m[0].replace(/予定術式\s*[:：]?\s*/g, '').replace(/[（(][^）)]*(?:入院|翌|日)[^）)]*[）)]/g, '').replace(/\s*\+\s*/g, '・').trim();
      }
      return '';
    }
    function cpRiskEvidence(cp, plan) {
      const d = cpDomainOf(plan);
      if (!d) return [];
      const fam = /家族|祖父|祖母/;
      const S = (re, label, max) => { const t = cpRecSnip(cp, re, max || 36, fam); return t ? `${label}：${t}` : ''; };
      let list = [];
      if (d.key === 'ileus') list = [S(/胃(?:全摘|切除|亜全摘)[^\s。]{0,16}|(?:開腹|腹腔鏡下)[^\s。、]{0,14}(?:術|切除)/, '手術の内容', 44), S(/再建|R-?Y|吻合/, '再建・吻合'), S(/全身麻酔|挿管/, '麻酔'), S(/PCA|硬膜外|フェンタニル|モルヒネ|オピオイド|オキシコドン/, '術後の鎮痛（オピオイドなど）'), S(/床上安静|ベッド上安静|安静度/, '術後の活動の指示')];
      else if (d.key === 'inf') list = [S(/創部|手術創|ガーゼ|ドレッシング/, '手術創'), S(/ドレーン/, 'ドレーン（排液の経路）', 40), S(/点滴|CV|中心静脈|末梢ライン|ルート|硬膜外カテーテル/, /硬膜外/.test(cpEvidenceTexts(cp).all) ? '血管内・硬膜外のライン' : '血管内のライン'), S(/膀胱留置|バルーン|尿道カテーテル/, '尿道カテーテル')];
      else if (d.key === 'nutr') list = [S(/体重[^。\n]{0,6}\d+(?:\.\d+)?\s*kg\s*(?:減|低下|減少)|\d+\s*(?:か月|ヶ月|週間?)[^。\n]{0,8}\d+(?:\.\d+)?\s*kg\s*(?:減|低下)/, (cpRecordContext(cp).surgical ? '術前' : '入院前') + 'からの体重の変化', 40), S(/食習慣|間食|偏食|嗜好品?[^。\n]{0,4}(?:甘|菓子|間食)|食欲|食事[^。\n]{0,6}(?:回数|量|時間|不規則)/, (cpRecordContext(cp).surgical ? '術前' : '入院前') + 'の食事の状況', 40), S(/絶飲食|絶食|NPO|禁食/, (cpRecordContext(cp).surgical ? '術前後の' : '') + '絶飲食（指示。栄養不良の証拠ではない）')];
      else if (d.key === 'act') list = [S(/床上安静|ベッド上安静|安静度|臨時指示/, '指示された安静度', 40), S(/ADL[^。\n]{0,10}自立|自立[^。\n]{0,6}(?:歩行|生活)|仕事|家事|歩行|運動習慣/, '術前の活動レベル（ADL）', 40), S(/離床|術後\s*\d+\s*日目まで/, '離床の予定・期間', 36)];
      else if (d.key === 'resp') list = [S(/全身麻酔|挿管/, '麻酔'), S(/喫煙|タバコ/, '喫煙'), S(/浅い|浅呼吸/, '呼吸の様子'), S(/酸素/, '酸素'), S(/FEV1?|1秒率|呼吸機能/, '呼吸機能検査')];
      return list.filter(Boolean);
    }
    // v.307: 記録にない器具・処置（ドレーン・硬膜外・PCA）の語を、自動作成の計画の行から外す。外すと意味がなくなる行は除く（各欄に1行は残す）
    const CP_DEVICE_WORDS = [
      { re: /ドレーン/, has: /ドレーン|SBチューブ|SB\s*バック|J-?VAC|排液/, strip: [/・ドレーン(?=類)/g, /(?:・|、)?ドレーン(?:類)?(?=・|、|など|類|）|\)|を|の)/g, /ドレーン(?:類)?・/g] },
      { re: /硬膜外|PCA/, has: /硬膜外|PCA/, strip: [/(?:・|、)?(?:硬膜外(?:カテーテル)?|PCA)(?=・|、|など|）|\))/g, /(?:硬膜外(?:カテーテル)?|PCA)・/g] }
    ];
    function cpAdaptDeviceWords(cp, plan) {
      const rec = cpEvidenceTexts(cp).all;
      ['op', 'tp', 'ep'].forEach(k => {
        const list = plan[k] || [];
        if (!list.length) return;
        const out = [];
        list.forEach(line => {
          let x = String(line);
          CP_DEVICE_WORDS.forEach(w => { if (w.re.test(x) && !w.has.test(rec)) w.strip.forEach(r => { x = x.replace(r, ''); }); });
          x = x.replace(/（\s*など）|\(\s*など\)/g, '').replace(/（\s*）|\(\s*\)/g, '').replace(/・・+/g, '・').replace(/([（(])・/g, '$1').replace(/・([）)])/g, '$1').replace(/^・|・(?=を|の|など)/g, '');
          if (CP_DEVICE_WORDS.some(w => w.re.test(x) && !w.has.test(rec))) return; // 外せないときは行ごと除く
          out.push(x);
        });
        if (out.length) plan[k] = out;
      });
    }
    function cpApplyRiskEvidence(cp, plan) {
      if (!plan || plan.userEdited || plan.evRefined) return;
      const rk = cpRiskEvidence(cp, plan);
      if (!rk.length) return;
      const d = cpDomainOf(plan);
      const keep = (plan.evidence || []).filter(e => {
        const x = cpNorm(e);
        if (d && d.key === 'ileus' && /^創部痛/.test(x) && rk.length >= 2) return false;
        if (d && d.key === 'nutr' && /^身長/.test(x) && x.length > 36) return false;
        return true;
      // v.307: 手術をしていない患者に「術後の影響」とは書かない
      }).map(e => /^(?:WBC|CRP|Alb|TP)\b/.test(cpNorm(e)) ? `参考：${e}（${cpRecordContext(cp).surgical ? '術後の影響' : '治療や体液の状態の影響'}を受けるため、単独では判断しない）` : e);
      const seen = new Set();
      const _evAll = [...rk, ...keep].filter(e => { const k = cpNorm(e).replace(/\s+/g, ''); if (seen.has(k)) return false; seen.add(k); return true; });
      const _evOk = _evAll.filter(e => typeof cvEvidenceRelevant !== 'function' || cvEvidenceRelevant(plan.problem, e));
      // 関連する根拠が1件も残らないときは、元の根拠を残したうえで「根拠が弱い」印を付ける（黙って空にしない）
      plan.evidenceWeak = !_evOk.length && _evAll.length > 0;
      plan.evidence = _evOk; // 関係のない根拠（例：脱臼リスクにHb）は、1件も関連がなくても残さない
      plan.evRefined = true;
    }

    function cpLineKey(t) {
      const x = cpNorm(t).replace(/[（(][^）)]*[）)]/g, '').replace(/\s+/g, '');
      return x;
    }
    function cpSimilar(a, b) {
      const ka = cpLineKey(a), kb = cpLineKey(b);
      if (!ka || !kb) return false;
      if (ka === kb || ka.includes(kb) || kb.includes(ka)) return true;

      const lab = /WBC|CRP|白血球|炎症反応/;
      if (lab.test(a) && lab.test(b) && /観察|推移|検査値|評価/.test(a) && /観察|推移|検査値|評価/.test(b)) return true;
      const bg = s => { const o = new Set(); for (let i = 0; i < s.length - 1; i++) o.add(s.slice(i, i + 2)); return o; };
      const A = bg(ka), B = bg(kb); let inter = 0; A.forEach(g => { if (B.has(g)) inter++; });
      return inter / Math.max(1, Math.min(A.size, B.size)) >= 0.8;
    }
    function cpDedupeLines(lines) {
      const out = [];
      (lines || []).forEach(l => {
        const k = out.findIndex(o => cpSimilar(o, l));
        if (k < 0) out.push(l);
        else if (cpNorm(l).length > cpNorm(out[k]).length) out[k] = l;
      });
      return out;
    }
    function cpDedupePlanLines(plan) {
      if (!plan || plan.userEdited) return 0;
      let n = 0;
      ['op', 'tp', 'ep'].forEach(k => { const a = plan[k] || []; const b = cpDedupeLines(a); if (b.length < a.length) { n += a.length - b.length; plan[k] = b; } });
      return n;
    }

    // v.205: 自動作成した計画の完全性判定。問題文・根拠・目標・OP/TP/EP・関連ニードが揃わない計画は「計画作成済み」にせず「下書き（要確認）」とする。
    const CP_GENERIC_TP = /本人の希望を確認し|患者の希望を確認し担当看護師|現在の治療・活動上の制限を担当看護師と照合/;
    function carePlanCompleteness(plan) {
      const miss = [];
      if (!plan.problem) miss.push('問題文がない');
      if (!(plan.evidence || []).length) miss.push('根拠（記録の出典）がない');
      if (!plan.goalShort || !CP_GOAL_MEASURE.test(plan.goalShort)) miss.push('短期目標がない、または測れる形でない');
      if (!plan.goalLong) miss.push('長期目標がない');
      ['op', 'tp', 'ep'].forEach(k => { if (!(plan[k] || []).length) miss.push(k.toUpperCase() + 'がない'); });
      if (!(plan.relatedNeeds || []).length) miss.push('関連するヘンダーソンの欲求がない');
      if ((plan.tp || []).length && plan.tp.every(t => CP_GENERIC_TP.test(t))) miss.push('TPが汎用文のみ');
      return miss;
    }
    // v.221: 短期目標だけがある自動計画に、一般条件で長期目標を補う（短期目標の期限句を外し、退院までその状態が安定して続くことを長期目標にする。新しい事実は足さない）
    function cpDeriveLongGoal(shortGoal) {
      const g = String(shortGoal || '').trim().replace(/[。.]$/, '');
      if (!g) return '';
      const rest = g.replace(/^(?:\d+日(?:後|間)?|\d+時間(?:後|以内)?|今日|明日|本日|[^、。]{0,10}まで)(?:まで)?に?、/, '');
      return `退院までに、${rest}状態が一時的でなく、入院中安定して続いている`;
    }
    function cpFinalizeAutoPlans(cp) {
      const ctx = cpRecordContext(cp);
      const txt = ctx.text;
      const pedi = /患児|川崎病|小児科|乳児|幼児|(?:^|\D)(?:[0-9]|1[0-4])歳/.test(txt);
      const fever = /(?:発熱|熱が(?:続|下が)|3[89]\.\d\s*[℃度])/.test(txt), poorIn = /(?:水分|摂取|食事|食欲)[^\n]{0,10}(?:十分でない|不足|少な|低下|進まない|ない|なく)|何も食べ/.test(txt), lowU = /尿量[^\n]{0,4}(?:減少|少な|低下)/.test(txt);
      const items = ((cp && cp.items) || []).filter(i => i && !i.deleted && i.text);
      const findEv = re => items.filter(i => re.test(i.text)).slice(0, 3).map(i => String(i.text).replace(/\s+/g, ' ').slice(0, 48));
      carePlanList(cp).forEach(p => {
        if (p.userEdited || !['rules', 'map', 'import', 'ai'].includes(p.source)) return;
        const set = (k, v) => { p[k] = v; p.autoRevised = true; };
        if (/体液量不足|脱水/.test(p.problem) && fever && poorIn && lowU) {
          set('problem', '体液量不足の可能性（高熱の持続・摂取不良・尿量減少があり、現在すでに水分が不足している疑い。確定診断ではない）');
          set('goalShort', '次の評価日までに、水分摂取量が医師の指示量（または年齢相当の必要量）に近づき、尿量・尿回数が減らず、口唇・口腔の乾燥が悪化しない');
          set('goalLong', '退院までに、解熱後も年齢相当の水分を自分で飲め、脱水を示す所見（体重減少・乾燥・尿量減少）がない');
          set('op', ['水分出納（IN/OUT）・尿量・尿回数・尿の色', '体重（毎日同じ条件で）', '口唇・口腔粘膜・皮膚の乾燥、涙・唾液の量、ツルゴール', '血圧・脈拍・末梢冷感・毛細血管再充満時間・活気', '体温の推移と発汗', 'BUN・Cr・Na・K・Ht・尿比重などの検査値（小児基準は施設基準を確認）']);
          set('tp', ['好みの飲み物・ゼリー・氷などを少量ずつ頻回に勧める（子どもの好きな容器・遊びを取り入れる）', '医師の指示に基づき輸液の速度・量を確認し、IN/OUTを記録する', '飲めない・尿が出ない・ぐったりしているときは医師へ報告し、輸液・水分量の見直しを相談する']);
          set('ep', ['保護者へ：水分・尿量を記録する意味と、口が乾く・尿が少ない・ぐったりするときの知らせ方を説明する', '子どもへ：「お口がかわくから少しずつ飲もうね」と年齢に合う言葉と絵で伝える']);
        } else if (pedi && /睡眠/.test(p.problem) && /かゆ|痒/.test(p.problem + (p.evidence || []).join(''))) {
          set('goalShort', '次の評価日までに、かゆみで目が覚める回数が減り、子ども本人（または保護者）が「夜によく眠れた」と言える');
          set('goalLong', '退院までに、かゆみのために眠れない夜がなくなり、日中の機嫌・遊びが保たれる');
          set('op', ['夜間の入眠時刻・覚醒回数と、覚醒したときのかゆみ・啼泣の有無', '掻破の様子・皮膚の状態（発疹の範囲・掻き傷）', 'かゆみの程度（フェイススケールや本人の言葉）', '日中の機嫌・眠気・遊びの様子']);
          set('tp', ['医師の指示に基づく外用薬・保湿・冷却の実施とその効果の確認', '爪を短く整え、手袋や肌ざわりのよい衣類で掻き傷を防ぐ', '室温・寝具・照明を整え、眠る前にぬり絵や絵本など落ち着く遊びを取り入れる']);
          set('ep', ['保護者へ：かゆみが強い時間帯の記録と、外用薬・保湿の方法を説明する', '子どもへ：かゆいときは掻かずに知らせるよう、絵や人形を使って説明する']);
        } else if (/心合併症|冠動脈/.test(p.problem)) {
          if (!(p.relatedNeeds || []).length) set('relatedNeeds', [1]);
          if (!(p.evidence || []).length) set('evidence', findEv(/川崎病|心エコー|冠動脈|アスピリン|ガンマグロブリン|IVIG/));
          set('problem', '心合併症（冠動脈病変）のリスク状態（川崎病の診断に基づく予測。現時点で冠動脈の異常所見は記録にない）');
          set('goalShort', '次の評価日までに、心拍・心音・顔色・胸痛や苦しがる様子に異常がなく、心エコーで冠動脈の異常所見がない');
          set('goalLong', '退院までに、心エコー所見の経過が医師から説明され、保護者が外来受診の時期と受診が必要な症状を言える');
          set('op', ['心拍数・脈拍・心音・血圧・SpO2・呼吸数', '顔色・冷汗・苦しがる様子・不機嫌（胸痛や不快のサイン）', '心エコーの冠動脈径（Z-score）・左室機能・僧帽弁逆流・心膜液と、心電図・BNP等の結果、医師の説明内容', '抗血小板薬（アスピリン等）の内服状況と出血傾向（鼻出血・紫斑・黒色便）']);
          set('tp', ['医師の指示に基づく抗血小板薬の確実な内服と、飲みやすい工夫（好きな飲み物・ゼリー）', '検査（心エコー）の前に年齢に合う説明を行い、泣かずに受けられる工夫（遊び・保護者の同席）をする', '安静度を医師に確認し、安静が必要な間も遊べる静かな遊びを用意する']);
          set('ep', ['保護者へ：心臓の検査の目的と、胸痛・顔色不良・ぐったりしたときの連絡方法を説明する', '保護者へ：冠動脈に異常がなくても医師が指定する時期の定期受診が必要なこと、解熱や発疹の消失だけで治癒としないことを説明する（受診時期の目安は発症後1・2・6か月、1年、5年。主治医の指示を優先）', ...(/アスピリン/.test(txt) ? ['保護者へ：アスピリン内服中は鼻出血・黒色便・紫斑に注意し、インフルエンザ・水痘が疑われるときは早めに受診して継続可否を医師に確認する'] : []), ...(/グロブリン|IVIG|ベニロン/.test(txt) ? ['保護者へ：大量グロブリン投与後は注射生ワクチンの時期を延期する場合があるため、接種医へ治療歴を伝える'] : []), '子どもへ：検査や薬が何のためかを絵や人形で簡単に伝える']);
        }
        if (!ctx.surgical) ['problem', 'goalShort', 'goalLong'].forEach(k => { if (/術前|術後/.test(p[k] || '')) { p[k] = p[k].replace(/術前の水準/g, '入院前の水準').replace(/術前/g, '入院前').replace(/術後/g, '治療後'); p.autoRevised = true; } });
        if (!ctx.surgical) ['op', 'tp', 'ep'].forEach(k => { p[k] = (p[k] || []).map(t => /術前|術後/.test(t) ? t.replace(/術前/g, '入院前').replace(/術後/g, '治療後') : t); });
        if (!String(p.goalLong || '').trim() && String(p.goalShort || '').trim()) { p.goalLong = cpDeriveLongGoal(p.goalShort); p.autoRevised = true; }
        const miss = carePlanCompleteness(p);
        p.draftReasons = miss;
        if (miss.length) { if (['planned', 'draft'].includes(p.status)) p.status = 'draft'; }
        else if (p.status === 'draft') p.status = 'planned';
      });
    }
    // v.265: patient-specific design of an auto-built plan — problem clarification, the basis of each section, evaluation indicators,
    // and a conditional oral-care line. Everything is read from the record/relation map; nothing is written as already done.
    const CP_ORAL_CARE_TP = '口腔ケア（誤嚥・肺炎の予防の一部として）：行う前に、意識の状態・嚥下の状態・咳嗽の力・本人が自分でできる範囲・誤嚥のリスク・絶飲食の指示・口腔内の状態（汚れ・乾燥・義歯）を確認する。そのうえで、食事の前後・就寝前・離床の前など生活の流れに合わせて、看護師が（本人ができる部分は本人に）、上体を起こせる安静度なら座位または上体挙上の姿勢で、歯みがき・うがいを行う（絶飲食やうがいができないときは、指示の範囲で湿らせたスポンジ等による清拭）。誤嚥させない姿勢と吸引の準備を整え、回数や使う物は指示・状態に合わせて決める。口腔ケアだけで肺炎を完全に防げるわけではなく、離床・排痰の援助と合わせて行う';
    // v.297: 引いた記録の表記を整える（●を除く、「喫煙：嗜好品:…」の二重の欄名を一つにする、切れた「」を閉じる）
    function cpBalanceQuote(t) {
      let x = String(t || '');
      const o = (x.match(/「/g) || []).length, c = (x.match(/」/g) || []).length;
      if (c > o && !/^「/.test(x)) x = '「' + x;
      else if (o > c) x = x.replace(/[。、]?$/, '」');
      return x;
    }
    function cpTidyText(t) { return (typeof natFact === 'function' ? natFact : (x => x))(String(t || '')).replace(/[●◎]\s*/g, '').replace(/^\s*[SOAP]\s*[)）]\s*/, '').replace(/^([^:：「」]{1,8}[：:])\s*[^:：、。（）「」]{1,6}[:：]\s*/, '$1'); }
    function cpClip(t, n) { return cpBalanceQuote(clauseClip(cpTidyText(t), n)); }
    // 根拠の見出しに引く援助の文は、最初のまとまり（10字以上・32字まで）だけにする
    function cpHead(t) {
      const cls = String(t || '').replace(/[（(][^）)]*[）)]/g, '').replace(/[「」]/g, '').split('、');
      let h = '';
      for (const c of cls) { h = h ? `${h}、${c}` : c; if (h.length >= 10) break; }
      return h.length > 32 ? h.slice(0, 32) : h;
    }
    function cpPlanMapNode(cp, plan) {
      try {
        const m = typeof rmMap === 'function' ? rmMap(cp) : null;
        if (!m) return null;
        const k = carePlanProblemKey(String(plan.problem).replace(/（候補）$/, ''));
        const node = m.nodes.find(n => n.type === 'nursing_problem' && carePlanProblemKey(n.label) === k);
        return node ? { map: m, node } : null;
      } catch (e) { return null; }
    }
    // v.283: 項目ごとの根拠。OP・TP・EPの一つ一つについて、「なぜそれをするのか」を一般的な看護の理由で書き、
    // 記録にその患者の事実（根拠データ・危険因子・徴候・本人の発言）があれば、それを添える。全項目に同じ一文を付けない。
    const CP_ITEM_WHY = [
      // OP（観察）
      { k: 'op', re: /SpO2|呼吸数|呼吸の深さ|酸素/, why: '無気肺・肺炎では呼吸数の増加や酸素化の低下が早く現れるため', fact: /SpO2|呼吸/ },
      { k: 'op', re: /呼吸音|副雑音/, why: '副雑音や呼吸音の減弱は、痰の貯留や無気肺の手がかりになるため', fact: /呼吸音|痰|咳/ },
      { k: 'op', re: /痰|喀出|喀痰/, why: '痰が出せないと気道に貯留し、無気肺・肺炎につながるため', fact: /痰|咳|喀/ },
      { k: 'op', re: /咳嗽の強さ|咳を我慢/, why: '痛みで咳を我慢すると排痰できず、呼吸器合併症の原因になるため', fact: /創部痛|咳|痛/ },
      { k: 'op', re: /体温|熱型|発熱/, why: '感染の徴候は発熱として現れるが、術後早期の発熱は侵襲反応との区別が必要なため', whyN: '感染の徴候は発熱として現れるため、熱型とほかの症状を合わせて評価する', fact: /BT|体温|熱/ },
      { k: 'op', re: /創部|刺入部|発赤|腫脹|熱感|滲出/, why: '感染や出血は創部の発赤・腫脹・熱感・滲出として早く現れるため', fact: /創部|腫脹|熱感|発赤/ },
      // v.303: 点滴・管を抜こうとする行動の観察は、排液の観察とは理由が違う
      { k: 'op', re: /抜こうとする|自己抜去|抜去しよう|抜いてしまう/, why: '点滴や管を自分で抜くと治療が中断し、出血や感染の原因にもなるため', fact: /点滴|ルート|ドレーン|抜去|せん妄|混乱/ },
      { k: 'op', re: /ドレーン|排液/, why: '排液の量・性状の変化は、出血や縫合不全などの術後合併症を疑う手がかりになるため', whyN: '管の閉塞や抜去、排液の変化は、治療を続けられるかと合併症を判断する手がかりになるため', fact: /ドレーン|排液|SB/ },
      { k: 'op', re: /疼痛|痛みの|NRS|ペインスケール/, why: '痛みは離床・深呼吸・睡眠・食欲を妨げ、鎮痛の効果と副作用の評価にも必要なため', fact: /痛|NRS/ },
      { k: 'op', re: /腹部膨満|腹痛|腸蠕動|排ガス|排便/, why: '腸管運動の回復の遅れや便秘は、腹部症状・排ガス・排便の変化として現れるため', fact: /排便|排ガス|腹部|腸蠕動/ },
      { k: 'op', re: /悪心|嘔吐|嘔気/, why: '悪心・嘔吐は食事摂取の妨げになり、消化管の通過障害の徴候にもなるため', fact: /嘔気|嘔吐|悪心/ },
      { k: 'op', re: /下肢の腫脹|ふくらはぎ|左右差|ホーマンズ/, why: '不動と手術で下肢の静脈血がうっ滞すると、深部静脈血栓症が起こりうるため（ホーマンズ徴候が陰性でも否定はできない）', whyN: '臥床が続いて下肢の静脈血がうっ滞すると、深部静脈血栓症が起こりうるため（ホーマンズ徴候が陰性でも否定はできない）', fact: /下肢|ホーマンズ|腫脹|ダイマー/ },
      { k: 'op', re: /胸痛|突然の呼吸困難|肺塞栓/, why: '血栓が肺に詰まる肺塞栓は急に発症し、早く気づくほど対応が間に合うため', fact: /胸痛|呼吸困難|SpO2/ },
      { k: 'op', re: /皮下出血|歯肉|血尿|血便|出血の徴候|Hb/, why: '出血は創部以外にも現れ、Hbの低下や血圧・脈拍の変化として遅れて気づくこともあるため', fact: /Hb|出血|貧血/ },
      { k: 'op', re: /血圧|脈拍|バイタル/, why: '出血・脱水・疼痛・感染は、血圧・脈拍の変化として早く現れるため', fact: /血圧|脈拍|BP/ },
      { k: 'op', re: /意識|見当識|せん妄|睡眠[^。]{0,6}リズム|昼夜/, why: 'せん妄は意識・見当識の変化や睡眠リズムの乱れとして始まり、早く気づくほど対応しやすいため', fact: /せん妄|見当識|不眠|眠れ|高齢/ },
      { k: 'op', re: /股関節の肢位|脱臼|肢位|内旋|内転/, why: '人工骨頭は特定の肢位で脱臼しやすく、肢位の逸脱は動作中に起こりやすいため', fact: /肢位|脱臼|後方|内旋|屈曲/ },
      { k: 'op', re: /移乗|起き上が|ふらつ|歩行|立位|転倒/, why: '転倒は移乗・立位などの動作の場面で起こりやすく、実際の動作の不安定さが予測の手がかりになるため', fact: /移乗|ふらつ|見守り|端座位|歩行/ },
      { k: 'op', re: /食事|摂取量|水分|食欲|体重|栄養/, why: '摂取量の低下が続くと創傷治癒や筋力の回復が遅れるため、量と理由を継続して確かめる', fact: /摂取|食欲|体重|Alb|TP/ },
      { k: 'op', re: /Alb|TP|検査値|WBC|CRP|ダイマー/, why: '検査値は手術侵襲や輸液の影響を受けるため、1回の値ではなく経過で評価するため', whyN: '検査値は治療や輸液の影響を受けるため、1回の値ではなく経過で評価するため', fact: /Alb|TP|WBC|CRP|ダイマー|Hb/ },
      { k: 'op', re: /不安|表情|発言|心配/, why: '不安は離床・食事・睡眠の意欲に影響し、本人の言葉が援助の手がかりになるため', fact: /不安|心配|「/ },
      { k: 'op', re: /理解|習得|手技/, why: '「分かりました」の返事だけでは身についたか分からず、実際に行ってもらって確かめる必要があるため', fact: /理解|指導|説明/ },
      { k: 'op', re: /排尿|尿量|残尿|カテーテル/, why: '尿量・排尿の状態は、循環血液量や尿路感染の手がかりになるため', fact: /尿|カテーテル/ },
      { k: 'op', re: /睡眠/, why: '睡眠不足は痛みの感じ方や意欲を変え、せん妄の誘因にもなるため', fact: /睡眠|眠/ },
      // TP（援助）
      { k: 'tp', re: /鎮痛|疼痛.*(?:調整|軽減)|痛み.*(?:軽減|調整)/, why: '痛みが強いと深呼吸・離床ができず、合併症の予防が進まないため、動く前に痛みを和らげておく', fact: /痛|NRS/ },
      { k: 'tp', re: /離床|体位変換|端座位|立位|歩行|ベッド上座位/, why: '臥床が続くと分泌物の貯留・血栓・筋力低下・腸管運動の低下が重なるため、許可された範囲で段階的に動く', fact: /安静|離床|端座位|移乗|臥床/ },
      { k: 'tp', re: /枕|バスタオル.*創部|創部を保護/, why: '創部を押さえると痛みが和らぎ、咳をして痰を出しやすくなるため', fact: /創部痛|咳/ },
      { k: 'tp', re: /口腔ケア/, why: '口の中の細菌が気道に入ると肺炎の原因になるため。意識・嚥下の状態や絶飲食の指示を確かめ、含嗽が難しいときは清拭などに替える', fact: /誤嚥|口腔|絶飲食/ },
      { k: 'tp', re: /弾性ストッキング|フットポンプ|足関節|底背屈/, why: '足を動かせない間は静脈血がうっ滞するため、機械的な圧迫や運動で血流を保つ', fact: /下肢|安静|DVT|血栓/ },
      { k: 'tp', re: /固定|屈曲|引っ張|ルート|ドレーン.*位置/, why: '管が引っ張られると抜去や出血・感染につながるため、動く前に固定と位置を整える', fact: /ドレーン|ライン|ルート|点滴/ },
      { k: 'tp', re: /ナースコール|環境整備|物品の位置|履物|ベッド柵|高さ/, why: '必要なものが手の届く所にないと、無理な動作や人を呼ばずに動くことにつながるため', fact: /ナースコール|転倒|ふらつ|独居/ },
      { k: 'tp', re: /外転枕|肢位.*(?:保持|整)|体位変換[^。]{0,10}患肢|患肢/, why: '禁止された肢位を保つことが脱臼の予防の中心になるため、体位変換のたびに確認する', fact: /肢位|脱臼|外転|後方/ },
      { k: 'tp', re: /PT|理学療法/, why: '安全な移乗・立位の方法をスタッフ間で統一すると、本人が混乱せず安全に動けるため', fact: /PT|移乗|リハビリ/ },
      { k: 'tp', re: /食事.*(?:介助|姿勢|整え|促)|摂取.*促|食べやすい/, why: '食べられる姿勢と環境を整えると、自力で食べられる量が増え、活動量が少なくても摂取量を保ちやすいため', fact: /摂取|食欲|端座位|食事/ },
      { k: 'tp', re: /水分|排便|下剤|緩下剤|排便環境|ガス/, why: '活動量と食事量が減ると腸の動きが弱くなるため、水分・離床・排便のしやすい環境を整え、必要なら医師へ緩下剤を相談する', fact: /排便|便秘|膨満|腸蠕動/ },
      { k: 'tp', re: /手指消毒|手指衛生|清潔操作|無菌/, why: '手や器具を介して細菌が創部や刺入部に入るのを防ぐため', fact: /創部|刺入|ライン|ドレーン|感染/ },
      { k: 'tp', re: /報告|医師へ|連絡/, why: '重い合併症は進行が早く、変化に気づいてからの報告の速さが予後を左右するため', fact: /熱|出血|胸痛|腫脹|脱臼/ },
      { k: 'tp', re: /傾聴|聴く|話せる機会|不安/, why: '不安を言葉にできると、動くことや食べることへの抵抗が和らぎ、援助の希望も聞けるため', fact: /不安|心配/ },
      { k: 'tp', re: /更衣|清拭|整容|入浴|洗髪/, why: '本人ができる部分を残して介助すると、回復の意欲と動作の力を保てるため', fact: /更衣|清拭|清潔|べたつき|入浴/ },
      // EP（教育）
      { k: 'ep', re: /呼吸訓練|深呼吸|咳/, why: '呼吸訓練は、本人が目的を理解して自分で行わないと続かないため', fact: /呼吸|咳|痰/ },
      { k: 'ep', re: /知らせ|伝え|我慢せず|ナースコール/, why: '症状の早い報告は本人にしかできないため、知らせ方まで本人と確認する', fact: /遠慮|迷惑|不安|ナースコール/ },
      { k: 'ep', re: /禁止|肢位|脱臼|動作.*(?:実演|一緒)|更衣・排泄/, why: '脱臼は日常動作で起こるため、理由とともに安全な動かし方を本人の動作で確かめる', fact: /脱臼|肢位|不安|心配|ずれ/ },
      { k: 'ep', re: /退院後|生活|階段|畳|布団|床/, why: '退院後は医療者の見守りがなくなるため、本人の生活環境に合わせた注意点を事前に一緒に考える', fact: /独居|階段|畳|布団|自宅|退院/ },
      { k: 'ep', re: /血栓の予防|予防になる|理由を説明/, why: '理由が分かると、痛みや面倒さがあっても本人が自分から体を動かすことに取り組みやすいため', fact: /安静|不安|「|理解/ },
      { k: 'ep', re: /目的|理由|なぜ|予防/, why: '目的が分かると、痛みや面倒さがあっても本人が自分から取り組みやすいため', fact: /「|理解|質問|不安/ },
      { k: 'ep', re: /服薬|内服|鎮痛薬/, why: '薬の使い方を理解していないと、痛みの我慢や自己判断の中止につながるため', fact: /鎮痛|内服|薬/ }
    ];
    // v.291: 看護問題の種類（領域）ごとの理由。同じ観察項目でも、問題によって観察する理由が違う
    // （腹痛・腹部膨満：出血リスクでは腹腔内出血、便秘では腸の動き）。領域に合う規則があれば、一般の規則より優先する。
    const CP_ITEM_WHY_DOM = [
      { d: 'bleed', k: 'op', re: /創部|ガーゼ|出血/, why: '創部からの出血や血腫の形成を早く見つけるため', fact: /創|出血|ガーゼ/ },
      { d: 'bleed', k: 'op', re: /腹痛|腹部膨満|腹部の張り/, why: '腹腔内出血による腹部症状の変化を早く見つけるため', fact: /腹|ドレーン/ },
      { d: 'bleed', k: 'op', re: /水分出納|尿量|IN|OUT/, why: '循環血液量の減少による腎血流の低下や尿量の減少を把握するため', fact: /尿|出納|輸液/ },
      { d: 'bleed', k: 'op', re: /Hb|Ht|ヘモグロビン|ヘマトクリット|検査値/, why: '出血や輸液による希釈の影響を考え、循環動態と合わせて評価するため', fact: /Hb|Ht|RBC|出血/ },
      { d: 'bleed', k: 'op', re: /血圧|脈拍|バイタル/, why: '出血による循環血液量の減少は、血圧の低下や頻脈として現れるため', fact: /血圧|脈拍|BP/ },
      { d: 'bleed', k: 'op', re: /ドレーン|排液/, why: '術後出血は、ドレーン排液の量の増加や血性への変化として現れるため', fact: /ドレーン|排液/ },
      { d: 'vte', k: 'op', re: /胸痛|呼吸困難|SpO2|頻脈/, why: '下肢などにできた血栓が肺動脈へ流れると肺塞栓症となり、突然の呼吸困難・胸痛・頻脈・酸素化の低下が現れるため', fact: /SpO2|呼吸|脈/ },
      { d: 'vte', k: 'tp', re: /水分摂取|水分の?指示|飲水/, why: '体液量の減少による血液の濃縮を防ぎ、血栓ができにくい状態を保つため', fact: /水分|飲水|絶飲食|輸液|点滴/ },
      { d: 'vte', k: 'op', re: /水分出納|尿量|水分/, why: '体液量の減少による血液の濃縮は、血栓の形成に関わるため', fact: /尿|出納|輸液|絶飲食/ },
      { d: 'resp', k: 'op', re: /鎮痛薬|PCA|フェンタニル|オピオイド|鎮静/, why: '医療用麻薬による呼吸抑制や過度の鎮静を早く見つけるため', fact: /PCA|フェンタニル|オピオイド|鎮痛/ },
      { d: 'resp', k: 'op', re: /トライボール|呼吸訓練|インセンティブ/, why: '呼吸訓練の実施状況は、肺を広げる力と合併症予防への取り組みの手がかりになるため', fact: /トライボール|呼吸訓練/ },
      { d: 'resp', k: 'tp', re: /口腔ケア|口腔内/, why: '口腔内の清潔を保って細菌の増殖を抑え、分泌物の誤嚥による肺炎を防ぐため', fact: /口腔|痰|咳/ },
      { d: 'fall', k: 'op', re: /ドレーン|点滴|カテーテル|ライン|チューブ/, why: 'ライン類が歩行や移乗の妨げになり、つまずきやバランスの崩れ、事故抜去につながるため', fact: /ドレーン|点滴|ライン|チューブ|カテーテル/ },
      { d: 'leak', k: 'op', re: /排液|ドレーン/, why: '縫合不全では、排液の混濁や量の増加など異常な性状変化が現れるため', fact: /ドレーン|排液/ },
      { d: 'leak', k: 'op', re: /体温|発熱|腹痛|炎症|CRP|WBC/, why: '縫合不全による腹膜炎では、発熱・腹痛の増強・炎症反応の上昇が現れるため', fact: /体温|腹痛|CRP|WBC/ },
      { d: 'nutr', k: 'op', re: /摂取量|食事|水分|摂取できない/, why: '摂取量の低下が続くと、創傷治癒や筋力の回復が遅れるため、量と理由を継続して確かめる', fact: /摂取|食事|絶飲食|割/ },
      { d: 'nutr', k: 'op', re: /体重|Alb|アルブミン|TP/, why: '体重や栄養の値の推移は、栄養状態の変化を確かめる手がかりになるため', fact: /体重|Alb|TP|BMI/ },
      { d: 'nutr', k: 'op', re: /ダンピング|冷汗|動悸/, why: '胃の切除後は、食べたものが急速に小腸へ流入してダンピング症状が起こりやすいため', fact: /胃|切除|全摘/ },
      { d: 'anx', k: 'op', re: /不安|心配|表情|言動/, why: '不安の内容と強さ、生活への影響を知ることで、本人に合った支援を選べるため', fact: /不安|怖|心配|「/ },
      { d: 'act', k: 'op', re: /脈拍|血圧|SpO2|自覚症状|息切れ/, why: '活動による脈拍・血圧・酸素化の変化と自覚症状は、体がその活動に耐えられるかを判断する手がかりになるため', fact: /脈拍|血圧|SpO2|安静/ },
      { d: 'inf', k: 'op', re: /創部|刺入部|発赤|腫脹|熱感/, why: '創部や刺入部の発赤・腫脹・熱感・滲出液は、局所の感染の早い徴候であるため', fact: /創|刺入|ドレーン|ライン/ }
    ];
    // v.303: 手術をしていない患者には、手術を前提にした理由（whyN があればそちら）を使わない
    function cpItemWhy(kind, list, pool, domKey, surgical = true) {
      const out = [], seen = new Set();
      (list || []).forEach(raw => {
        const text = String(raw || '').normalize('NFKC');
        // 一番長く言葉が一致した規則を使う（短い一致の偶然で別の理由が付かないように）
        let rule = null, best = 0;
        CP_ITEM_WHY_DOM.forEach(r => { if (r.k !== kind || r.d !== domKey) return; const m = text.match(r.re); if (m && m[0].length + 100 > best) { best = m[0].length + 100; rule = r; } });
        CP_ITEM_WHY.forEach(r => { if (r.k !== kind) return; const m = text.match(r.re); if (m && m[0].length > best) { best = m[0].length; rule = r; } });
        if (!rule) return;
        if (!surgical && rule.whyN) rule = { ...rule, why: rule.whyN };
        if (!surgical && /手術|術後|術中|縫合不全/.test(rule.why)) return;
        // v.284: 注意機構で、項目と理由に最も関連の強い記録を選ぶ（否定された記録は根拠にしない）。規則の語に合う記録に限る。
        const fact = typeof ctxPickFact === 'function'
          ? ctxPickFact(text + ' ' + rule.why, pool, { filter: f => rule.fact.test(f), min: 0.15 })
          : (pool || []).find(f => rule.fact.test(String(f)));
        const key = rule.why + (fact || '');
        if (seen.has(key)) return;
        seen.add(key);
        const head = cpHead(text);
        // v.292: 引用は、理由に関わる語を含む区切り（文・【項目】）だけを取り出す（「朝食全量摂取【排便】…」のように別の事柄まで引かない）
        const seg = fact ? (String(fact).normalize('NFKC').replace(/\s*【([^】]{1,8})】\s*/g, '。$1：').replace(/[●◎]/g, '').split(/[。]/).map(x => x.trim()).filter(Boolean).find(x => rule.fact.test(x)) || String(fact).normalize('NFKC')) : '';
        out.push(`「${head}」は、${rule.why}${seg ? `（この患者：${cpBalanceQuote(clauseClip(cpTidyText(seg), 30))}）` : ''}`);
      });
      return out;
    }
    function cpEnrichPlan(cp, plan) {
      if (!plan || plan.userEdited || !['rules', 'map', 'import', 'ai'].includes(plan.source)) return;
      if (Array.isArray(plan.evidence)) plan.evidence = plan.evidence.map(cpTidyText);
      // v.296: 前に足した個別の文は外してから作り直す（cpPersonalizePlans で足し直す）
      if (plan.personal) { plan.tp = (plan.tp || []).filter(t => !(plan.personal.tp || []).includes(t)); plan.ep = (plan.ep || []).filter(t => !(plan.personal.ep || []).includes(t)); plan.personal = null; }
      const risk = cpIsRisk(plan);
      const hit = cpPlanMapNode(cp, plan);
      const ctx = cpRecordContext(cp);
      const dom = cpDomainOf(plan);
      // Risk factors: those written on the map node (v.265 risk states) or the recorded causes upstream of the problem.
      let factors = [], signs = [], refute = '';
      if (hit) {
        const ev = String(hit.node.evidence || '').match(/^危険因子：([^／]*)／反証条件：(.*)$/);
        if (ev) {
          factors = ev[1].split('・').filter(Boolean); refute = ev[2];
          // v.278: the recorded findings that bear on the problem are the current-state observations, listed apart from the risk factors.
          if (typeof rmCauseChains === 'function') {
            const seenS = new Set();
            rmCauseChains(hit.map, hit.node.id).forEach(ch => ch.slice(0, 3).forEach(n => {
              if (n.observed === false || seenS.has(n.label) || !['symptom', 'lab', 'vital'].includes(n.type)) return;
              seenS.add(n.label); signs.push(cpClip(n.label, 28));
            }));
            signs = signs.slice(0, 3);
          }
        }
        else if (typeof rmCauseChains === 'function') {
          const seen = new Set();
          rmCauseChains(hit.map, hit.node.id).forEach(ch => ch.forEach(n => {
            if (n.observed === false || seen.has(n.label)) return;
            // v.278: a line/drain/catheter is a factor only for problems it can actually bear on (infection, falls, activity, self-removal, skin); it is not a factor of e.g. ileus or a leak.
            if (n.type === 'treatment' && /ライン|ドレーン|カテーテル|チューブ|ルート/.test(n.label) && !/感染|転倒|転落|活動|抜去|皮膚|褥瘡|血栓/.test(plan.problem)) return;
            if (['patient_fact', 'treatment', 'medication'].includes(n.type) || (n.type === 'symptom' && /(?:床上|ベッド上|術後)安静|臥床/.test(n.label))) { seen.add(n.label); factors.push(cpClip(String(n.label).replace(/\(入院[^)]*$/, ''), 28)); }
            else if (['symptom', 'lab', 'vital'].includes(n.type)) { seen.add(n.label); signs.push(cpClip(n.label, 28)); }
          }));
          factors = factors.slice(0, 4); signs = signs.slice(0, 3);
        }
      }
      const prob = String(plan.problem).replace(/（候補）$/, '').replace(/リスク状態.*$/, '');
      // v.284: この患者に固有の要因（注意機構）。問題を起こす側の概念ごとに、記録で最も関連の強い事実を一つずつ選ぶ。
      let ownFactors = [];
      try {
        if (typeof ctxFactorsFor === 'function') {
          const src = (cp.items || []).filter(i => i && !i.deleted && !i.aiSuggested && (i.type === 's' || i.type === 'o'));
          ownFactors = ctxFactorsFor(plan.problem, src, 4);
          factors = factors.filter(f => !/未確認|記録上の危険因子/.test(f));
          if (!factors.length) factors = ownFactors.map(x => `${x.label}（${cpClip(x.fact, 24)}）`);
        }
      } catch (e) { ownFactors = []; }
      if (risk && !refute) refute = `${prob}を疑う徴候（${(dom && dom.op && dom.op.slice(0, 3).map(x => x[0]).join('・')) || '関連する観察項目'}）が出ず、危険因子が解消すれば、問題から外す`;
      const evid = (plan.evidence || []).map(e => cpClip(e, 40));
      const quotes = (plan.evidenceIds || []).map(id => (cp.items || []).find(i => String(i.id) === String(id))).filter(i => i && i.type === 's' && /[「『]/.test(String(i.text))).map(i => cpClip(i.text, 40));
      const phase = ctx.surgical ? (/術後/.test(ctx.text) ? '術後' : '術前') : '入院中';
      const riskHead = !factors.length ? '危険因子は記録上まだ確認できない' : signs.length ? `${factors.join('・')}があり、${signs.join('・')}が記録されている` : `${factors.join('・')}がある`;
      const design = {
        kind: risk ? 'risk' : 'actual',
        phase,
        clarification: risk
          ? `${riskHead}。このため${prob}を起こす可能性があり、予防と早期発見を目的に「${plan.problem}」を立てる。${prob}を確定できる所見は記録になく、実際に起きている問題とは扱わない（確定できる所見が記録に出た場合は、実在の問題に切り替える）`
          : `${evid.slice(0, 3).join('／') ? `記録に${evid.slice(0, 3).join('／')}があり` : '記録にある所見から'}、${prob}が実際に起きていると判断できるため、「${plan.problem}」を立てる`,
        basis: {
          op: evid.length ? `この患者の記録（${evid.slice(0, 3).join('／')}）に対応して観察する。値は同じ条件・同じ時期のものと比べる` : '',
          tp: risk ? `危険因子（${factors.length ? factors.join('・') : '記録上は未確認'}）を減らし、徴候を早く見つけるための援助` : `記録にある所見（${evid.slice(0, 2).join('／') || '根拠データ参照'}）を改善する援助`,
          ep: quotes.length ? `患者の発言（${quotes.slice(0, 2).join('／')}）を踏まえ、理解の程度に合わせて説明する` : '患者の理解・発言の記録がまだ少ないため、説明の際に理解度と心配ごとを確かめてから内容を決める'
        },
        indicators: risk
          ? [`短期目標の指標：${plan.goalShort || '（目標を設定）'}`, `反証条件：${refute}`, '危険因子の増減（新しい危険因子・解消した危険因子）を記録で確かめる']
          : [`短期目標の指標：${plan.goalShort || '（目標を設定）'}`, `長期目標の指標：${plan.goalLong || '（目標を設定）'}`, '症状・所見が改善しているか、同じ条件で前回と比べる'],
        timing: ctx.text && /Spo2|SpO2/i.test(ctx.text) && /酸素\s*\d|O2\s*\d|酸素(?:投与|吸入)/.test(ctx.text) && dom && dom.key === 'resp' ? '酸素投与下のSpO2は、室内気で測った値と同じ基準で比べない（酸素の有無・流量を併記して評価する）' : '',
        riskFactors: factors,
        refutation: risk ? refute : '',
        planned: '計画であり、実施済みではない。実施したことは「実施・評価」に記録したものだけを実施済みとする'
      };
      // v.284: 要因の文は、関連図の要因と重ならないものだけを足す（同じことを二度書かない）。
      const extra = ownFactors.filter(x => !factors.some(f => f.includes(x.label) || f.includes(cpClip(x.fact, 10))));
      if (extra.length) design.clarification = `${String(design.clarification).replace(/。?$/, '。')}この患者では、${extra.map(x => `${x.label}（${cpClip(x.fact, 24)}）`).join('、')}が${prob}に関わっている`;
      design.patientFactors = ownFactors.map(x => ({ label: x.label, fact: x.fact, id: x.id }));
      plan.design = design;
      // v.278: a plan whose problem rests on recorded findings always carries them as 根拠データ — taken from the recorded (not knowledge) nodes on its cause chain when the plan has none of its own.
      if (hit && !(plan.evidence || []).length) {
        const evs = [], ids = [];
        rmCauseChains(hit.map, hit.node.id).forEach(ch => ch.forEach(n => {
          if (n.observed === false || n.source === 'knowledge' || !(n.itemIds || []).length || evs.length >= 4 || evs.includes(n.label)) return;
          evs.push(n.label); n.itemIds.forEach(id => { if (!ids.includes(id)) ids.push(id); });
        }));
        if (evs.length) { plan.evidence = evs.map(e => cpClip(e, 48)); plan.evidenceIds = [...new Set([...(plan.evidenceIds || []), ...ids])]; }
      }
      // Conditional oral care: respiratory-complication risk after surgery / with aspiration risk. Not offered for other problems.
      if (risk && dom && dom.key === 'resp' && (ctx.surgical || /誤嚥|嚥下|人工呼吸|挿管/.test(ctx.text)) && !(plan.tp || []).some(t => /口腔ケア/.test(t))) plan.tp = [...(plan.tp || []), CP_ORAL_CARE_TP];
      // v.283: 項目ごとの根拠（一括の一文ではなく、観察・援助・教育の一つ一つに理由と、その患者の記録の事実を添える）
      try {
        const pool = [...evid, ...factors, ...signs, ...quotes, ...String(ctx.text || '').split(/[。\n]/).map(x => x.trim()).filter(x => x.length > 3 && x.length < 60 && !/^(?:[AP]|A\/P|アセスメント|計画)\s*[)）:：]/.test(x))];
        ['op', 'tp', 'ep'].forEach(k => { const w = cpItemWhy(k, plan[k], pool, dom && dom.key, !!ctx.surgical); if (w.length) design.basis[k] = w.join('。'); });
      } catch (e) { /* 項目別の根拠は補助。生成できなければ従来の根拠を使う */ }
      // v.299: 計画の説明文も、文章の自然さの規則（言い換え・略語）で整える
      if (typeof natRewrite === 'function') {
        design.clarification = natRewrite(natAbbrev(design.clarification));
        ['op', 'tp', 'ep'].forEach(k => { if (design.basis[k]) design.basis[k] = natRewrite(natAbbrev(design.basis[k])); });
      }
    }
    // v.296: 個別性。記録から取り出したその人らしさ（生活習慣・仕事・家族・楽しみ・本人の言葉・年齢）を、
    // 関係する看護問題のTP・EPに、その人に合わせた援助・説明として足す。同じ事柄は多くても2つの問題までにする（繰り返さない）。
    // 自動で作った計画だけに足し、作り直すときは前に足した文を外してから足し直す。
    const CP_PERSONAL_TOPICS = [
      [/安静|動|歩|離床|起き|リハビリ/, /活動|血栓|塞栓|呼吸|無気肺|肺炎|イレウス|消化管運動|転倒|体力|廃用/, '体を動かすこと'],
      [/食|ご飯|食事/, /栄養|摂取|食|体重/, '食事をとること'],
      [/痛/, /疼痛|痛/, '痛みを和らげること'],
      [/息|呼吸|痰|深呼吸|トライボール/, /呼吸|肺|気道|排痰/, '呼吸の練習'],
      [/薬/, /服薬|自己管理|血糖/, '薬を続けること'],
      [/帰|退院|家に/, /活動|転倒|自己管理|体液|心|栄養/, '退院に向けた準備']
    ];
    function cpPersonalizePlans(cp) {
      const P = typeof ctxPersonProfile === 'function' ? ctxPersonProfile(cp.items || []) : {};
      const plans = carePlanList(cp).filter(p => !p.userEdited && ['rules', 'map', 'import', 'ai'].includes(p.source)).sort((a, b) => (a.order || 0) - (b.order || 0));
      plans.forEach(p => { if (p.personal) { p.tp = (p.tp || []).filter(t => !(p.personal.tp || []).includes(t)); p.ep = (p.ep || []).filter(t => !(p.personal.ep || []).includes(t)); } p.personal = null; });
      const ctxText = (cpRecordContext(cp) || {}).text || '';
      let age = null;
      try { if (typeof extractClinicalBasics === 'function') age = extractClinicalBasics((cp.items || []).map(i => i.text).join('\n')).age; } catch (e) { age = null; }
      const used = {};
      const clip = (t, n) => (typeof clauseClip === 'function' ? clauseClip(String(t), n) : String(t).slice(0, n));
      const add = (p, facet, kind, line, why) => {
        if ((p[kind] || []).includes(line)) return false;
        used[facet] = (used[facet] || 0) + 1;
        p[kind] = [...(p[kind] || []), line];
        p.personal = p.personal || { tp: [], ep: [] };
        p.personal[kind].push(line);
        if (p.design && p.design.basis) { const b = p.design.basis[kind === 'tp' ? 'tp' : 'ep'] || ''; p.design.basis[kind === 'tp' ? 'tp' : 'ep'] = `${b ? b.replace(/。?$/, '。') : ''}「${cpHead(line)}」は、${why}`; }
        return true;
      };
      // 項目の値から「嗜好品：」「職業：」などの欄の名前を外す
      const val = x => (typeof natFact === 'function' ? natFact : (y => y))(String((x && x.text) || '').replace(/^[^:：「]{1,8}[:：]\s*/, ''));
      const sameEx = P.hobby && P.exercise && P.hobby.text === P.exercise.text;
      const motiveTopic = P.motive && CP_PERSONAL_TOPICS.find(([q]) => q.test(P.motive.quote));
      // [項目, 足す問題の上限, 優先する問題の順（正規表現）, 文を作る]
      const rules = [
        ['motive', 2, motiveTopic ? [/活動|離床|体力|廃用/, motiveTopic[1]] : [], () => ['tp', `本人は「${P.motive.quote.replace(/。$/, '')}」と話しており、${motiveTopic[2]}の必要性を理解しているため、その気持ちを生かして目標を本人と決め、できたことを一緒に確かめる`, '本人が理解し意欲を示していることを生かすと、援助を続けやすいため']],
        ['diet', 2, P.diet ? [/栄養|摂取量|食事|ダンピング|体重|嚥下/, /血糖|糖尿|塩分|体液|心不全/] : [], p => ['ep', `普段の食生活（${val(P.diet)}）${P.busy ? `や、仕事中の食事の取り方（${val(P.busy)}）` : ''}をふまえ、退院後も続けられる食べ方${/胃切除|胃全摘|幽門側|噴門側|ダンピング/.test(p.problem + ctxText) ? '（1回の量を減らして回数を増やす・時間をかけてよく噛む）' : ''}を本人と一緒に具体的に考える`, '食べ方の説明は、普段の習慣に合っていないと退院後に続かないため']],
        ['smoke', 2, P.smoke ? [/呼吸|肺炎|無気肺|気道|排痰|ガス交換|換気|喀痰/, ...(P.smoke.past ? [] : [/縫合不全|創|感染|血栓|循環|心/])] : [], p => (/呼吸|肺炎|無気肺|気道|排痰|ガス交換|換気|喀痰/.test(p.problem)
          ? ['ep', P.smoke.past ? `喫煙歴（${val(P.smoke)}）があり、痰が増えやすく肺の合併症を起こしやすいことを伝え、深呼吸・排痰の練習が本人にとって特に大切な理由として説明する` : `喫煙（${val(P.smoke)}）が続いているため、呼吸や回復への影響を説明し、禁煙について本人の考えを聞いたうえで支援する`, '喫煙歴のある人は気道の分泌物が多く、肺の合併症を起こしやすいため']
          : ['ep', `喫煙（${val(P.smoke)}）は傷の治りや血液の流れに影響するため、入院中に吸わないことの必要性を、本人の考えを聞きながら説明する`, '喫煙は組織の血流を悪くし、回復を遅らせるため'])],
        ['alcohol', 1, P.alcohol ? [/栄養|摂取量|肝|膵|ダンピング|血糖|糖尿/, /せん妄|転倒|出血|睡眠/] : [], () => ['ep', `飲酒の習慣（${val(P.alcohol)}）があるため、退院後の飲酒の量・時期を、医師の指示に沿って本人と話し合う`, '飲酒は栄養・血糖・回復に影響し、退院後に元の習慣へ戻りやすいため']],
        ['work', 1, P.work ? [/活動|体力|自己管理|知識|退院/, /栄養|摂取量|ボディ|不安(?!定)|ストーマ|体液|心/] : [], () => ['ep', P.work.retired ? `これまでの役割と今の暮らし方（${val(P.work)}）をふまえ、退院後に気をつけることを、普段の一日の過ごし方に合わせて具体的に話し合う` : `仕事・役割（${val(P.work)}）への復帰を見すえ、退院後に気をつけることを、普段の過ごし方（休憩・食事・体への負担）に合わせて具体的に話し合う`, '生活の中心である仕事や役割、普段の過ごし方の場面に合わせないと、退院後に実行しにくいため']],
        ['family', 2, P.family ? [/栄養|摂取量|自己管理|知識|血糖|服薬|ストーマ|退院|体液|心/, /活動|転倒|せん妄|不安/] : [], () => (P.family.alone ? ['ep', `${String(P.family.text).replace(/[:]/g, '：')}のため、退院後に一人で続けられる方法を本人と確かめ、手伝ってくれる人や使えるサービスを一緒に考える`, '一人で暮らす人は、退院後に困ったときに助けを求める先を前もって決めておく必要があるため'] : ['ep', `家族（${String(P.family.text).replace(/[:]/g, '：')}）にも同じ内容を説明し、退院後の生活で家族が協力できることを一緒に確かめる`, '退院後の生活を支えるのは本人と家族であるため'])],
        ['exercise', 1, P.exercise ? [/活動|体力|廃用|離床/, /血栓|塞栓|転倒/] : [], () => ['tp', `${sameEx ? '楽しみでもある' : ''}運動の習慣（${val(P.exercise)}）があるため、許可された範囲で、本人のペースを尊重しながら離床・運動の目標を本人と決め${sameEx ? '、それを再び楽しめることを回復の目標の一つとして共有す' : ''}る`, 'もともとの運動の習慣や楽しみは、離床を進め回復への意欲を支える力になるため']],
        ['hobby', 1, P.hobby && !sameEx ? [/活動|体力|不安(?!定)|抑うつ|意欲|ボディ|悲嘆/] : [], () => ['tp', `楽しみ（${val(P.hobby)}）を話題にし、それを再び楽しめることを回復の目標の一つとして本人と共有する`, '本人にとって意味のある目標は、回復への意欲を支えるため']],
        ['checkup', 1, P.checkup ? [/自己管理|知識/, /栄養|摂取量|血糖|服薬|体液|心/] : [], () => ['ep', `これまで検診を欠かさず受けてきた（${val(P.checkup)}）ように健康管理への意識が高いため、退院後の自己管理の方法を、本人が自分で記録して確かめられる形で伝える`, '本人の強みを生かすと、自己管理が続きやすいため']],
        ['elderly', 2, age !== null && age >= 75 ? [/転倒|せん妄|自己管理|知識|服薬/, /活動|栄養|呼吸|体液|心/] : [], () => ['ep', `${age}歳であり、説明は一度に多くせず、要点を書いて渡し、本人が実際にやってみる場面で理解を確かめる`, '一度に多くの説明を覚えるのは難しいため、少しずつ確かめながら伝える']]
      ];
      rules.forEach(([facet, cap, pri, make]) => {
        const done = new Set();
        pri.forEach(re => plans.forEach(p => {
          if ((used[facet] || 0) >= cap || done.has(p) || !re.test(String(p.problem).replace(/（[^）]*）/g, ''))) return;
          const r = make(p);
          if (r && add(p, facet, r[0], r[1], r[2])) done.add(p);
        }));
      });
      // 本人の気がかりは、不安・痛み・知識などの問題に添える。当てはまる問題がなければ、最も優先度の高い問題に一つだけ添える
      if (P.worry) {
        const line = `「${P.worry.quote.replace(/。$/, '')}」と気持ちを話しているため、援助や説明の前に気がかりを聞く時間をとり、本人のペースで進める`;
        const why = '気がかりが残ったままでは、説明が頭に入りにくく援助にも参加しにくいため';
        // 気がかりに合う問題を順に探す：不安・恐怖 → 気がかりの内容（動く・食べる・痛み・呼吸…）に合う問題 → 知識・対処。家族の問題には添えない
        const own = plans.filter(p => !/家族/.test(p.problem));
        const ctxW = `${P.worry.quote} ${P.worry.text}`;
        const topics = [[/荷重|歩|立ち|立つ|動|転/, /転倒|活動|移動|歩行|身体可動/], [/痛/, /疼痛|痛/], ...CP_PERSONAL_TOPICS.map(([q, re]) => [q, re])];
        const fit = own.find(p => /不安(?!定)|恐怖/.test(p.problem))
          || own.find(p => topics.some(([q, re]) => q.test(ctxW) && re.test(String(p.problem).replace(/（[^）]*）/g, ''))))
          || own.find(p => /知識|ボディ|悲嘆|コーピング|意思決定|自己/.test(p.problem));
        if (fit) add(fit, 'worry', 'tp', line, why);
      }
    }
    function cpDesignLines(p) {
      const d = p && p.design;
      if (!d) return [];
      return [['問題の明確化', d.clarification], ['OPの根拠', d.basis && d.basis.op], ['CP（TP）の根拠', d.basis && d.basis.tp], ['EPの根拠', d.basis && d.basis.ep], ['評価指標', (d.indicators || []).join('／')], ['時期の注意', d.timing], ['計画の状態', d.planned]].filter(x => x[1]);
    }
    // Reading order (screen, text, print): each part of the plan is followed directly by its own rationale
    // (problem → its basis, goals → indicators, OP → OP basis, TP → TP basis, EP → EP basis). Wording is the same as cpDesignLines.
    function cpDesignBy(p) {
      const d = (p && p.design) || {}, b = d.basis || {};
      return { clarification: ['問題の明確化', d.clarification], indicators: ['評価指標', (d.indicators || []).join('／')], op: ['OPの根拠', b.op], tp: ['CP（TP）の根拠', b.tp], ep: ['EPの根拠', b.ep], notes: [['時期の注意', d.timing], ['計画の状態', d.planned]].filter(x => x[1]) };
    }
    // v.272: 看護問題の番号は関連図・アセスメント・看護計画で同じにする。計画の順（優先順位の理由つき）を基準に、関連図の問題番号をそろえる。
    function cpSyncMapNumbers(cp) {
      const map = cp && cp.relationMap;
      if (!map || !Array.isArray(map.nodes) || typeof rmRenumberProblems !== 'function') return 0;
      const probs = map.nodes.filter(n => n.type === 'nursing_problem');
      const plans = carePlanList(cp);
      if (!probs.length || !plans.length) return 0;
      const norm = t => String(t || '').replace(/（候補）$/, '').replace(/\s+/g, '');
      const rank = new Map(), rankById = new Map();
      const loose = t => norm(t).replace(/リスク状態|（[^）]*）/g, '');
      plans.forEach((p, i) => { const k = norm(p.problem); if (!rank.has(k)) rank.set(k, i + 1); if (p.mapNodeId && !rankById.has(p.mapNodeId)) rankById.set(p.mapNodeId, i + 1); const l = 'l:' + loose(p.problem); if (!rank.has(l)) rank.set(l, i + 1); });
      const before = probs.map(n => n.priority).join(',');
      probs.forEach((n, i) => { const k = rankById.get(n.id) || rank.get(norm(n.label)) || rank.get('l:' + loose(n.label)); n.priority = k === undefined ? 1000 + i : k; });
      rmRenumberProblems(map);
      return before === probs.map(n => n.priority).join(',') ? 0 : 1;
    }
    function refineCarePlans(cp) {
      const now = new Date().toISOString();
      const merged = mergeDuplicateCarePlans(cp, now);
      carePlanList(cp).forEach(p => { delete p.qa; if (!p.caseId && cp.id) p.caseId = cp.id; });
      carePlanList(cp).forEach(p => applyCarePlanValidation(cp, p));

      let regenerated = 0;
      carePlanList(cp).forEach(p => {
        const auto = ['rules', 'map', 'import', 'ai'].includes(p.source) && !p.userEdited;
        const empty = !p.goalShort && !p.goalLong && !p.op.length && !p.tp.length && !p.ep.length;
        if (auto && (cpPlanIncoherent(p) || (empty && p.validation && p.validation.kind === 'risk'))) { regenerateCarePlanSections(cp, p); regenerated++; }
        else if (auto && (!p.op.length || !p.tp.length || !p.ep.length || (!p.goalShort && !p.goalLong))) {
          // 一般条件: 自動で作られた計画（利用者が編集していない）の空欄は、手本から OP・TP・EP・目標のすべてを補う。空欄だけを埋め、書かれた内容は変えない。
          const model = cpModelOrFallback(cp, p);
          if (model) {
            ['op', 'tp', 'ep'].forEach(k => { if (!p[k].length && model[k]?.length) { p[k] = [...model[k]]; p.reasonNeeded = true; } });
            if (!p.goalShort && !p.goalLong && (model.goalShort || model.goalLong)) { p.goalShort = model.goalShort || ''; p.goalLong = model.goalLong || ''; p.reasonNeeded = true; }
          }
        }
        else if (!p.genKey && (p.goalShort || p.op.length)) p.genKey = cpPlanKey(p);

        if (p.status === 'active' && !p.records.length && ['rules', 'map', 'import', 'ai'].includes(p.source)) p.status = 'planned';
      });
      carePlanList(cp).forEach(p => { if (['rules', 'map', 'import', 'ai'].includes(p.source)) { cpApplyRiskEvidence(cp, p); cpDedupePlanLines(p); } });
      carePlanList(cp).forEach(p => { if (['rules', 'map', 'import', 'ai'].includes(p.source) && !p.userEdited) cpAdaptDeviceWords(cp, p); });
      carePlanList(cp).forEach(p => { try { cpEnrichPlan(cp, p); } catch (e) { console.warn('Care plan design failed:', e); } });
      cpFinalizeAutoPlans(cp);
      cpLinkRelatedPlans(cp);
      const refsRemoved = cpSanitizeRefs(cp);
      cpExplainDistinct(cp);
      prioritizeCarePlans(cp);
      carePlanList(cp).forEach((p, n) => { p.order = n + 1; });
      try { cpPersonalizePlans(cp); } catch (e) { console.warn('Care plan personalization failed:', e); }
      try { cpSyncMapNumbers(cp); } catch (e) { console.warn('Problem number sync failed:', e); }
      return { merged, refsRemoved, regenerated };
    }

    function evaluateCarePlanFromRecords(plan) {
      const last = latestCareRecord(plan);
      if (!last) return { result: 'unevaluable', basis: '実施・評価の記録がないため、評価できません' };
      if (last.achievement) return { result: last.achievement, basis: `${formatMyDateTime(last.at)}の記録（${(CARE_ACHIEVEMENTS.find(a => a.key === last.achievement) || {}).label}）` };
      return { result: 'unevaluable', basis: '最新の記録に、目標の達成状況の評価がありません' };
    }

    function importCarePlansFromMap(cp, now = new Date().toISOString(), mapArg = null) {
      const map = mapArg || (typeof normalizeRelationMap === 'function' && cp.relationMap ? normalizeRelationMap(cp.relationMap) : null);
      if (!map) return [];
      const existing = new Set(carePlanList(cp).map(p => p.problem.replace(/\s+/g, '')));

      const existingCanon = new Set([...carePlanList(cp).map(p => cpPlanKey(p)), ...Object.values(cp.carePlans || {}).filter(p => p && p.deleted && p.canonKey).map(p => p.canonKey)]);
      const fresh = [];
      map.nodes.filter(n => n.type === 'nursing_problem').sort((a, b) => (a.priority || 99) - (b.priority || 99)).forEach(n => {
        const problem = String(n.label).replace(/（候補）$/, '').trim();
        const key = problem.replace(/\s+/g, '');
        if (!key || existing.has(key) || existingCanon.has(cpPlanKey({ problem }))) return;
        existing.add(key);
        const mapEvidenceRefs = typeof findRelationEvidence === 'function' ? findRelationEvidence(map, n.id, cp).sourceRefs : [];
        const plan = createCarePlan(cp, { caseId: cp.id || '', problem, evidence: (() => { const all = cpMapEvidence(map, n); const ok = typeof cvFilterEvidenceTexts === 'function' ? cvFilterEvidenceTexts(problem, all) : all; return ok; })(), mapEvidenceRefs, note: n.note || '', source: 'map', reasonNeeded: true }, now);
        plan.relatedNeeds = guessPlanNeeds(plan);
        plan.mapNodeId = n.id;
        fresh.push(plan);
      });
      return fresh;
    }

    function buildCarePlansByRules(cp, { skipDeleted = false } = {}) {
      if (!(cp.items || []).some(i => i.type !== 'unnecessary')) return { fresh: [], withModel: 0, noCards: true };
      let map = cp.relationMap && typeof normalizeRelationMap === 'function' ? normalizeRelationMap(cp.relationMap) : null;
      if (!map || !map.nodes.some(n => n.type === 'nursing_problem')) map = typeof buildRelationMapFromRecord === 'function' ? buildRelationMapFromRecord(cp) : null;
      const deletedKeys = new Set(Object.values(cp.carePlans || {}).filter(p => p && p.deleted && p.problemKey).map(p => p.problemKey));
      if (map && skipDeleted && deletedKeys.size) map = { ...map, nodes: map.nodes.filter(n => n.type !== 'nursing_problem' || !deletedKeys.has(carePlanProblemKey(String(n.label).replace(/（候補）$/, '').trim()))) };
      let stale = { updated: 0, kept: 0 };
      if (map) { try { stale = cpUpdateStalePlans(cp, map); } catch (e) { console.warn('Stale plan update failed:', e); } }
      const fresh0 = map ? importCarePlansFromMap(cp, new Date().toISOString(), map) : [];

      fresh0.forEach(p => applyCarePlanValidation(cp, p));
      mergeDuplicateCarePlans(cp);
      const fresh = fresh0.filter(p => getCarePlan(cp, p.id));
      // 取り込んだだけで中身が空の自動作成の計画（保存済みのもの）も、同じ処理で補う（利用者が書いた計画・実施記録のある計画は触らない）
      const emptyAuto = carePlanList(cp).filter(p => cpIsEmptyAutoPlan(p) && !fresh.some(f => f.id === p.id));
      const withModel = cpFillFromModel(cp, [...fresh, ...emptyAuto]);
      refineCarePlans(cp);
      return { fresh, withModel, updated: stale.updated, kept: stale.kept, filled: emptyAuto.length };
    }
    // 計画の目標・OP/TP/EPが全て空で、利用者が手を入れていない自動作成の計画か
    function cpIsEmptyAutoPlan(p) {
      return cpIsAutoPlan(p) && !(p.records || []).length && !String(p.goalLong || '').trim() && !String(p.goalShort || '').trim() && !(p.op || []).length && !(p.tp || []).length && !(p.ep || []).length;
    }
    // 関連図から取り込んだ計画に、この患者の記録から作った目標・OP/TP/EPを入れる。取り込み方によらず同じ処理を通す（空の計画を作らない）
    function cpFillFromModel(cp, plans) {
      let n = 0;
      plans.forEach(p => {
        carePlanOpen.add(p.id);
        const m = cpModelOrFallback(cp, p);
        if (!m) return;
        const patch = {};
        if (!String(p.goalLong || '').trim()) patch.goalLong = m.goalLong;
        if (!String(p.goalShort || '').trim()) patch.goalShort = m.goalShort;
        ['op', 'tp', 'ep'].forEach(k => { if (!p[k].length && m[k] && m[k].length) patch[k] = [...m[k]]; });
        if (Object.keys(patch).length) { updateCarePlan(cp, p.id, { ...patch, reasonNeeded: true, source: 'rules' }); n++; }
      });
      return n;
    }

    // 書き出し・重点アセスメントなど、看護問題や看護計画を使う出力の前に呼ぶ。看護計画の画面を開いていなくても、記録から看護問題と計画を作ってから使う
    // （作る処理は何度呼んでも増えない。手を入れた計画・消した問題には触らない。記録が変わらない間は再計算しない）
    const cpEnsureMemo = new WeakMap();
    function cpEnsureBuilt(cp) {
      if (!cp || !Array.isArray(cp.items) || !cp.items.some(i => i && i.type !== 'unnecessary')) return;
      const sig = cp.items.length + '|' + cp.items.map(i => `${i.id}:${String(i.text || '').length}:${(i.hendersonIds || []).join('.')}`).join(',') + '|' + Object.keys(cp.carePlans || {}).length;
      if (cpEnsureMemo.get(cp) === sig) return;
      // 関連図がまだないときは、先に記録から作る（看護問題の要因の説明・計画の根拠は、関連図の因果関係を使う）
      try {
        if (!(cp.relationMap && cp.relationMap.nodes && cp.relationMap.nodes.length) && typeof buildRelationMapFromRecord === 'function') {
          const map = buildRelationMapFromRecord(cp);
          if (map && map.nodes.length) { try { rmImportClinicalEntities(map, cp, { looseDrugs: false }); } catch (e) { /* keep the base map */ } if (typeof rmCommit === 'function') rmCommit(cp, map, { pushUndo: false, render: false }); else cp.relationMap = map; }
        }
      } catch (e) { console.warn('Relation map preparation failed:', e); }
      try { autoBuildCarePlans(cp, { notify: false }); } catch (e) { console.warn('Care plan preparation failed:', e); }
      cpEnsureMemo.set(cp, cp.items.length + '|' + cp.items.map(i => `${i.id}:${String(i.text || '').length}:${(i.hendersonIds || []).join('.')}`).join(',') + '|' + Object.keys(cp.carePlans || {}).length);
    }
    function autoBuildCarePlans(cp, { notify = true } = {}) {
      if (!cp) return 0;
      const before = JSON.stringify(cp.carePlans || {});
      let r;
      try { r = buildCarePlansByRules(cp, { skipDeleted: true }); } catch (err) { console.warn('Care plan generation failed:', err); return 0; }
      if (!r.fresh.length) {

        try {
          refineCarePlans(cp);
          if (JSON.stringify(cp.carePlans || {}) !== before) commitCarePlanChange(cp, false);
        } catch (err) { console.warn('Care plan refinement failed:', err); }
        if (notify && r.updated) showToast(`古い版で自動作成した看護計画を${r.updated}件、新しい内容に更新しました。更新前の内容は、各計画の「更新前の内容」に残っています`, 'info', 8000);
        return 0;
      }
      commitCarePlanChange(cp, false);
      if (notify && r.updated) showToast(`古い版で自動作成した看護計画を${r.updated}件、新しい内容に更新しました。更新前の内容は、各計画の「更新前の内容」に残っています`, 'info', 8000);
      if (notify) showToast(`記録から看護計画を${r.fresh.length}件、自動で作りました。この患者に合うか確かめて、理由を書いて直してください。内容は「計画をチェック」で確かめられます`, 'success', 7000);
      return r.fresh.length;
    }
    window.buildCarePlansByRulesUI = function() {
      const cp = getCurrentPatient();
      const operationBefore = careOperationSnapshot(cp);
      if (!(cp.items || []).some(i => i.type !== 'unnecessary')) return showToast('カードがありません。先に「分類開始」で分類してください', 'warn');
      const { fresh, withModel } = buildCarePlansByRules(cp);
      if (!fresh.length) return showToast('作れる看護問題が記録から見つからないか、すべて看護計画にあります', 'info');
      rememberCareOperation(cp, operationBefore);
      commitCarePlanChange(cp);
      showToast(`看護計画を${fresh.length}件作りました（うち${withModel}件に目標・OP/TP/EPの手本を入れました）。この患者に合うか確かめて、理由を書いて直してください`, 'success', 7000);
    };
    window.importCarePlansFromMapUI = function() {
      const cp = getCurrentPatient();
      const operationBefore = careOperationSnapshot(cp);
      if (!cp.relationMap) return showToast('関連図がまだありません。「関連図」のページで作ってから取り込んでください', 'warn', 6000);
      const fresh = importCarePlansFromMap(cp);
      if (!fresh.length) return showToast('関連図の看護問題は、すべて看護計画にあります', 'info');
      fresh.forEach(p => applyCarePlanValidation(cp, p));
      cpFillFromModel(cp, fresh);
      rememberCareOperation(cp, operationBefore);
      commitCarePlanChange(cp);
      showToast(`関連図から看護問題を${fresh.length}件取り込みました（根拠データつき）。目標・OP/TP/EPはこの患者に合わせて書きましょう`, 'success', 6000);
    };

    async function askCareReason(title, suggestion) {
      const v = await openDialog({ title, message: `${suggestion ? `提案：${suggestion}\n\n` : ''}この患者に必要な理由を、記録のデータ（値・言葉・状態）を使って書いてください。書くと計画に入ります。`, inputValue: '', placeholder: '例：術後1日目で創部痛NRS6、痛みで深呼吸できていないため', confirmLabel: '理由を書いて使う' });
      if (v === null || v === undefined) return null;
      const t = String(v).trim();
      if (t.length < 6) { showToast('理由を、記録のデータを使って書いてください（短すぎます）', 'warn'); return null; }
      return t;
    }
    function addCareReason(p, text, about, now = new Date().toISOString()) {
      p.reasons = [...(Array.isArray(p.reasons) ? p.reasons : []), { text, about: about || '', at: now }].slice(-30);
      p.reasonNeeded = false;
      p.updatedAt = now;
    }
    window.writeCareReasonUI = async function(id) {
      const cp = getCurrentPatient();
      const operationBefore = careOperationSnapshot(cp);
      const p = getCarePlan(cp, id);
      if (!p) return;
      const t = await askCareReason(`「${p.problem || '（無題）'}」がこの患者に必要な理由`, '');
      if (!t) return;
      if (!careOperationStillCurrent(cp, operationBefore)) return;
      addCareReason(p, t, 'この看護問題');
      rememberCareOperation(cp, operationBefore);
      commitCarePlanChange(cp);
    };

    window.useGoalExampleUI = async function(id) {
      const cp = getCurrentPatient();
      const operationBefore = careOperationSnapshot(cp);
      const p = getCarePlan(cp, id);
      if (!p) return;
      const r = reviewCarePlan(cp, p);
      const ex = (r.items.find(i => i.key === 'goal') || {}).example || r.goalExample;
      const v = await openDialog({ title: '短期目標を書き直す', message: '例は、この患者の記録の値を使った「書き方の見本」です。そのまま使わず、期限・数値・患者の状態をこの患者に合わせて直してください。\n「いつまでに」「患者が」「どうなる」「何をもって達成と判断するか」', inputValue: ex, placeholder: '例：次の評価日までに、安静時の創部痛がNRS5からNRS3以下となり、苦痛なく休息できる', confirmLabel: '短期目標にする' });
      if (v === null || v === undefined || !String(v).trim()) return;
      let goalReason = '';
      if (String(v).trim() === ex) {
        const ok = await openDialog({ title: '例のままですが、よいですか？', message: '期限や数値が、この患者に合っているか確かめましたか？（例のまま使うときは、理由を書きます）', confirmLabel: '理由を書いて使う', secondaryLabel: '直す' });
        if (ok !== true) return;
        const why = await askCareReason('この目標にした理由', ex);
        if (!why) return;
        goalReason = why;
      }
      if (!careOperationStillCurrent(cp, operationBefore)) return;
      if (goalReason) addCareReason(p, goalReason, '短期目標');
      updateCarePlan(cp, id, { goalShort: String(v).trim() });
      rememberCareOperation(cp, operationBefore);
      commitCarePlanChange(cp);
      showToast('短期目標を書き直しました', 'success');
    };
    window.addMissingOpUI = async function(id, idx) {
      const cp = getCurrentPatient();
      const operationBefore = careOperationSnapshot(cp);
      const p = getCarePlan(cp, id);
      if (!p) return;
      const r = reviewCarePlan(cp, p);
      const label = ((r.items.find(i => i.key === 'op') || {}).add || [])[idx];
      if (!label) return;
      const why = await askCareReason('OPに足す理由', `${label}を観察する`);
      if (!why) return;
      if (!careOperationStillCurrent(cp, operationBefore)) return;
      updateCarePlan(cp, id, { op: [...p.op, `${label}を観察する`] });
      addCareReason(p, why, `OP：${label}`);
      rememberCareOperation(cp, operationBefore);
      commitCarePlanChange(cp);
    };

    window.applyCareModelUI = function(id) {
      const cp = getCurrentPatient();
      const operationBefore = careOperationSnapshot(cp);
      const p = getCarePlan(cp, id);
      if (!p) return;
      const m = reviewCarePlan(cp, p).model;
      if (!m) return;
      const patch = {};
      if (!String(p.goalLong || '').trim()) patch.goalLong = m.goalLong;
      if (!String(p.goalShort || '').trim()) patch.goalShort = m.goalShort;
      ['op', 'tp', 'ep'].forEach(k => { if (!p[k].length && m[k] && m[k].length) patch[k] = [...m[k]]; });
      if (!Object.keys(patch).length) return showToast('空欄がないので、手本は入れませんでした（書いてある内容はそのままです）', 'info');
      updateCarePlan(cp, id, { ...patch, reasonNeeded: true });
      rememberCareOperation(cp, operationBefore);
      commitCarePlanChange(cp);
      showToast('手本を空欄に入れました。この患者に合うか確かめて、直してください', 'success');
    };
    window.moveTpToOpUI = function(id, idx) {
      const cp = getCurrentPatient();
      const operationBefore = careOperationSnapshot(cp);
      const p = getCarePlan(cp, id);
      if (!p) return;
      const line = cpObservationLines(p.tp)[idx];
      if (!line) return;
      updateCarePlan(cp, id, { tp: p.tp.filter(l => l !== line), op: p.op.includes(line) ? p.op : [...p.op, line] });
      rememberCareOperation(cp, operationBefore);
      commitCarePlanChange(cp);
    };

    const carePlanReviewOpen = new Set();
    window.toggleCarePlanReview = function(id) {
      if (carePlanReviewOpen.has(id)) carePlanReviewOpen.delete(id); else carePlanReviewOpen.add(id);
      renderCarePlans();
    };
    function cpModelBlockHtml(m, title) {
      if (!m) return '';
      const list = (label, arr) => arr && arr.length ? `<div><b>${label}</b><ul>${arr.map(t => `<li>${escapeHtml(t)}</li>`).join('')}</ul></div>` : '';
      const one = (label, t) => t ? `<div><b>${label}</b><p>${escapeHtml(t)}</p></div>` : '';
      return `<div class="cpr-model"><span><i class="fa-solid fa-book-open"></i> ${title}<small>この患者の記録を使った例です。そのまま写さず、この患者に合わせて直して使います</small></span>${one('長期目標', m.goalLong)}${one('短期目標', m.goalShort)}${list('OP（観察）', m.op)}${list('TP（援助）', m.tp)}${list('EP（教育）', m.ep)}</div>`;
    }
    function carePlanReviewHtml(cp, p) {
      const pid = safeDomId(p.id);
      const r = reviewCarePlan(cp, p);
      const icon = l => l === 'ok' ? '<i class="fa-solid fa-circle-check"></i>' : l === 'info' ? '<i class="fa-solid fa-circle-info"></i>' : '<i class="fa-solid fa-triangle-exclamation"></i>';
      const rows = r.items.map(it => {
        let extra = '';
        if (it.key === 'goal' && it.goal && !it.goal.empty) {
          const dot = (ok, l) => `<span class="cpr-dot${ok ? ' ok' : ''}">${ok ? '✓' : '—'} ${l}</span>`;
          extra += `<div class="cpr-goal4">${dot(it.goal.deadline, 'いつまでに')}${dot(it.goal.subject, '患者が')}${dot(it.goal.change, 'どうなる')}${dot(it.goal.measure, '達成の判断')}</div>`;
        }
        if (it.key === 'goal' && it.example) extra += `<div class="cpr-ex"><span>この患者の記録を使った目標の例</span><p>${escapeHtml(it.example)}</p><button type="button" class="my-asm-link" onclick="useGoalExampleUI('${pid}')"><i class="fa-solid fa-pen"></i> 例を見ながら書き直す</button></div>`;
        if (it.key === 'op' && it.add && it.add.length) extra += `<div class="cpr-adds">${it.add.map((a, k) => `<button type="button" class="cpr-add" onclick="addMissingOpUI('${pid}', ${k})" title="理由を書いてからOPに足します"><i class="fa-solid fa-plus"></i> ${escapeHtml(a)}</button>`).join('')}</div>`;
        if (it.key === 'tp' && it.moveToOp && it.moveToOp.length) extra += `<div class="cpr-adds">${it.moveToOp.map((a, k) => `<button type="button" class="cpr-add" onclick="moveTpToOpUI('${pid}', ${k})" title="このTPをOP（観察計画）へ移します"><i class="fa-solid fa-arrow-right-arrow-left"></i> OPへ移す：${escapeHtml(String(a).slice(0, 24))}</button>`).join('')}</div>`;
        if (it.key === 'evidence' && it.evidence && it.evidence.length) extra += `<div class="cpr-ev">${it.evidence.map(e => `<span>${escapeHtml(e)}</span>`).join('')}</div>`;
        return `<li class="cpr-item cpr-${it.level}"><div class="cpr-head">${icon(it.level)} <b>${escapeHtml(it.label)}</b>${it.level === 'ok' ? '<span class="cpr-okt">問題なし</span>' : ''}</div>${it.msgs.map(m => `<p>${escapeHtml(m)}</p>`).join('')}${extra}</li>`;
      }).join('');
      const modelHtml = r.model ? cpModelBlockHtml(r.model, 'この看護問題の手本') + `<button type="button" class="my-asm-link" onclick="applyCareModelUI('${pid}')"><i class="fa-solid fa-wand-magic-sparkles"></i> 手本を空欄に入れる（書いてある所はそのまま）</button>` : '';
      return `<div class="cpr" id="cpr-${pid}"><div class="cpr-title"><i class="fa-solid fa-clipboard-list"></i> 計画のチェック<span class="my-asm-muted">要確認 ${cpReviewCount(r)}件</span></div><ul class="cpr-list">${rows}</ul>${modelHtml}</div>`;
    }

    const CP_SET_TOPICS = [
      ['分割食', /分割食/], ['栄養士の指導・食事療法', /栄養士|栄養指導|食事療法|カロリー制限|エネルギー/], ['低血糖の対応', /低血糖|ブドウ糖/],
      ['インスリン手技', /インスリン|自己注射/], ['血糖測定', /血糖測定|SMBG|血糖値/], ['フットケア', /フットケア|足の観察|足趾/],
      ['ナースコール・症状の伝え方', /ナースコール|症状.{0,6}伝え|知らせ/], ['服薬の指導', /服薬|内服/], ['転倒予防', /転倒|転落/], ['感染予防（手洗い・清潔）', /手洗い|手指衛生|清潔|感染予防/]
    ];
    function cpBigrams(t) { const s = String(t).normalize('NFKC').replace(/[\s。、，,.・]/g, ''); const set = new Set(); for (let i = 0; i < s.length - 1; i++) set.add(s.slice(i, i + 2)); return set; }
    function cpSimilar(a, b) {
      const x = cpBigrams(a), y = cpBigrams(b);
      if (x.size < 6 || y.size < 6) return false;
      let inter = 0; x.forEach(g => { if (y.has(g)) inter++; });
      return inter / (x.size + y.size - inter) >= 0.6;
    }

    function reviewCarePlanSet(cp) {
      const plans = carePlanList(cp).map(p => normalizeCarePlan({ ...p }));
      const out = { dups: [], overlaps: [], gaps: [], covered: [] };
      if (plans.length < 2) return out;
      const name = p => `「${p.problem || '無題'}」`;
      const act = p => [p.goalShort, p.goalLong, ...p.tp, ...p.ep].join('\n').normalize('NFKC');

      const epOf = (p, fam) => p.ep.filter(l => !!/家族|妻|夫|娘|息子/.test(l) === fam).join('\n').normalize('NFKC');
      CP_SET_TOPICS.filter(([label]) => !/ナースコール|感染予防|服薬|転倒/.test(label)).forEach(([label, re]) => {
        [false, true].forEach(fam => {
          const hit = plans.filter(p => re.test(epOf(p, fam)));
          if (hit.length >= 2) out.dups.push({ title: label, msg: `「${label}」の${fam ? '家族への' : ''}説明が${hit.map(name).join('と')}の教育計画（EP）に書かれています。同じ説明・理解確認を2回書かず、片方にまとめるか、問題ごとに目的（何を解決するか）と達成条件を分けましょう` });
        });
      });

      const seen = new Set();
      for (let i = 0; i < plans.length; i++) for (let j = i + 1; j < plans.length; j++) {
        ['tp', 'ep'].forEach(k => plans[i][k].forEach(a => plans[j][k].forEach(b => {
          const key = `${i}-${j}-${a}`;
          if (!seen.has(key) && cpSimilar(a, b)) { seen.add(key); out.dups.push({ title: '似た文', msg: `${name(plans[i])}と${name(plans[j])}に、ほぼ同じ${k.toUpperCase()}があります：「${String(a).slice(0, 40)}」` }); }
        })));
      }

      const byDom = {};
      plans.forEach(p => { const d = cpDomainOf(p); if (d) (byDom[d.key] = byDom[d.key] || []).push(p); });
      Object.values(byDom).filter(a => a.length >= 2).forEach(a => out.overlaps.push({ title: '同じ種類の問題', msg: `${a.map(name).join('と')}は同じ種類の問題です。別の問題として残すなら、目的と達成条件を分けましょう` }));

      const ctxText = cpRecordContext(cp).text;
      [['家族への指導・支援', /キーパーソン|妻|夫|家族|娘|息子/, /家族|妻|夫|娘|息子|キーパーソン/], ['仕事・生活への配慮', /仕事|勤務|職場|通勤|復職/, /仕事|勤務|職場|通勤|復職/]].forEach(([label, recRe, planRe]) => {
        if (!recRe.test(ctxText)) return;
        const hit = plans.filter(p => planRe.test(act(p)));
        if (hit.length) out.covered.push({ title: label, msg: `${label}は${hit.map(name).join('・')}に書かれています（1つの計画に無くても、全体では入っています）` });
        else out.gaps.push({ title: label, msg: `記録に出てくる${label}が、どの計画にも書かれていません` });
      });
      return out;
    }

    const carePlanSetState = { open: false };
    function carePlanSetReviewHtml(cp) {
      if (!carePlanSetState.open) return '';
      const local = reviewCarePlanSet(cp);
      const group = (title, icon, cls, arr) => arr.length ? `<div class="cps-group ${cls}"><b><i class="fa-solid ${icon}"></i> ${title}</b><ul>${arr.map(x => `<li>${escapeHtml(x.msg || [x.title ? `${x.title}：` : '', x.comment || ''].join(''))}${x.suggestion ? `<span class="cpr-sugg">提案：${escapeHtml(x.suggestion)}</span>` : ''}</li>`).join('')}</ul></div>` : '';
      const n = carePlanList(cp).length;
      let h = `<div class="cps"><div class="cpr-title"><i class="fa-solid fa-layer-group"></i> 全計画のチェック<span class="my-asm-muted">計画どうしの重複・補完・不足を見ます</span><button type="button" class="my-asm-link" onclick="closeCarePlanSetReview()">閉じる</button></div>`;
      if (n < 2) h += '<p class="my-asm-muted">計画が2件以上あると、重複や補完を確かめられます。</p>';
      else {
        const any = local.dups.length || local.overlaps.length || local.gaps.length;
        h += group('重複', 'fa-clone', 'warn', [...local.dups, ...local.overlaps]) + group('全体では入っている', 'fa-circle-check', 'ok', local.covered) + group('どの計画にも無い', 'fa-triangle-exclamation', 'warn', local.gaps);
        if (!any) h += '<p class="my-asm-muted">計画どうしの重複・不足は見つかりませんでした。</p>';
      }
      const actions = carePlanSetNextSteps(cp, local);
      h += `<div class="cps-next"><h4>次に行うこと</h4><ol>${actions.map(action => `<li>${escapeHtml(action.text)}${action.planId ? ` <button type="button" class="btn btn-outline" onclick="openCarePlanFromReview(${jsArg(action.planId)})">この計画を見直す</button>${action.missing ? ` <button type="button" class="btn btn-outline" onclick="fillMissingCareSectionsUI(${jsArg(action.planId)})">空欄に追記案を入れる</button>` : ''}` : ''}</li>`).join('')}</ol></div>`;
      h += '</div>';
      return h;
    }
    function renderCarePlanSetReview() {
      const el = document.getElementById('careplan-set-review');
      if (el) el.innerHTML = carePlanSetReviewHtml(getCurrentPatient());
    }
    window.openCarePlanSetReview = function() { carePlanSetState.open = true; renderCarePlanSetReview(); const el = document.getElementById('careplan-set-review'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' }); };
    window.closeCarePlanSetReview = function() { carePlanSetState.open = false; renderCarePlanSetReview(); };
    function carePlanSetNextSteps(cp, review = reviewCarePlanSet(cp)) {
      const actions = [];
      if (!carePlanList(cp).length) return [{ text: '原文と分類したカードを確認し、看護問題・目標・OP・TP・EPを作成してください。計画を作成してから、重複や不足を見直してください。' }];
      carePlanList(cp).forEach(plan => {
        if (['ended', 'resolved', 'paused'].includes(plan.status)) {
          actions.push({ planId: plan.id, text: `「${plan.problem}」は${CARE_PLAN_STATUSES.find(s => s.key === plan.status).label}です。その判断の根拠と患者の反応、再評価・再開が必要になる条件を記録してください。` });
          return;
        }
        const last = latestCareRecord(plan);
        const outcome = evaluateCarePlanFromRecords(plan).result;
        const followUp = !last ? '' : outcome === 'achieved'
          ? '目標の達成が記録されています。患者の現状を確認し、計画を継続するか終了するか判断して、その理由を記録してください。'
          : ['partial', 'not'].includes(outcome)
            ? `${outcome === 'partial' ? '一部達成' : '未達成'}の理由を患者の反応と原文から確認し、援助内容・回数・タイミングの修正案と再評価の時期を記録してください。`
            : '最新の実施記録では目標の達成状況を確認できません。患者の反応を目標と照合し、評価できない場合は不足する情報と確認する時期を記録してください。';
        let action;
        const missing = ['op', 'tp', 'ep'].filter(k => !plan[k]?.length);
        if (missing.length) action = { planId: plan.id, missing: true, text: `「${plan.problem}」の${missing.map(k => k.toUpperCase()).join('・')}を補い、誰が・いつ・どのように行うか、患者の記録と現在の指示に合わせて具体化してください。` };
        else {
          const warnings = reviewCarePlan(cp, plan).items.filter(check => check.level === 'warn');
          if (warnings.length) action = { planId: plan.id, text: `「${plan.problem}」：${warnings.map(check => check.label).join('・')}を見直してください。${warnings[0].msgs[0] || ''}` };
        }
        if (followUp) {
          if (action) action.text += followUp;
          else action = { planId: plan.id, text: `「${plan.problem}」：${followUp}` };
        }
        if (action) actions.push(action);
      });
      if (review.dups.length || review.overlaps.length) actions.push({ text: '重複する援助・説明は主に担当する計画を決め、他の計画はその計画を参照してください。問題の目的が違うものは、目標と達成条件を分けて残してください。' });
      review.gaps.forEach(gap => actions.push({ text: `${gap.msg}。担当する計画を決め、援助内容・説明内容と理解の確認方法をTP・EPへ追記してください。` }));
      if (!actions.length) actions.push({ text: '実施後の患者の反応と目標の達成状況を記録してください。未達成の場合は原因を確認し、援助の内容・回数・タイミングを再評価してください。' });
      return actions;
    }
    window.openCarePlanFromReview = function(id) {
      carePlanOpen.add(id); carePlanReviewOpen.add(id); renderCarePlans();
      [...document.querySelectorAll('.cp-card[data-care-plan-id]')].find(el => el.dataset.carePlanId === id)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    };
    window.fillMissingCareSectionsUI = function(id) {
      const cp = getCurrentPatient(), plan = getCarePlan(cp, id);
      if (!plan) return;
      const model = cpModelOrFallback(cp, plan);
      if (!model) return showToast('追記案の根拠が不足しています。原文を確認して作成してください', 'warn');
      const before = careOperationSnapshot(cp), patch = {};
      ['op', 'tp', 'ep'].forEach(k => { if (!plan[k]?.length && model[k]?.length) patch[k] = [...model[k]]; });
      if (!Object.keys(patch).length) return showToast('空欄に入れられる追記案がありません。原文・現在の指示を確認し、この看護問題に必要な内容を入力してください', 'warn');
      updateCarePlan(cp, id, { ...patch, reasonNeeded: true });
      rememberCareOperation(cp, before); commitCarePlanChange(cp);
      showToast('空欄に追記案を入れました。原文・現在の指示と照合し、具体的な援助に整えてください', 'success');
    };

    function buildCarePlansText(cp, { withRecords = true, recordFilter = null } = {}) {
      cpEnsureBuilt(cp);
      return carePlanList(cp).filter(p => carePlanProvenance(cp, p).ok).map((p, k) => {
        const lines = [`#${k + 1} ${p.problem || '（無題）'}（${CARE_PLAN_STATUSES.find(s => s.key === p.status).label}）`];
        if (p.overlapNote) lines.push(`注：${p.overlapNote}`);
        if (p.priorityReason && !p.orderLocked) lines.push(`順番の理由：${cpPriorityText(p.priorityReason)}`);
        if (p.relatedNeeds.length) lines.push(`関係する項目：${p.relatedNeeds.map(h => `${h}.${hendersonNameOf(h).replace(/^\d+\.\s*/, '')}`).join('・')}`);
        if (p.evidence && p.evidence.length) lines.push(`根拠データ：${p.evidence.join('／')}`);
        if (p.reasons && p.reasons.length) lines.push(`この患者に必要な理由：${p.reasons.map(r => `${r.about ? `（${r.about}）` : ''}${r.text}`).join('／')}`);
        const by = cpDesignBy(p), why = pair => { if (pair && pair[1]) lines.push(`${pair[0]}：${pair[1]}`); };
        why(by.clarification);
        if (p.goalLong) lines.push(`長期目標：${p.goalLong}`);
        if (p.goalShort) lines.push(`短期目標：${p.goalShort}`);
        why(by.indicators);
        CARE_PLAN_SECTIONS.forEach(s => { if (p[s.key].length) lines.push(`${s.label}`, ...p[s.key].map((t, n) => `  ${s.short}${n + 1}. ${t}`)); why(by[s.key]); });
        by.notes.forEach(([l, t]) => lines.push(`${l}：${t}`));
        const recs = withRecords ? p.records.filter(r => !recordFilter || recordFilter(r)) : [];
        if (recs.length) {
          lines.push('実施・評価');
          recs.forEach(r => lines.push(...careRecordLines(r).map(l => `  ${l}`)));
        }
        return lines.join('\n');
      }).join('\n\n') + (() => { const w = typeof cpConsistencyWarnings === 'function' ? cpConsistencyWarnings(cp) : []; return w.length ? `\n\n【整合性の確認（自動・変更はしていません）】\n${w.map(x => `・${x}`).join('\n')}` : ''; })() + (() => { const n = typeof labBackgroundNotes === 'function' ? labBackgroundNotes(cp) : []; return n.length ? `\n\n【検査値と背景の関連（記録にある病名・薬・年齢性別との照合。診断ではありません）】\n${n.map(x => `・${x}`).join('\n')}` : ''; })() + (() => { const n = typeof drugClassNotes === 'function' ? drugClassNotes(cp) : []; return n.length ? `\n\n【使用中の薬の観察（薬のクラスごと。副作用があると決めるものではありません）】\n${n.map(x => `・${x}`).join('\n')}` : ''; })();
    }
    function careRecordLines(r) {
      const ach = CARE_ACHIEVEMENTS.find(a => a.key === r.achievement);
      const out = [`【${formatMyDateTime(r.at)}】${ach && ach.key ? `目標：${ach.label}` : ''}`];
      if (r.doneItems.length) out.push(`実施した計画：${r.doneItems.join('／')}`);
      if (r.doneText) out.push(`実施内容：${r.doneText}`);
      if (r.response) out.push(`患者の反応：${r.response}`);
      if (r.evaluation) out.push(`評価：${r.evaluation}`);
      if (r.revision) out.push(`計画の修正：${r.revision}`);
      return out;
    }

    function buildCarePlansPrintHtml(cp, { withRecords = true } = {}) {
      const plans = carePlanList(cp);
      const esc = t => escapeHtml(String(t == null ? '' : t));
      const row = (label, html) => html ? `<tr><th scope="row" style="width:17%;background:#f7f5f0;">${label}</th><td>${html}</td></tr>` : '';
      const list = arr => arr.length ? `<ol style="margin:0;padding-left:1.4em;">${arr.map(t => `<li>${esc(t)}</li>`).join('')}</ol>` : '';
      const body = plans.map((p, k) => {
        const st = CARE_PLAN_STATUSES.find(x => x.key === p.status);
        const needs = p.relatedNeeds.map(h => `${h}.${hendersonNameOf(h).replace(/^\d+\.\s*/, '')}`).join('・');
        const recs = withRecords ? p.records : [];
        const recTable = recs.length ? `<table style="margin-top:4pt;"><thead><tr><th style="width:15%">日時</th><th>実施内容</th><th style="width:20%">患者の反応</th><th style="width:22%">評価</th><th style="width:16%">計画の修正</th></tr></thead><tbody>${recs.map(r => {
          const ach = CARE_ACHIEVEMENTS.find(a => a.key === r.achievement);
          const done = [r.doneItems.length ? `【実施した計画】${r.doneItems.map(esc).join('／')}` : '', esc(r.doneText)].filter(Boolean).join('<br>');
          return `<tr><td>${esc(formatMyDateTime(r.at))}${ach && ach.key ? `<br><b>${ach.label}</b>` : ''}</td><td>${done || '—'}</td><td>${esc(r.response) || '—'}</td><td>${esc(r.evaluation) || '—'}</td><td>${esc(r.revision) || '—'}</td></tr>`;
        }).join('')}</tbody></table>` : '';
        return `<h2>#${k + 1} ${esc(p.problem || '（無題）')}　<span style="font-weight:400;font-size:9pt;">［${esc(st ? st.label : '')}］</span></h2>
<table style="break-inside:auto;"><tbody>${row('順番の理由', p.orderLocked ? '' : esc(cpPriorityText(p.priorityReason)))}${row('関係する項目', esc(needs))}${row('根拠データ', esc((p.evidence || []).join('／')))}${row('この患者に必要な理由', (p.reasons || []).map(r => `${r.about ? `（${esc(r.about)}）` : ''}${esc(r.text)}`).join('<br>'))}${(by => { const w = pair => pair && pair[1] ? row(esc(pair[0]), esc(pair[1])) : ''; return w(by.clarification) + row('長期目標', esc(p.goalLong)) + row('短期目標', esc(p.goalShort)) + w(by.indicators) + CARE_PLAN_SECTIONS.map(s => row(esc(s.label), list(p[s.key])) + w(by[s.key])).join('') + by.notes.map(([l, t]) => row(esc(l), esc(t))).join(''); })(cpDesignBy(p))}</tbody></table>
${recs.length ? `<div style="font-weight:700;margin:6pt 0 0;">実施・評価の記録</div>${recTable}` : ''}`;
      }).join('');
      const title = `${cp.title || ''}_看護計画`;
      return `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${PRINT_BASE_CSS}
  @page { size: A4 portrait; }
  table { width: 100%; border-collapse: collapse; } th, td { border: .6pt solid #8a8375; padding: 2.5pt 4pt; vertical-align: top; text-align: left; font-size: 8.8pt; }
  tr { break-inside: avoid; page-break-inside: avoid; }
</style></head><body>
${printDocHead('看護計画・実施・評価', cp, `看護計画 ${plans.length}件`)}
${body}
<p class="note">利用者が作成・編集した看護計画です。最終的な判断は医療従事者が行ってください。</p>
</body></html>`;
    }
    window.printCarePlans = function() {
      const cp = getCurrentPatient();
      if (!carePlanList(cp).length) return showToast('書き出す看護計画がありません。先に看護計画を作成してください', 'warn');
      printHtmlDocument(buildCarePlansPrintHtml(cp));
      showToast(isMobilePrintTarget() ? '印刷用の見本を開きました。上の「印刷・PDFに保存」を押してください' : '印刷画面を開きます。「送信先」で「PDFに保存」を選ぶとPDFになります', 'info');
    };
    window.exportCarePlansText = async function() {
      const cp = getCurrentPatient();
      if (!carePlanList(cp).length) return showToast('書き出す看護計画がありません。先に看護計画を作成してください', 'warn');
      const safeTitle = String(cp.title || '患者').replace(/[\\/:*?"<>|]/g, '_');
      const text = `看護計画・実施・評価：${cp.title || ''}\n出力日時: ${new Date().toLocaleString('ja-JP')}\n\n${buildCarePlansText(cp)}\n`;
      if (!(await downloadTextBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), `${safeTitle}_看護計画.txt`))) return;
      showToast('看護計画をテキストで書き出しました', 'success');
    };

    function onCarePlanViewShown() { try { autoBuildCarePlans(getCurrentPatient()); } catch (e) { console.warn(e); } renderCarePlans(); }

if (typeof module !== 'undefined' && module.exports) {
  Object.assign(module.exports, {
    clauseClip, cpIsAutoPlan, cpEnsureBuilt, cpIsEmptyAutoPlan, cpFillFromModel, cpUpdateStalePlans, CP_GEN_VERSION,
    inferUntaggedReason, untaggedContextEffects, untaggedTextKey, untaggedReviewOf, setUntaggedReview, applyUntaggedReviews, untaggedReviewItems, untaggedReviewCounts, untaggedSectionHtml,
    buildCarePlansPrintHtml, buildCarePlansText, buildCarePlansByRules, autoBuildCarePlans, carePlanList, deleteCarePlan, cpEnrichPlan, cpDesignLines, cpDesignBy, CP_ORAL_CARE_TP,
    formatCardTimestamp, MISSING_CHECK_STATUSES, missingInfoItems, missingCheckStatus, missingCheckCounts, setMissingCheck, missingCheckCardHtml,
    carePlanInlineNotes, captureCarePlanEvidence, carePlanEvidenceChanges, refreshCarePlanEvidence, CARE_PLAN_SECTIONS, carePlanList, createCarePlan, getCarePlan, updateCarePlan, deleteCarePlan, moveCarePlan, carePlanLinesToList,
    addCareRecord, updateCareRecord, deleteCareRecord, parseCarePlanText, buildMissingInfoText, importCarePlans, guessPlanNeeds, buildCarePlansText, carePlanCardHtml,
    cpModelFor, CP_REVIEW_ITEMS, CP_DOMAINS, cpDomainOf, collapseVitalCards, collapseLabCards,
    globalAppData, GENERATED_RESULT_FIELDS, sourceRevisionOf, foreignTermsInText, cpConsistencyWarnings, labBackgroundNotes, labBackgroundContext, drugClassNotes, LAB_REFERENCE_TABLE, DRUG_CLASS_OBSERVATION, cpDedupeOverlappingPlans, krTerms, krNames, krIsMedicalTerm, CARE_PLAN_KNOWLEDGE, CPK_ROWS_294, CPK_ROWS_295, CPK_ROWS_296, CPK_ROWS_297, CPK_ROWS_298, CPK_ROWS_299, CPK_ROWS_300, CPK_ROWS_301, CPK_ROWS_302, CPK_ROWS_303,CPK_ROWS_304, CPK_ROWS_305, CPK_ROWS_306, CPK_ROWS_307, CPK_ROWS_308, CPK_ROWS_309, CPK_ROWS_310, CPK_ROWS_311, CPK_ROWS_327, CPK_ROWS_332, knowledgeIndex, knowledgeIndexEntry, knowledgeIndexFind, knowledgeIndexText, cpKnowledgeSuggestions, CP_HIGH_RISK_COMBOS, cpHighRiskCombos, cpStripNegated, cpEvidenceKind, krUnknownTerms, CPK_ROWS_79, CPK_ROWS_100, beginGeneration, commitGeneratedResult, generatedResultStatus, activeGeneratedResult, quarantinedGeneratedResults, quarantineNoticeText, activeDiagnosisCandidates, carePlanProvenance, classificationHealth, buildKnowledgeRequests, knowledgeRequestText, buildImprovementProposals, diseaseSymptomNeeds, CARE_PLAN_STATUSES, carePlanCompleteness, cpFinalizeAutoPlans, cpDeriveLongGoal, CARE_ACHIEVEMENTS, cpPlanKey, cpIsRisk, cpPlanIncoherent, regenerateCarePlanSections, cpModelOrFallback, mergeDuplicateCarePlans, validateCarePlanEvidence, applyCarePlanValidation, prioritizeCarePlans, cpPriorityOf, cpRiskGoalFor,
    cpEducationLines, cpItemWhy, cpAdaptDeviceWords, cpForeignTerms, cpSanitizeRefs, cpResolvePlanId, refineCarePlans, evaluateCarePlanFromRecords, cpGoalCheck, cpRecordContext, reviewCarePlan, importCarePlansFromMap, carePlanReviewHtml, carePlanBasisHtml, cpObservationLines, reviewCarePlanSet, carePlanSetReviewHtml, carePlanSetState, carePlanSetNextSteps
  });
}
