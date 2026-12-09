    // ---- v.322 Why a treatment restriction is set, and ADL broken into component actions ----
    // Restriction table: for an order found in the record (forbidden hip positions, non-weight-bearing, traction, bed rest,
    // fasting, fluid/salt restriction) give the reason (anatomy / pathophysiology), what happens if it is not kept, and which
    // daily actions it affects in each need. A row applies only when its context (e.g. hip replacement) is in the record.
    // ADL decomposition: each need's activity is split into its component actions and the level of help for each is read
    // from the record; components with no record are shown as missing information.

    (window.APP_FILE_VERSIONS = window.APP_FILE_VERSIONS || {})['29'] = 'v.322'; // Version stamp (scripts/stamp-version.js)

    const RS_RULES = [
      { id: 'hip-posterior', re: /屈曲禁止|内旋禁止|内転禁止|脱臼肢位|禁忌肢位|(?:股関節)?[^。、]{0,6}90度以上の屈曲(?:は)?(?:禁止)?/, ctx: /人工骨頭|人工股関節|人工関節|THA|BHA/, not: /前方アプローチ/,
        reason: '人工骨頭置換術を後方から行うと、関節を包む関節包や股関節の後ろの筋（短外旋筋群）に手術の侵襲が加わり、組織が修復されるまで（目安として術後3週間ほど）は股関節の後ろの支えが弱い。股関節を深く曲げる・内側にひねる・内側に閉じると、骨頭が後ろへ押し出されて脱臼しやすいため、これらの肢位が禁じられている（一般的な術式の機序であり、実際の切離・修復の範囲は手術記録で確かめる）',
        risk: '守れないと人工骨頭が脱臼し、強い痛みや整復・再手術が必要になることがある',
        adl: { 4: '低い椅子やベッドからの立ち上がり、足を組む・横向きに寝るときの脚の位置', 6: '靴下や靴をはく、ズボンに足を通すときの前かがみ', 8: '足先を洗う、浴槽をまたぐ動作', 3: '低い便座への着座、トイレでの前かがみ', 9: '布団・畳・和式トイレの生活、床の物を拾う動作' } },
      { id: 'hip-anterior', re: /伸展禁止|外旋禁止|脱臼肢位|禁忌肢位/, ctx: /前方アプローチ/,
        reason: '前方から手術した人工骨頭・人工関節では、股関節の前の支えが弱く、脚を後ろへ伸ばしながら外にひねると骨頭が前へ押し出されて脱臼しやすいため、これらの肢位が禁じられている（一般的な術式の機序であり、実際の範囲は手術記録で確かめる）',
        risk: '守れないと脱臼し、整復や再手術が必要になることがある',
        adl: { 4: '寝返りや立ち上がりで脚を後ろに引く動作', 6: 'ズボンをはくときに脚を外にひねる動作', 9: '振り返りながらの方向転換' } },
      { id: 'non-weight', re: /免荷|荷重(?:制限|禁止|不可)|部分荷重|(?:1\/[23]|[0-9]+kg)荷重/, ctx: /骨折|骨接合|人工|術後|手術/,
        reason: '骨折部や手術で固定した骨が十分に固まるまでは、体重をかけると骨折部がずれたり固定がゆるんだりするため、かけてよい体重が制限されている',
        risk: '守れないと骨折部のずれや固定のゆるみが起こり、治るのが遅れたり再手術になったりすることがある',
        adl: { 4: '立ち上がり・移乗・歩行で患肢にかける体重', 3: 'トイレへの移乗', 8: '入浴やシャワーでの立位' } },
      { id: 'traction', re: /牽引/, ctx: /骨折/,
        reason: '骨折部のずれを戻して骨の位置を保ち、筋肉の縮みと痛みを抑えて手術や骨の癒合を待つため、牽引が行われている',
        risk: '体位や重りがずれると骨折部がずれて痛みが強まる。動けない状態が続くことで、褥瘡・便秘・血栓・筋力の低下も起こりやすい',
        adl: { 4: '寝返りや体位を変える動作', 8: '背部や殿部の清拭', 3: '床上での排泄' } },
      { id: 'bedrest', re: /(?:床上|ベッド上)安静/, ctx: /./,
        reason: '手術や病気の直後で、出血や循環の変化を防ぎ、体の回復を待つために安静が指示されている（指示の具体的な理由は記録で確かめる）',
        risk: '安静が長引くと、筋力の低下・血栓・便秘・褥瘡・肺の合併症が起こりやすい',
        adl: { 4: '起き上がり・移乗・歩行', 3: 'トイレでの排泄（床上排泄になる）', 8: '入浴（清拭になる）', 2: '座って食べる姿勢' } },
      { id: 'fasting', re: /絶食|禁食|NPO/, ctx: /./,
        reason: '手術や検査の前後で腸の動きが戻るのを待つなど、治療上の理由で口から食べることが止められている',
        risk: '長引くと脱水・低栄養・低血糖が起こりやすい',
        adl: { 2: '口から食べること（栄養や水分は点滴で補われる）' } },
      { id: 'fluid-salt', re: /水分制限|飲水制限|塩分制限|減塩/, ctx: /心不全|腎不全|透析|浮腫|CKD/,
        reason: '心臓や腎臓の働きが落ちていると、水分や塩分を体の外に出しきれずにたまり、むくみや息切れを起こすため、摂る量が制限されている',
        risk: '守れないと体重の増加・むくみ・息切れが強まり、心不全の悪化や透析の負担につながる',
        adl: { 2: '飲水量と味付けの調整（口渇や食欲への影響）', 14: '退院後の食事や飲水の自己管理' } }
    ];
    function rsItems(cp) { return (cp && cp.items || []).filter(i => i && !i.deleted && !i.aiSuggested && i.type !== 'unnecessary' && i.text && (i.type === 's' || i.type === 'o')); }
    function rsSeg(t, re) {
      const s = String(t || '').normalize('NFKC'); const m = s.match(re); if (!m) return '';
      const st = Math.max(s.lastIndexOf('、', m.index), s.lastIndexOf('。', m.index)) + 1; let en = s.slice(m.index).search(/[、。]/); en = en < 0 ? s.length : m.index + en;
      return s.slice(st, en).replace(/^[^:：「」、。\d]{1,8}\s*[:：]\s*/, '').trim();
    }
    // The order itself: the matched words, a following bracket or weight ("(トイレ歩行のみ可)", "4kg"), and the word just before it
    // ("キルシュナー牽引"); the reason written in the record ("〜のため") is kept separately.
    function rsOrder(t, re) {
      const s = String(t || '').normalize('NFKC'); const m = s.match(re); if (!m) return null;
      const before = s.slice(0, m.index); const st = Math.max(before.lastIndexOf('、'), before.lastIndexOf('。'), before.lastIndexOf('ため'), before.lastIndexOf(':'), before.lastIndexOf('：'), before.lastIndexOf('は'), before.lastIndexOf(' '), before.lastIndexOf('\t'), before.lastIndexOf('】'), before.lastIndexOf('('), before.lastIndexOf('（'), before.lastIndexOf('より')) + 1;
      const head = s.slice(st, m.index).replace(/^(?:め|で|、|り)/, '').slice(-8);
      const tail = (s.slice(m.index + m[0].length).match(/^\s*(?:[(（][^)）]{0,24}[)）]|\d+(?:\.\d)?\s*kg)/) || [''])[0];
      const why = (before.match(/([^、。:：]{2,24})のため[^、。]{0,4}$/) || [])[1] || '';
      return { order: `${head}${m[0]}${tail}`.trim().replace(/^.*[:：\t】]\s*/, '').replace(/^[、\s]+/, ''), why };
    }
    // Restriction sentences: the reason and risk are written once, in the need where the order is recorded (or 姿勢);
    // other needs that the restriction affects get only the affected actions.
    function restrictionSentences(cp, needId, labels = {}) {
      const items = rsItems(cp);
      const all = items.map(i => String(i.text).normalize('NFKC')).join('\n');
      const out = [];
      RS_RULES.forEach(r => {
        if (!r.ctx.test(all) || (r.not && r.not.test(all)) || !r.adl[needId]) return;
        const hit = items.find(i => r.re.test(String(i.text).normalize('NFKC')) && !/予定|解除|許可された|中止|守れ|指導/.test(rsSeg(i.text, r.re)));
        if (!hit) return;
        const od = rsOrder(hit.text, r.re);
        const home = (hit.hendersonIds || []).includes(needId) || (!(hit.hendersonIds || []).some(n => r.adl[n]) && needId === 4);
        const L = labels[hit.id] ? `（${labels[hit.id]}）` : '';
        // When the record gives its own reason ("NPPV装着中のため"), that reason comes first; the general reason follows only when it adds the mechanism
        const reason = od.why ? `記録では「${od.why}」とされている` : r.reason;
        if (home) out.push(`${od.order}${L}が指示されている。${reason}。${r.risk}。この制限は、${r.adl[needId]}に影響する。`);
        else out.push(`${od.order}の制限があり、${r.adl[needId]}に影響する。`);
      });
      return out.slice(0, 2);
    }

    // ADL components per need and how to read the level of help
    const ADL_PARTS = {
      2: [['姿勢の保持', /座位保持|ベッドアップ|端座位で(?:食|摂)|座って食/], ['食べる動作', /自力摂取|自分で(?:食|摂)|食事介助|摂取介助|スプーン|箸/], ['咀嚼・飲み込み', /咀嚼|嚥下|むせ|飲み込/], ['配膳・下膳', /配膳|下膳|セッティング|食事の準備/], ['買い物・調理', /買い物|調理|料理|自炊|食事を作/]],
      3: [['トイレまでの移動', /トイレ(?:まで|へ)[^。、]{0,6}(?:歩|移動|車椅子|車いす)|トイレ歩行/], ['便座への移乗', /便座|ポータブル|移乗[^。、]{0,6}トイレ|トイレ[^。、]{0,6}移乗/], ['衣類の上げ下ろし', /ズボン|下衣[^。、]{0,4}(?:上げ|下げ)|衣類の(?:上げ|下げ)/], ['排泄の方法', /尿器|便器|床上排泄|おむつ|オムツ|膀胱留置|バルーン|自然排尿|トイレで排/], ['後始末・手洗い', /後始末|陰部(?:の)?清拭|拭く|手洗い/]],
      4: [['寝返り', /寝返り|体位変換/], ['起き上がり', /起き上が|起座/], ['端座位', /端座位|端坐位/], ['立ち上がり・立位', /立ち上が|立位/], ['移乗', /移乗/], ['歩行', /歩行|歩く|歩け/]],
      6: [['上衣', /上衣|上着|かぶり|袖/], ['下衣', /下衣|ズボン|パンツ/], ['靴下・靴', /靴下|靴/], ['ボタン・紐', /ボタン|紐/]],
      8: [['入浴・シャワー', /入浴|シャワー/], ['洗身・清拭', /清拭|洗身|体を拭/], ['洗髪', /洗髪/], ['口腔ケア', /口腔ケア|歯磨き|義歯の洗浄/], ['洗面・整容', /洗面|整容|髭剃り|ひげそり|整髪/]]
    };
    const ADL_LEVEL = [[/全介助|できない|不可|困難/, '全介助'], [/一部介助|軽介助|要介助|介助(?:で|にて|を要|が必要|下)/, '一部介助'], [/見守り|付き添い|監視/, '見守り'], [/自立|自力で|一人で|自分で/, '自立']];
    function adlBreakdown(cp, needId, labels = {}) {
      const parts = ADL_PARTS[needId];
      if (!parts) return '';
      const items = rsItems(cp).filter(i => (i.hendersonIds || []).includes(needId) && !/^入院前|^術前/.test(String(i.timestamp || '')));
      const found = [], missing = [];
      parts.forEach(([name, re]) => {
        // The latest record that names the action and a level of help
        const hit = items.slice().reverse().map(i => { const seg = rsSeg(i.text, re); const lv = seg && ADL_LEVEL.find(([lre]) => lre.test(seg)); return lv ? { i, lv: lv[1] } : null; }).find(Boolean);
        if (hit) found.push(`${name}は${hit.lv}${labels[hit.i.id] ? `（${labels[hit.i.id]}）` : ''}`);
        else missing.push(name);
      });
      if (found.length < 2) return '';
      return `動作に分けてみると、${found.join('、')}である。${missing.length ? `${missing.slice(0, 3).join('・')}の記録はなく、どこまで自分で行えるかを確かめる必要がある。` : ''}`;
    }

if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, { RS_RULES, restrictionSentences, adlBreakdown });
