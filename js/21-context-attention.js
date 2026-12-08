// 文脈の注意機構（トランスフォーマーの考え方を、学習済みモデルを使わずに規則で実装する）
// ・記録の一文一文を「事実」とし、概念（痛み・睡眠・せん妄…）と時期（入院前・術後N日）と否定の有無で表す（埋め込み＋位置符号化）。
// ・問い（観察項目・看護問題・欲求）に対して、意味・言葉・因果・時期の4つの見方（マルチヘッド）で関連の強さを測り、
//   softmax で重みに直して、根拠に使う事実を選ぶ（注意）。否定された事実は「ある」の根拠にしない（極性の門）。
// ・事実どうしの注意（自己注意）で、同じことの重複をまとめ、同じ概念の時間による変化（悪化・改善）を見つける。
// 出力は毎回同じ（確率的な生成をしない）。記録にない事実は作らない。
    (window.APP_FILE_VERSIONS = window.APP_FILE_VERSIONS || {})['21'] = 'v.310'; // Version stamp (scripts/stamp-version.js)

    // 概念の辞書（埋め込みの次元）。看護計画・関連図・充足判定で共通に使う。
    const CTX_CONCEPTS = [
      { key: 'pain', label: '疼痛', re: /疼痛|痛み|痛い|痛く|痛む|創痛|NRS|VAS|鎮痛|ロキソ|カロナール|アセリオ|PCA|レペタン|ボルタレン/, bad: /痛み|痛い|痛く|痛む|痛|NRS\s*[:：]?\s*[1-9]|VAS\s*[:：]?\s*[1-9]|鎮痛/ },
      { key: 'sleep', label: '睡眠', re: /睡眠|眠れ|眠い|入眠|中途覚醒|熟睡|不眠|眠剤|睡眠薬|マイスリー|レンドルミン|ベルソムラ|デエビゴ|寝つ/, bad: /眠れ(?:な|ず)|不眠|中途覚醒|入眠困難|寝つけ|寝付け|浅眠|眠剤|睡眠薬|マイスリー|レンドルミン|ベルソムラ|デエビゴ/ },
      { key: 'delirium', label: 'せん妄', re: /せん妄|見当識|不穏|つじつま|辻褄|幻視|興奮|ここはどこ|自己抜去|抜こうと/ },
      { key: 'leak', label: '縫合不全', re: /縫合不全|吻合部|リーク|排液(?:の)?(?:混濁|性状の変化)|膿性排液/ },
      { key: 'chemo', label: '化学療法・放射線療法', re: /化学療法|抗がん剤|抗癌剤|寛解導入|地固め療法|放射線(?:療法|治療|照射)|シタラビン|ダウノルビシン|シスプラチン|カルボプラチン|パクリタキセル|ドセタキセル|オキサリプラチン|イリノテカン|フルオロウラシル|5-FU|骨髄抑制|好中球減少/ },
      { key: 'neuro', label: '神経障害', re: /脳梗塞|脳出血|くも膜下|片麻痺|麻痺|構音障害|失語|半側空間無視|パーキンソン|振戦|すくみ足|認知症|MMSE|HDS-R/ },
      { key: 'age', label: '高齢', re: /高齢|(?:7[5-9]|[89]\d|1[01]\d)\s*歳/ },
      { key: 'surgery', label: '手術', re: /手術|術後|術式|全身麻酔|腰椎麻酔|硬膜外|人工骨頭|人工関節|置換術|切除術|吻合|OPE|ope/, bad: /(?<!年前に?[^。]{0,12})(?:手術|術後|術式|全身麻酔|腰椎麻酔|硬膜外|置換術|切除術|吻合|OPE|ope)(?![^。]{0,3}歴)(?![^。]{0,8}(?:予定|説明|明日|オリエンテーション|前日|待ち))/ },
      { key: 'immobility', label: '安静・不動', re: /安静(?!時)|臥床|牽引|免荷|ベッド上|床上|体動困難|動けな|寝たきり/ },
      { key: 'mobility', label: '活動・移動', re: /歩行|離床|立位|座位|端坐位|移乗|車椅子|歩行器|杖|リハビリ|PT|MMT|筋力|ADL|起き上が/, bad: /介助|できな|困難|低下|MMT\s*[:：]?\s*[0-3]|ふらつ/ },
      { key: 'fall', label: '転倒', re: /転倒|転落|ふらつ|つまず|よろけ/ },
      { key: 'vte', label: '静脈血栓', re: /血栓|DVT|塞栓|ダイマー|ホーマンズ|弾性ストッキング|フットポンプ|下肢の?腫脹|ふくらはぎ/, bad: /血栓|DVT|塞栓|ダイマー[^。]{0,6}(?:高|上昇|↑)|下肢の?腫脹|ふくらはぎ[^。]{0,6}(?:痛|腫)|ホーマンズ(?:徴候)?(?:陽性|\(\+\)|（\+）)/ },
      { key: 'resp', label: '呼吸', re: /SpO2|呼吸|痰|肺|酸素|咳|喘鳴|息切れ|息苦し|無気肺|喀出|排痰/, bad: /SpO2\s*[:：]?\s*(?:[0-8]\d|9[0-3])\s*%|(?<![排喀])痰(?![^。、]{0,3}(?:可能|自力))|咳|喘鳴|息切れ|息苦し|無気肺|酸素(?:投与|吸入|\s*\d)|喀出(?:が|でき)?(?:て)?(?:いな|な|不十分|困難)|排痰困難/ },
      { key: 'infection', label: '感染・炎症', re: /発熱|体温|BT|℃|CRP|WBC|白血球|発赤|熱感|感染|排膿|滲出/, bad: /発熱|(?:BT|体温|KT)\s*[:：]?\s*3[89]\.\d|CRP\s*[:：]?\s*(?:[3-9]|\d{2})(?:\.\d)?(?!\s*(?:以下|未満))|発赤|熱感|排膿|感染(?!症[】\]:：]|症検査)/ },
      { key: 'nutrition', label: '栄養', re: /食事|摂取|[0-9]割|Alb|アルブミン|TP|体重|BMI|食欲|経口|栄養/, bad: /(?:食事|摂取)[^。]{0,10}?[0-5]\s*割|摂取量?(?:の)?低下|食欲(?:不振|低下|がない|なし)|体重(?:の)?減少|Alb\s*[:：]?\s*(?:[0-2]\.\d|3\.[0-4])/ },
      { key: 'bowel', label: '排便', re: /排便|便秘|腸蠕動|腸音|腹部膨満|下剤|緩下|ガス|排ガス|マグミット|酸化マグネシウム/, bad: /便秘|排便(?:なし|がない|が?\s*\d\s*日(?:間)?(?:ない|なし))|腹部膨満|下剤|緩下剤|マグミット|酸化マグネシウム/ },
      { key: 'urine', label: '排尿', re: /排尿|尿量|尿意|失禁|バルーン|尿道カテーテル|導尿|頻尿|残尿|夜間[^。]{0,6}トイレ|夜中[^。]{0,6}トイレ|トイレに[^。]{0,4}起き/, bad: /バルーン|尿道カテーテル|失禁|頻尿|残尿|尿閉|導尿|夜間[^。]{0,6}トイレ|夜中[^。]{0,6}トイレ|トイレに[^。]{0,4}起き/ },
      { key: 'skin', label: '皮膚', re: /褥瘡|皮膚|仙骨|踵|圧迫|表皮剥離|ずれ|浮腫/, bad: /褥瘡|発赤|表皮剥離|浮腫|圧迫/ },
      { key: 'anxiety', label: '不安', re: /不安|心配|怖|こわ|恐|落ち込|緊張|気がかり/ },
      { key: 'knowledge', label: '理解・学習', re: /理解|説明|知りたい|教えて|わから|分から|パンフレット|指導|覚え|頭に入らない|覚えられな|覚えきれ|間違え/, bad: /わから|分から|知りたい|教えて|理解(?:不足|が乏し|できな|していな)|頭に入らない|覚えられな|覚えきれ|間違え/ },
      { key: 'family', label: '家族・社会', re: /家族|妻|夫|息子|娘|面会|キーパーソン|同居|独居|介護保険|サービス/, bad: /独居|介護|面会(?:なし|がない)/ },
      { key: 'selfcare', label: 'セルフケア', re: /更衣|清拭|入浴|シャワー|洗髪|整容|歯磨き|口腔|トイレ|介助|自立|見守り/, bad: /介助|できな|困難/ },
      { key: 'circulation', label: '循環', re: /血圧|脈拍|心拍|HR|Hb|ヘモグロビン|出血(?!量|なし|は?な)|貧血|頻脈/, bad: /貧血|出血|Hb\s*[:：]?\s*(?:[0-9]|1[01])\.\d|頻脈|血圧(?:の)?低下|起立性/ },
      { key: 'drain', label: 'ドレーン・ライン', re: /ドレーン|排液|点滴|ルート|ライン|カテーテル|チューブ/ },
      { key: 'med', label: '薬剤', re: /内服|投与|服用|処方|[0-9]\s*mg(?!\s*\/)|錠/ },
      { key: 'swallow', label: '嚥下', re: /嚥下|むせ|誤嚥|飲み込|とろみ|嚥下調整食/, bad: /むせ|誤嚥|飲み込(?:みにく|めな|みづら)|嚥下(?:困難|障害|機能の?低下)/ },
      { key: 'fluid', label: '体液', re: /浮腫|むくみ|脱水|口渇|尿量|水分出納|IN\s*\/?\s*OUT|多尿|体重増加|ツルゴール|皮膚の乾燥/, bad: /浮腫|むくみ|脱水|口渇|尿量(?:の)?(?:減少|低下)|体重(?:が)?増加|ツルゴール(?:の)?低下|多尿/ },
      { key: 'nausea', label: '悪心・嘔吐', re: /悪心|嘔気|吐き気|嘔吐|むかむか|むかつ|制吐|気持ち悪|気分不快|ムカムカ/ },
      { key: 'glucose', label: '血糖', re: /血糖|HbA1c|インスリン|低血糖|高血糖|BS\s*[:：]?\s*\d/, bad: /低血糖|高血糖|血糖(?:値)?(?:が)?(?:高|低|不安定)|HbA1c\s*[:：]?\s*(?:[7-9]|1\d)\.\d|血糖[^。、]{0,12}?(?<![\d.])(?:[1-6]\d)\s*mg|血糖[^。、]{0,12}?(?<![\d.])(?:[2-9]\d\d)\s*mg/ },
      { key: 'joint', label: '関節の肢位', re: /脱臼|肢位|内旋|内転|屈曲|外転枕|荷重制限|人工骨頭|人工関節/, bad: /脱臼|内旋|内転|深く(?:曲げ|かが)|しゃが|あぐら|足を組/ },
    ];
    // 因果の辺（AがBを起こす・強める）。関連図・看護問題の要因の推定に使う一般的な知識。
    const CTX_CAUSES = [
      ['surgery', 'pain'], ['surgery', 'infection'], ['surgery', 'vte'], ['surgery', 'delirium'], ['surgery', 'resp'], ['surgery', 'bowel'], ['surgery', 'immobility'],
      ['age', 'delirium'], ['age', 'fall'], ['age', 'skin'],
      ['pain', 'sleep'], ['pain', 'mobility'], ['pain', 'anxiety'], ['pain', 'delirium'],
      ['sleep', 'delirium'], ['anxiety', 'sleep'], ['anxiety', 'mobility'], ['knowledge', 'anxiety'],
      ['immobility', 'vte'], ['immobility', 'bowel'], ['immobility', 'skin'], ['immobility', 'mobility'], ['immobility', 'resp'],
      ['surgery', 'nutrition'], ['age', 'nutrition'], ['bowel', 'nutrition'], ['pain', 'nutrition'],
      ['nutrition', 'skin'], ['nutrition', 'infection'], ['nutrition', 'mobility'],
      ['med', 'fall'], ['med', 'bowel'], ['delirium', 'fall'], ['mobility', 'fall'], ['mobility', 'selfcare'],
      ['drain', 'infection'], ['urine', 'infection'], ['circulation', 'fall'], ['drain', 'delirium'],
      ['age', 'swallow'], ['delirium', 'swallow'], ['swallow', 'nutrition'], ['swallow', 'resp'],
      ['nausea', 'nutrition'], ['nausea', 'fluid'], ['med', 'nausea'], ['surgery', 'nausea'], ['bowel', 'nausea'],
      ['nutrition', 'fluid'], ['infection', 'fluid'], ['circulation', 'fluid'], ['glucose', 'fluid'], ['glucose', 'urine'],
      ['surgery', 'leak'], ['nutrition', 'leak'], ['glucose', 'leak'], ['infection', 'leak'], ['circulation', 'leak'],
      ['chemo', 'nausea'], ['chemo', 'infection'], ['chemo', 'nutrition'], ['chemo', 'circulation'], ['chemo', 'skin'], ['chemo', 'anxiety'], ['chemo', 'mobility'],
      ['nutrition', 'glucose'], ['med', 'glucose'], ['infection', 'glucose'], ['surgery', 'glucose'],
      ['surgery', 'joint'], ['delirium', 'joint'], ['knowledge', 'joint'], ['pain', 'resp'], ['anxiety', 'knowledge'],
      ['surgery', 'circulation'], ['selfcare', 'family'], ['mobility', 'family'], ['delirium', 'family'], ['age', 'family'], ['skin', 'anxiety'],
      ['neuro', 'swallow'], ['neuro', 'mobility'], ['neuro', 'selfcare'], ['neuro', 'fall'], ['neuro', 'anxiety'], ['neuro', 'delirium'], ['neuro', 'urine'], ['neuro', 'resp'],
      ['circulation', 'mobility'], ['resp', 'mobility'], ['delirium', 'selfcare'], ['pain', 'selfcare']
    ];
    // 値が大きいほど良いか（+1）、小さいほど良いか（-1）。変化の向き（改善・悪化）を言うために使う。
    // delta：これより小さい差は「変化」と言わない。cond：同じ条件（安静時・動作時など）の値どうしだけを比べる。
    const CTX_MEASURES = [
      { key: 'pain', name: 'NRS', re: /NRS\s*[:：]?\s*(\d{1,2})(?:\s*[〜~\-]\s*\d{1,2})?(?:\s*\/\s*10)?/g, better: -1, delta: 2, cond: true },
      { key: 'resp', name: 'SpO2', re: /SpO2\s*[:：]?\s*(\d{2,3})\s*%/g, better: 1, delta: 2, cond: true },
      { key: 'infection', name: '体温', re: /(?:BT|体温|KT)\s*[:：]?\s*(3\d\.\d)/g, better: -1, from: 37.5, delta: 0.5 },
      { key: 'infection', name: 'CRP', re: /CRP\s*[:：]?\s*(\d+(?:\.\d+)?)(?!\s*(?:以下|未満|\d))/g, better: -1, ratio: 0.3 },
      { key: 'nutrition', name: '食事摂取量', re: /(?:食事|摂取)[^。]{0,12}?(\d{1,2})\s*割/g, better: 1, delta: 2 },
      { key: 'mobility', name: '歩行距離', re: /歩行[^。]{0,12}?(\d{1,4})\s*m(?![a-zA-Z])/g, better: 1, ratio: 0.3 }
    ];
    const CTX_COND = /^[^。、]{0,4}?[（(]?\s*(安静|体動|動作|歩行|体位変換|夜間|離床|リハビリ|酸素|室内気|RA)/;
    // 否定は語のすぐ後ろだけを見る（「痛くて夜は眠れなかった」の「なかった」は痛みの否定ではない）
    let CTX_NEG = /^\s*(?:[】\]）)]\s*)?(?:[・\/／][^。、・【】]{1,8}){0,3}\s*(?:[】\]）)]\s*)?(?:[はもがの:：]\s*)?(?:[^。、「」]{0,10}?(?:ともに|共に)\s*)?(?:ほぼ|ほとんど)?(?:(?:感|症状)?(?:の)?(?:使用|訴え|内服|自覚|出現|増強|症状)?(?:は|も)?\s*)?(?:特に|全く|まったく)?\s*(?:なし|無し|ない|なく|なかった|認めず|認めない|見られず|みられず|陰性|\(-\)|（-）|（一）|\(一\)|（−）|\(−\)|（－）|\(－\)|（ー）|\(ー\)|\(→\)|（→）|消失|抜去|終了|中止|離脱)/;

    // 「転倒予防」「誤嚥性肺炎を繰り返すリスク」のように、起きていない事への予防・危険の言い方は、いま起きている異常に数えない
    const CTX_ANTICIP = /^[^、。]{0,12}?(?:予防|対策|防止|に注意|しないよう|を防ぐ|リスク|危険|可能性|おそれ|恐れ|を起こさない)/;
    const CTX_WORRY = /思うと|心配|不安|怖|こわ|どうしよう|かな[」。？?]|ないか[な」。？?]|気がかり|恐/;
    const CTX_PLANLIKE = /^\s*(?:#?\d+[.．)）]|[・●○◎]|(?:看護)?計画[:：]|目標[:：]|方針[:：]|OP[:：]|TP[:：]|EP[:：]|CP[:：])\s*[^。]{0,60}(?:予防|への対応|の指導|援助|を促す|を行う|を図る|に努める|計画)/;
    // 番号付きの計画の行（「3. 転倒予防、起立性低血圧への対応」）：予防・対応・指導を並べた行は事実ではない
    const CTX_INTERP = /(?:リスクがある|リスクが高い|課題である|課題となる|と考える|と考えられる|と推察される|必要がある|必要である|おそれがある|(?:指導|説明|教育)(?:した|を行った|を実施した)|(?:促|伝え|勧め)た|(?:する|しない|控える|避ける|続ける)こと)$/;
    const CTX_PLAN_NOTE = /^\s*\d+[.．]\s*[^。]{0,40}(?:予防|対応|指導)(?:[、。]|$)/;
    const CTX_FAMILY_HX = /(?:祖母|祖父|父|母|兄|姉|弟|妹|叔父|叔母|伯父|伯母|家族歴|家系)[^。]{0,16}?(?:亡くし|で死亡|で他界|死去|がいる|家系|家族歴)/;
    const CTX_ORDER = /【[^】]{0,8}指示】|(?:疼痛|不眠|発熱|便秘|嘔気|悪心)時指示|指示(?:あり|有)|頓用指示|予定$/;
    const CTX_REMOVED = /^[^。、]{0,10}?(?:抜去|抜管|除去|終了|中止|離脱)/;
    function ctxNorm(t) { return String(t == null ? '' : t).normalize('NFKC'); }
    function ctxBigrams(t) {
      const s = ctxNorm(t).replace(/[\s、。・（）()「」:：/／]/g, '');
      const out = new Set();
      for (let i = 0; i < s.length - 1; i++) out.add(s.slice(i, i + 2));
      return out;
    }
    // 時期（位置符号化）：入院前 -100、入院時 -50、手術当日 0、術後N日 N。分からなければ null。
    function ctxDayOf(text, item) {
      if (item && typeof suffDayOf === 'function') { try { const d = suffDayOf(item); if (d !== null && d !== undefined) return d; } catch (e) { /* 時期は補助 */ } }
      const t = ctxNorm([item && item.timestamp, text].filter(Boolean).join(' '));
      let m = t.match(/術後\s*(\d{1,3})\s*日|POD\s*(\d{1,3})/);
      if (m) return Number(m[1] || m[2]);
      if (/手術当日|術当日|術直後|帰室/.test(t)) return 0;
      if (item && item.assessmentCols && Object.values(item.assessmentCols).includes('preadmission')) return -100;
      if (/入院前|自宅で|普段|以前から|もともと|元々/.test(t)) return -100;
      if (/入院時|入院当日|入院日/.test(t)) return -50;
      m = t.match(/入院\s*(\d{1,3})\s*日目/);
      if (m) return Number(m[1]);
      return null;
    }
    // 事実の表現（埋め込み）を作る。
    function ctxFact(src) {
      const item = src && typeof src === 'object' ? src : null;
      const text = ctxNorm(item ? item.text : src);
      const concepts = new Set(), negated = new Set(), abnormal = new Set();
      // 否定されていない一致があるか（「痛みなし」「眠剤の使用なく」は一致しても「ある」とは数えない）
      const live = (src, t) => { const re = new RegExp(src.source, 'g'); let m; while ((m = re.exec(t))) { const after = t.slice(m.index + m[0].length); if (!CTX_NEG.test(after) && !CTX_ANTICIP.test(after) && !/^[ぁ-ん]{1,2}(?:は|も|が)?(?:なし|無し|ない|なく)/.test(after)) return true; if (!m[0].length) re.lastIndex++; } return false; };
      CTX_CONCEPTS.forEach(c => {
        if (!c.re.test(text)) return;
        concepts.add(c.key);
        // 異常（問題の側）を示す表現：「眠れなかった」は睡眠の否定ではなく、睡眠の問題がある記録
        // 心配・予期の言葉の中に出る概念（「点滴が始まると思うと怖い」の点滴）は、いま起きている問題とは数えない
        if (c.key !== 'anxiety' && c.key !== 'knowledge' && !text.split(/[。？?！!]/).some(cl => !CTX_WORRY.test(cl) && c.re.test(cl) && live(c.bad || c.re, cl))) { if (!live(c.re, text)) negated.add(c.key); return; }
        if (live(c.bad || c.re, text)) abnormal.add(c.key);
        else if (!live(c.re, text) && c.key !== 'age' && c.key !== 'surgery') negated.add(c.key);
      });
      // 記録の中の計画・方針の行（「3. 転倒予防、起立性低血圧への対応」）は、患者に起きている事実ではないので「異常」に数えない
      if (CTX_PLANLIKE.test(text) || CTX_PLAN_NOTE.test(text)) abnormal.clear();
      // v.307: 記録の中の学生・看護師の解釈の文（「〜のリスクがある」「〜が課題である」）や指導の記録（「血圧低下時の対応を指導した」）だけでできたカードは、患者に起きている異常として数えない
      { const ss = text.split(/[。\n]/).map(x => x.trim()).filter(x => x.length > 3); if (ss.length && ss.every(x => CTX_INTERP.test(x) || /^(?:退院指導|指導内容|説明内容)/.test(x))) abnormal.clear(); }
      // v.307: 「75歳 白内障手術」「70歳 陳旧性心筋梗塞」のような出来事の年齢は、本人の今の年齢（高齢）として数えない
      if (concepts.has('age') && !/高齢/.test(text)) { const ages = [...text.matchAll(/(\d{1,3})\s*歳/g)]; if (ages.length && ages.every(m => /^\s*(?:[^\s、。]{0,14}(?:手術|術|発症|診断|骨折|梗塞|頃|ごろ|時|の時|から|で|まで))/.test(text.slice(m.index + m[0].length)) || /(?:妻|夫|母|父|娘|息子|長男|長女|次男|次女|孫|兄|姉|弟|妹)\s*[（(]?\s*$/.test(text.slice(Math.max(0, m.index - 6), m.index)))) { concepts.delete('age'); abnormal.delete('age'); } }
      // v.307: 年齢の付いた過去の出来事（「75歳 白内障手術」）や既往の手術は、今の手術として数えない
      if (/\d{1,3}\s*歳\s*[^\s、。]{0,14}(?:手術|術)|既往|手術歴/.test(text) && !/術後|手術当日|術前/.test(text)) { abnormal.delete('surgery'); concepts.delete('surgery'); }
      // 家族歴（「祖母を胃がん、父を前立腺がんで亡くしている」）は本人の病気ではない：家族・不安以外の異常に数えない
      if (CTX_FAMILY_HX.test(text)) [...abnormal].forEach(k => { if (k !== 'family' && k !== 'anxiety') abnormal.delete(k); });
      // 指示の記録（「【疼痛時指示】PCA」「不眠時指示」）は、その症状が起きている記録ではない
      if (CTX_ORDER.test(text)) [...abnormal].forEach(k => { if (k !== 'immobility' && k !== 'drain') abnormal.delete(k); });
      // 抜去・終了した器具（「胃管は退室時に抜去」）は、いま入っているものとして数えない
      ['drain', 'urine'].forEach(k => { const c = CTX_CONCEPTS.find(x => x.key === k); if (c && abnormal.has(k)) { const m = text.match(c.bad || c.re); if (m && CTX_REMOVED.test(text.slice(m.index + m[0].length))) abnormal.delete(k); } });
      return { id: item ? item.id : null, item, text, type: item ? item.type : null, day: ctxDayOf(text, item), concepts, negated, abnormal, grams: ctxBigrams(text) };
    }
    function ctxConceptsOf(text) { return ctxFact(text).concepts; }
    function ctxLabel(key) { return (CTX_CONCEPTS.find(c => c.key === key) || {}).label || key; }

    // 4つの見方（ヘッド）
    function ctxHeadSemantic(q, f) {
      if (!q.concepts.size || !f.concepts.size) return 0;
      let n = 0; q.concepts.forEach(k => { if (f.concepts.has(k)) n++; });
      return n / Math.sqrt(q.concepts.size * f.concepts.size);
    }
    function ctxHeadLexical(q, f) {
      if (!q.grams.size || !f.grams.size) return 0;
      let n = 0; q.grams.forEach(g => { if (f.grams.has(g)) n++; });
      return (2 * n) / (q.grams.size + f.grams.size);
    }
    function ctxHeadCausal(q, f) {
      let s = 0;
      CTX_CAUSES.forEach(([a, b]) => {
        if (f.abnormal.has(a) && q.concepts.has(b)) s = Math.max(s, 1);
        else if (q.concepts.has(a) && f.abnormal.has(b)) s = Math.max(s, 0.5);
      });
      return s;
    }
    function ctxHeadTemporal(q, f) {
      if (q.day === null || q.day === undefined || f.day === null) return 0.5;
      return Math.exp(-Math.abs(q.day - f.day) / 3);
    }
    const CTX_MODES = {
      evidence: { sem: 1.0, lex: 0.6, causal: 0.35, time: 0.3 },
      cause: { sem: 0.25, lex: 0.1, causal: 1.2, time: 0.2 },
      trend: { sem: 1.0, lex: 0.2, causal: 0, time: 0.6 }
    };
    // 注意：問いに対して事実ごとの重み（合計1）を返す。positive=true のとき、問いの概念が否定されている事実は重みを落とす。
    function ctxAttend(query, sources, opts = {}) {
      const q = typeof query === 'string' ? ctxFact(query) : query;
      if (opts.concepts) opts.concepts.forEach(k => q.concepts.add(k));
      if (opts.day !== undefined) q.day = opts.day;
      const w = CTX_MODES[opts.mode || 'evidence'];
      const facts = (sources || []).map(s => (s && s.grams ? s : ctxFact(s))).filter(f => f.text.length > 1);
      const scored = facts.map(f => {
        const heads = { sem: ctxHeadSemantic(q, f), lex: ctxHeadLexical(q, f), causal: ctxHeadCausal(q, f), time: ctxHeadTemporal(q, f) };
        let raw = w.sem * heads.sem + w.lex * heads.lex + w.causal * heads.causal + w.time * heads.time * (heads.sem + heads.causal > 0 ? 1 : 0);
        const shared = [...q.concepts].filter(k => f.concepts.has(k));
        if (opts.positive !== false && shared.length && shared.every(k => f.negated.has(k))) raw *= 0.15;
        const top = Object.entries(heads).sort((a, b) => b[1] * (w[b[0]] || 0) - a[1] * (w[a[0]] || 0))[0][0];
        return { fact: f, raw, heads, why: top };
      }).filter(x => x.raw >= (opts.min !== undefined ? opts.min : 0.3));
      const tau = opts.tau || 0.25;
      const mx = scored.reduce((m, x) => Math.max(m, x.raw), 0);
      const z = scored.reduce((s, x) => s + Math.exp((x.raw - mx) / tau), 0) || 1;
      scored.forEach(x => { x.weight = Math.exp((x.raw - mx) / tau) / z; });
      return scored.sort((a, b) => b.raw - a.raw || (b.fact.day || 0) - (a.fact.day || 0));
    }
    // 根拠に使う一文を一つ選ぶ（なければ null）。filter で候補を絞れる。
    // v.296: その人らしさ（個別性）の抽出。記録（S・O）から、生活習慣・仕事・家族・楽しみ・本人の言葉（意欲・気がかり）を
    // 項目ごとに一つずつ取り出す。看護計画のTP・EPとアセスメントの文に、その人に合わせた内容を足すために共通で使う。
    const CTX_PERSON_FACETS = [
      { key: 'smoke', re: /喫煙|たばこ|タバコ|煙草|ブリンクマン/, neg: /非喫煙|(?:喫煙|たばこ|タバコ|煙草)(?:歴)?\s*[:：]?\s*(?:なし|無し|ない|-|－|×)|吸わない|吸ったことがない/ },
      { key: 'alcohol', re: /飲酒|アルコール|ビール|日本酒|焼酎|ワイン|晩酌/, neg: /飲酒\s*[:：]?\s*(?:なし|無し|しない)|飲まない|アルコール\s*[:：]?\s*(?:なし|無し)/ },
      { key: 'diet', re: /朝食.{0,8}(?:食べない|抜く|抜い|とらない|取らない|摂らない)|外食|早食い|短時間で(?:済ませ|食べ)|偏食|(?:野菜|肉|魚|果物)(?:が|は)?嫌い|間食|甘い(?:物|もの)が好き|(?:肉|ラーメン|揚げ物|麺|ご飯|甘い物)[^。]{0,8}好き|食生活/ },
      { key: 'work', re: /会社員|仕事(?!が忙|中)|職場|勤務|自営|職業|主婦|主夫|退職|定年|無職|パート(?:で|勤務)/, prefer: [/職業/, /会社員|勤務|自営|主婦|主夫|退職|定年|無職/] },
      { key: 'busy', re: /仕事が忙し|忙しく|多忙|不規則な(?:勤務|生活)|夜勤/ },
      { key: 'family', re: /キーパーソン|家族構成|同居|(?:\d|二|三|四|2|3|4)人暮らし|独居|一人暮らし|ひとり暮らし|(?:妻|(?<!丈)夫|長男|長女|次男|次女|娘|息子)\s*[:：]\s*\d|(?:妻|(?<!丈)夫|長男|長女|次男|次女|娘|息子)(?:と|との)(?:\d|二|2)?人?暮らし/, neg: /家族歴|家系|亡く|死去|他界|「/, prefer: [/キーパーソン/, /妻|(?<!丈)夫/] },
      { key: 'famhx', re: /家族歴|家系|(?:父|母|兄|姉|弟|妹|祖父|祖母)[^。]{0,12}(?:がん|癌|亡くな)/ },
      { key: 'hobby', re: /趣味|楽しみ|生きがい|旅行|ゴルフ|釣り|ガーデニング|カラオケ|囲碁|将棋|手芸|園芸|孫と/ },
      { key: 'exercise', re: /運動習慣|ウォーキング|ジョギング|ジム|水泳|体操|(?:毎日|毎朝|週\d回)[^。]{0,8}(?:歩|散歩|運動)/ },
      { key: 'checkup', re: /検診を欠かさ|健診を欠かさ|定期的に(?:検診|健診|受診)|人間ドックを(?:毎年|定期)/ },
      { key: 'worry', voice: true, re: /不安|心配|怖い|こわい|恐い|びっくり|ショック|落ち込|どうなる/, neg: /心配(?:しないで|ない|いらない|かけ)|不安はない|怖くない|大丈夫よ/ },
      { key: 'motive', voice: true, re: /んですね|頑張|がんばり|がんばる|やってみ|やります|(?:また|早く|帰って)[^。」]{0,12}したい|早く(?:帰|退院|治|良く|元気)/, neg: /したくない|やりたくない/ }
    ];
    function ctxPersonProfile(items) {
      const out = {};
      const src = (items || []).filter(i => i && i.text && !i.deleted && !i.aiSuggested && !i.diseaseGeneral && (i.type === 's' || i.type === 'o'));
      CTX_PERSON_FACETS.forEach(f => {
        // 本人以外（家族の欄：「妻：58歳、主婦」など）の節は、家族の項目以外では本人のこととして使わない
        const FAM_FIELD = /(?:妻|(?<!丈)夫|長男|長女|次男|次女|娘|息子|嫁|姪|甥|孫|父|母|兄|姉|弟|妹|祖父|祖母)(?:夫婦)?(?:ともに)?\s*(?:[:：(（「]|は|が|も|ともに|共に)/;
        const pick = (i, re) => {
          const segs = String(i.text).normalize('NFKC').replace(/\s*【([^】]{1,10})】\s*/g, '。$1：').split(/[。\n]/).map(x => x.trim()).filter(x => x.length > 2);
          // 一続きに書かれた長い記録は、「、」で区切った節のうち、当てはまる節から取り出す（別の事柄まで引かない）
          for (const x of segs) {
            // 家族の項目は、続柄の語から先だけを取る（「父を亡くしている妻：58歳」→「妻：58歳」）
            const cls = x.split(/[、，]/).map(c => (f.key === 'family' ? ((c.match(/(?:キーパーソン|妻|(?<!丈)夫(?=[はがとの、:：（(\s])|長男|長女|次男|次女|娘|息子)[\s\S]*/) || [c])[0]) : c));
            const k = cls.findIndex((c, n) => re.test(c) && f.re.test(c) && !(f.neg && f.neg.test(c)) && (f.key === 'family' || f.key === 'famhx' || !FAM_FIELD.test(cls.slice(Math.max(0, n - 2), n + 1).join('、'))));
            // 短い記録（40字まで）はそのまま使う（「両親と妹との4人暮らし」を節で切らない）
            if (k >= 0) return x.length <= 40 && f.re.test(x) && !(f.neg && f.neg.test(x)) && (f.key === 'family' || f.key === 'famhx' || !FAM_FIELD.test(x)) ? x : cls.slice(k, k + 2).join('、');
            if (cls.length === 1 && re.test(x) && f.re.test(x) && !(f.neg && f.neg.test(x)) && (f.key === 'family' || f.key === 'famhx' || !FAM_FIELD.test(x))) return x;
          }
          return '';
        };
        const order = [...(f.prefer || []), /[\s\S]/];
        const accept = (i, seg) => {
          // 家族など本人以外の言葉は、本人の意欲・気がかりとして使わない
          if (f.voice && /(?:妻|夫|娘|息子|家族|母親?|父親?|長男|長女|次男|次女|嫁|孫)(?:は|が|より)「/.test(seg)) return null;
          // 本人の言葉は、当てはまる語を含む「」を選ぶ（同じ記録の別の言葉を引かない）
          const qs = [...(seg.match(/「[^」]{3,60}」/g) || []), ...(String(i.text).normalize('NFKC').match(/「[^」]{3,60}」/g) || [])].map(x => x.slice(1, -1));
          const q = qs.find(x => f.re.test(x) && !(f.neg && f.neg.test(x))) || (f.voice ? '' : qs[0]) || '';
          if (f.voice && ((qs.length && !q) || !(q ? f.re.test(q) : i.type === 's'))) return null;
          let voice = f.voice ? (q || seg.replace(/^[^:：]{1,8}[:：]\s*/, '')) : '';
          // 長い言葉は、最初の一文（！・？・。まで）で切る
          // 長い言葉は、当てはまる語を含む一文（！・？・。まで）を選ぶ
          if (voice.length > 30) { const sents = voice.match(/[^。!！?？]+[。!！?？]?/g) || [voice]; const hit = sents.find(x => f.re.test(x) && !(f.neg && f.neg.test(x))) || sents[0]; if (hit && hit.trim().length >= 4) voice = hit.trim(); }
          const text = seg.replace(/^(?:S|O)\s*[:：]\s*/, '').replace(/\s+/g, ' ');
          return { key: f.key, id: i.id, text: text.length > 44 ? text.slice(0, 43) + '…' : text, quote: voice.length > 44 ? voice.slice(0, 43) + '…' : voice, past: f.key === 'smoke' ? /禁煙|やめ|止め|中止|以前|過去/.test(seg) : undefined, alone: f.key === 'family' ? /独居|一人暮らし|ひとり暮らし/.test(seg) && !/キーパーソン|同居/.test(seg) : undefined, retired: f.key === 'work' ? /退職|定年|引退|年金|元(?:会社員|教員|公務員)|専業主婦|主婦|無職/.test(seg) : undefined };
        };
        for (const re of order) {
          for (const it of src) { const seg = pick(it, re); const r = seg && accept(it, seg); if (r) { out[f.key] = r; break; } }
          if (out[f.key]) break;
        }
      });
      return out;
    }
    function ctxPickFact(query, pool, opts = {}) {
      const ranked = ctxAttend(query, pool, opts).filter(x => !opts.filter || opts.filter(x.fact.text));
      return ranked.length ? ranked[0].fact.text : null;
    }
    // 自己注意：ほぼ同じ内容の事実をまとめ（重複を除く）、残した事実の順序を保つ。
    function ctxDedupe(sources, threshold = 0.72) {
      const facts = (sources || []).map(s => (s && s.grams ? s : ctxFact(s)));
      const kept = [];
      facts.forEach(f => {
        const dup = kept.find(k => ctxHeadLexical(k, f) >= threshold && (k.day === f.day || k.day === null || f.day === null));
        if (dup) { if (f.text.length > dup.text.length && f.text.includes(dup.text.slice(0, 6))) Object.assign(dup, f); return; }
        kept.push(f);
      });
      return kept;
    }
    // 看護問題の、この患者に固有の要因：問題の概念を「起こす側」の概念ごとに、記録で一番関連の強い事実を一つ選ぶ。
    // 看護問題の名前 → その問題が表す概念（問題名の中の「術後」「不安定」「ガス」などの字面に引っぱられないように、名前の型で決める）
    const CTX_PROBLEM_MAP = [
      [/疼痛|痛み/, ['pain']], [/睡眠/, ['sleep']], [/急性混乱|せん妄/, ['delirium']], [/転倒|転落/, ['fall']], [/血栓|塞栓/, ['vte']],
      [/呼吸器合併症|気道浄化|呼吸パターン|ガス交換|無気肺|肺炎|誤嚥/, ['resp']], [/縫合不全/, ['leak']], [/感染/, ['infection']], [/嚥下/, ['swallow']],
      [/栄養/, ['nutrition']], [/便秘|消化管運動|イレウス|下痢/, ['bowel']], [/排尿|尿閉|失禁/, ['urine']], [/褥瘡|皮膚/, ['skin']],
      [/家族/, ['family']], [/不安(?!定)|恐怖|ボディイメージ/, ['anxiety']], [/知識|健康自主管理|健康管理|ノンコンプライアンス/, ['knowledge']],
      [/可動性|廃用|活動耐性|移乗|歩行障害/, ['mobility']], [/セルフケア/, ['selfcare']], [/出血/, ['circulation']], [/体液量|脱水|電解質/, ['fluid']],
      [/悪心|嘔吐/, ['nausea']], [/血糖/, ['glucose']], [/脱臼/, ['joint']], [/心拍出量|循環/, ['circulation']]
    ];
    function ctxProblemConcepts(problem) {
      const t = String(problem || '').normalize('NFKC').replace(/（[^）]*）|\([^)]*\)/g, '');
      const out = new Set();
      CTX_PROBLEM_MAP.forEach(([re, ks]) => { if (re.test(t)) ks.forEach(k => out.add(k)); });
      if (!out.size) ctxFact(t).concepts.forEach(k => { if (k !== 'surgery') out.add(k); });
      return out;
    }
    function ctxFactorsFor(problem, sources, limit = 4, keys = null) {
      const q = ctxFact(problem);
      q.concepts = keys ? new Set(keys) : ctxProblemConcepts(problem);
      if (!q.concepts.size) return [];
      const facts = (sources || []).map(s => (s && s.grams ? s : ctxFact(s)));
      const causesOf = new Set(CTX_CAUSES.filter(([, b]) => q.concepts.has(b)).map(([a]) => a));
      const out = [];
      causesOf.forEach(k => {
        if (q.concepts.has(k)) return;
        // ×が付いた「この問題の要因にこの概念」は選ばない
        if ([...q.concepts].some(t => ctxFeedbackOf(`f:${t}<${k}`) < 0)) return;
        // 体の要因は観察の記録から選ぶ（本人の言葉に「手術」が出ても、それを手術の記録としない）。心理・理解・家族・痛み・睡眠は言葉も使う
        const PSY = /^(?:anxiety|knowledge|family|pain|sleep|u:役割・仕事|u:楽しみ・気分転換|u:信仰・価値観)$/;
        const cand = ctxAttend(Object.assign(ctxFact(problem), { concepts: new Set(q.concepts) }), facts.filter(f => f.abnormal.has(k) && (f.type !== 's' || PSY.test(k))), { mode: 'cause', min: 0 });
        if (!cand.length) return;
        // 同じ概念の中では、その概念を主に述べている記録（概念の数が少ない）→ 現在に近い記録 の順に選ぶ
        // 「その概念をどれだけ主に述べているか」＝概念の語が文に占める割合（長い経過文の一部に出ただけの記録より、その事実を述べた記録を選ぶ）
        const cRe = (CTX_CONCEPTS.find(c => c.key === k) || {}).re;
        const focus = f => { if (!cRe) return 0; const m = f.text.match(new RegExp(cRe.source, 'g')) || []; return m.join('').length / Math.max(8, f.text.length) + 1 / (4 * f.concepts.size) + (k === 'surgery' && /[^\s、。（(]{2,}術(?![後前中式])/.test(f.text) ? 1 : 0) - (f.text.length < 10 ? 0.5 : 0); };
        const dayKey = f => (f.day === null ? -999 : f.day);
        // 問題との関連（注意の重み）と、その概念を主に述べているか、の和で選ぶ。同点なら現在に近い記録
        const sc = x => x.raw + 0.5 * focus(x.fact);
        const best = cand.slice().sort((a, b) => sc(b) - sc(a) || dayKey(b.fact) - dayKey(a.fact))[0];
        // 引用は、その概念を述べた一文だけ（複数の文をまとめて引かない）
        const cc = CTX_CONCEPTS.find(c => c.key === k);
        const sents = best.fact.text.replace(/\s*【([^】]{1,8})】\s*/g, '。$1：').split('。').map(x => x.trim()).filter(Boolean);
        // v.300: 予防の処置・薬だけの文（「制吐薬の前投薬を実施」）より、症状そのものを述べた文を引く
        const prevOnly = x => /前投薬|予防(?:的|のため|投与)/.test(x) && !/悪心|嘔気|吐き気|嘔吐|むかつ|気持ち悪|痛|発熱|息苦/.test(x);
        const sents2 = [...sents.filter(x => !prevOnly(x)), ...sents.filter(prevOnly)];
        // v.307: その概念の語がどの文にもないときは、別の事柄の文を引かない（「薬剤」に排尿の記録を引かない）
        if (cc && !sents2.some(x => cc.re.test(x) || (cc.bad && cc.bad.test(x)))) return;
        const one = (cc && (sents2.find(x => (cc.bad || cc.re).test(x)) || sents2.find(x => cc.re.test(x)))) || best.fact.text;
        // v.310: 高齢の要因は年齢の部分だけを引く（「B氏 82歳 男性 血液型 O Rh+」の血液型などは引かない）
        const oneQ = k === 'age' ? ((one.match(/[^、。\s:：]{0,6}\s*\d{1,3}\s*歳(?:\s*[、,・]?\s*(?:男性|女性))?/) || [one])[0]).trim() : one;
        out.push({ key: k, label: ctxLabel(k), fact: oneQ.replace(/^[（(]([^）)]*)[）)]$/, '$1'), id: best.fact.id, weight: best.raw });
      });
      // 因果の強さの順（記録が一つの事実で複数の要因を兼ねるときは一度だけ）
      const byFact = new Map();
      out.sort((a, b) => b.weight - a.weight).forEach(x => { const d = byFact.get(x.fact); if (d) d.label += '・' + x.label; else byFact.set(x.fact, Object.assign({}, x)); });
      return [...byFact.values()].slice(0, limit);
    }
    // 記録の「今」（最も新しい術後N日・入院N日目）。目標の期限を、その患者の経過に合わせて決めるのに使う。
    function ctxCurrentStage(items) {
      let day = null, kind = null;
      (items || []).forEach(i => {
        if (!i || i.deleted) return;
        const t = ctxNorm([i.timestamp, i.text].filter(Boolean).join(' '));
        let m = t.match(/術後\s*(\d{1,3})\s*日|POD\s*(\d{1,3})/);
        if (m) { const d = Number(m[1] || m[2]); if (kind !== '術後' || d > day) { day = d; kind = '術後'; } return; }
        m = t.match(/入院\s*(\d{1,3})\s*日目|第\s*(\d{1,3})\s*病日|病日\s*(\d{1,3})/);
        if (m && kind !== '術後') { const d = Number(m[1] || m[2] || m[3]); if (day === null || d > day) { day = d; kind = '入院'; } }
      });
      return { day, kind };
    }
    // 時期の言い方：術後の記録なら「術後N日目」、入院N日目の記録なら「入院N日目」（手術をしていない患者に「術後」と書かない）
    function ctxDayKind(f) {
      const t = ctxNorm([f && f.item && f.item.timestamp, f && f.text].filter(Boolean).join(' '));
      if (/術後|POD|手術当日|術当日/.test(t)) return '術後';
      if (/産褥|産後/.test(t)) return '産褥';
      if (/病日/.test(t)) return '病日';
      return '入院';
    }
    function ctxDayWord(d, kind = '術後') {
      if (d === null || d === undefined) return '';
      if (d <= -100) return '入院前';
      if (d <= -50) return '入院時';
      if (kind === '術後') return d === 0 ? '手術当日' : `術後${d}日目`;
      if (kind === '病日') return `第${d}病日`;
      if (kind === '産褥') return `産褥${d}日目`;
      return `入院${d}日目`;
    }
    // 変化（自己注意を時間方向に使う）：同じ測定の最初と最後を比べ、改善・悪化を文にする。
    function ctxTrends(sources) {
      const facts = (sources || []).map(s => (s && s.grams ? s : ctxFact(s))).filter(f => f.day !== null);
      const out = [];
      CTX_MEASURES.forEach(ms => {
        const pts = [];
        facts.forEach(f => {
          const re = new RegExp(ms.re.source, 'g'); let m; const kind = ctxDayKind(f);
          while ((m = re.exec(f.text))) {
            // v.307: 値の後ろに条件がなくても、同じ一節の前に動作の語があれば動作時の値（「トイレまで歩行、SpO2 88%まで低下」）
            const before = f.text.slice(0, m.index).split(/[。\n]/).pop();
            const c = ms.cond ? (f.text.slice(m.index + m[0].length).match(CTX_COND) || [])[1] || (/歩行|移乗|リハビリ|入浴|清拭|シャワー|トイレ|労作|体動|離床|食事中|食事時/.test(before) ? '動作' : '') : '';
            pts.push({ day: f.day, kind, v: Number(m[1]), id: f.id, cond: c === 'RA' ? '室内気' : c === '体動' || c === '体位変換' || c === '離床' || c === 'リハビリ' ? '動作' : c });
          }
        });
        // 同じ条件の値が一番多くそろう組を使う（条件の違う値どうしは比べない）
        // 時系列：手術のある記録で「入院N日目」と「術後N日目」が混ざるときは、入院N日目（術前）を術後より前に置く（日数の数字だけで並べると前後が逆転する）
        const hasPost = pts.some(p => p.kind === '術後');
        pts.forEach(p => { p.t = p.day <= -50 ? p.day - 1000 : hasPost && p.kind !== '術後' ? p.day - 1000 : p.day; });
        const groups = {}; pts.forEach(p => { (groups[p.cond] = groups[p.cond] || []).push(p); });
        const grp = Object.values(groups).filter(g => new Set(g.map(p => p.t)).size >= 2).sort((x, y) => y.length - x.length)[0];
        if (!grp) return;
        grp.sort((x, y) => x.t - y.t);
        const a = grp[0], b = grp[grp.length - 1];
        if (a.t === b.t) return;
        const diff = Math.abs(b.v - a.v);
        if (ms.delta !== undefined && diff < ms.delta) return;
        if (ms.ratio !== undefined && diff < Math.max(a.v, b.v) * ms.ratio) return;
        if (ms.from !== undefined && a.v <= ms.from && b.v <= ms.from) return; // 体温：平熱の範囲内の上下は変化として扱わない
        const condW = a.cond ? `${a.cond}時の` : '';
        const good = (b.v - a.v) * ms.better > 0;
        const unit = ms.unit ? ms.unit : ms.name === 'SpO2' ? '%' : ms.name === '体温' ? '℃' : ms.name === '食事摂取量' ? '割' : ms.name === '歩行距離' ? 'm' : '';
        const WORDS = { NRS: ['痛みは軽くなっている', '痛みは強くなっている'], 体温: ['解熱傾向にある', '体温が上昇している'], SpO2: ['酸素化は改善している', '酸素化が低下している'],
          CRP: ['炎症所見は改善傾向にある', '炎症所見が強まっている'], Alb: ['栄養状態を示す値は改善傾向にある', '栄養状態を示す値が低下している'], Hb: ['貧血は改善傾向にある', '貧血の傾向がみられる'], BNP: ['心臓への負担は軽減傾向にある', '心臓への負担が増している'], FIM: ['日常生活動作の自立度が高まっている', '日常生活動作の自立度が低下している'], BI: ['日常生活動作の自立度が高まっている', '日常生活動作の自立度が低下している'], 呼吸数: ['呼吸数は落ち着いてきている', '呼吸数が増えている'], 食事摂取量: ['食べられる量が増えている', '食べられる量が減っている'], 歩行距離: ['歩ける距離が延びている', '歩ける距離が短くなっている'] };
        const word = (WORDS[ms.name] || ['良い方向に変化している', '悪い方向に変化している'])[good ? 0 : 1];
        out.push({ key: ms.key, name: ms.name, good, ids: [a.id, b.id].filter(x => x !== null && x !== undefined),
          sentence: `${condW}${ms.name}は${ctxDayWord(a.day, a.kind)}の${a.v}${unit}から${ctxDayWord(b.day, b.kind)}の${b.v}${unit}へ変わり、${word}` });
      });
      return out;
    }

    // ==========================================================================
    // 修正提案の取り込み（v.285）
    // アセスメントの修正提案（評価・修正依頼の回答・知識の回答）を、コードを書き換えずに注意機構へ足せるようにする。
    // 提案は決まった書式の行（下の ctxProposalGuideText）で書き、学習データ管理から貼り付け・読み込みで取り込む。
    // 取り込んだ提案はこのブラウザに保存され、組み込みの知識（上の表）に毎回重ねて使う。提案を消せば元に戻る。
    // ==========================================================================
    // 組み込みの知識（下の CTX_BUILTIN_KNOWLEDGE を重ねたあとの状態）。取り込んだ提案を消したときは、ここへ戻る。
    let CTX_BASE = null;
    // 修正提案の「定型文：」で足したアセスメントの言い回し（js/22 が使う）
    let CTX_PHRASE_EXTRA = [];
    // v.299: 言い換え（文章の自然さ）。修正提案・「不自然」ボタンで足した規則
    let CTX_REWRITE_EXTRA = [];
    function ctxRewrites() { return CTX_REWRITE_EXTRA.slice(); }
    // 修正提案の「観点：」で足した、病気ごとの見るべき観点（js/22 が使う）
    let CTX_VIEW_EXTRA = [];
    // 生成した文への○×（このブラウザに保存）。×の付いた言い方・因果・観点・要因は使わない。
    const CTX_FEEDBACK_KEY = 'nursing_ctx_feedback';
    let CTX_FEEDBACK = null;
    function ctxFeedbackAll() {
      if (CTX_FEEDBACK) return CTX_FEEDBACK;
      try { CTX_FEEDBACK = JSON.parse((typeof localStorage !== 'undefined' && localStorage.getItem(CTX_FEEDBACK_KEY)) || '{}') || {}; } catch (e) { CTX_FEEDBACK = {}; }
      return CTX_FEEDBACK;
    }
    function ctxFeedbackOf(key) { return Number(ctxFeedbackAll()[key] || 0); }
    function ctxSetFeedback(keys, val) {
      const fb = ctxFeedbackAll();
      (keys || []).forEach(k => { if (val) fb[k] = val; else delete fb[k]; });
      try { if (typeof localStorage !== 'undefined') localStorage.setItem(CTX_FEEDBACK_KEY, JSON.stringify(fb)); } catch (e) { /* 保存できなくても、この画面では反映する */ }
    }
    const CTX_PROPOSALS_KEY = 'nursing_ctx_proposals';
    const CTX_DIR = { '小さいほど良い': -1, '低いほど良い': -1, '少ないほど良い': -1, '大きいほど良い': 1, '高いほど良い': 1, '多いほど良い': 1 };
    function ctxEsc(w) { return String(w).normalize('NFKC').replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&'); }
    function ctxWords(t) { return String(t || '').normalize('NFKC').split(/[、,，\/／]/).map(x => x.trim().replace(/^[「『]|[」』]$/g, '')).filter(Boolean); }
    function ctxFindConcept(name) {
      const n = String(name || '').normalize('NFKC').trim();
      return CTX_CONCEPTS.find(c => c.key === n || c.label === n) || CTX_CONCEPTS.find(c => c.label.split('・').includes(n)) || null;
    }
    // 書式の行を提案の配列に直す。読めない行は errors に理由つきで返す（黙って捨てない）。
    function ctxParseProposals(text) {
      const proposals = [], errors = [];
      String(text || '').normalize('NFKC').split(/\r?\n/).forEach(raw => {
        const line = raw.replace(/^\s*(?:[-・*●○]|\d+[.)．])\s*/, '').trim();
        if (!line || /^【.*】$/.test(line) || /^#/.test(line)) return;
        const m = line.match(/^(概念|因果を外す|因果|測定|否定|定型文|観点|言い換え)\s*[:：]\s*(.+)$/);
        if (!m) { if (/[:：]/.test(line) && /^(概念|因果|測定|否定|定型文|観点|言い換え)/.test(line)) errors.push(`読めない行：${line}`); return; }
        const body = m[2], parts = body.split(/\s*[｜|]\s*/);
        if (m[1] === '概念') {
          const p = { kind: 'concept', name: parts[0].trim(), words: [], bad: [] };
          parts.slice(1).forEach(x => { const k = x.match(/^(語|異常)\s*[:：]\s*(.*)$/); if (k) p[k[1] === '語' ? 'words' : 'bad'].push(...ctxWords(k[2])); });
          if (!p.name || (!p.words.length && !p.bad.length)) errors.push(`概念の語がない：${line}`); else proposals.push(p);
        } else if (m[1] === '因果' || m[1] === '因果を外す') {
          const e = body.split(/\s*(?:→|->|⇒|=>)\s*/);
          if (e.length !== 2 || !e[0] || !e[1]) errors.push(`因果は「原因 → 結果」で書く：${line}`);
          else proposals.push({ kind: m[1] === '因果' ? 'cause' : 'uncause', from: e[0].trim(), to: e[1].trim() });
        } else if (m[1] === '測定') {
          const dir = parts.map(x => CTX_DIR[x.trim()]).find(x => x);
          const d = parts.map(x => x.match(/^差\s*[:：]?\s*(\d+(?:\.\d+)?)/)).find(Boolean);
          const unit = parts.map(x => x.match(/^単位\s*[:：]\s*(.+)$/)).find(Boolean);
          if (parts.length < 3 || !dir) errors.push(`測定は「概念｜名前｜小さいほど良い（大きいほど良い）｜差：数」で書く：${line}`);
          else proposals.push({ kind: 'measure', concept: parts[0].trim(), name: parts[1].trim(), better: dir, delta: d ? Number(d[1]) : 0, unit: unit ? unit[1].trim() : '' });
        } else if (m[1] === '観点') {
          // 観点：<病名の語、語>｜<欲求の番号>｜<確認する内容>｜<記録にあればよい語、語>｜<理由>
          const need = Number(String(parts[1] || '').replace(/[^0-9]/g, ''));
          if (parts.length < 5 || !need || need > 14) errors.push(`観点は「病名の語｜欲求の番号｜確認する内容｜記録にあればよい語｜理由」で書く：${line}`);
          else proposals.push({ kind: 'view', disease: ctxWords(parts[0]), need, check: parts[2].trim(), words: ctxWords(parts[3]), why: parts.slice(4).join('｜').trim().replace(/。$/, '') });
        } else if (m[1] === '定型文') {
          // 定型文：<概念>｜解釈（または 強み・予測）｜<文>  ／  定型文：<原因の概念> → <結果の概念>｜<文>
          const TYPES = { 解釈: 'interp', 強み: 'strength', 予測: 'risk' };
          const e = parts[0].split(/\s*(?:→|->|⇒|=>)\s*/);
          if (e.length === 2 && parts[1]) proposals.push({ kind: 'phrase', type: 'edge', from: e[0].trim(), to: e[1].trim(), text: parts.slice(1).join('｜').trim().replace(/。$/, '') });
          else if (parts.length >= 3 && TYPES[parts[1].trim()]) proposals.push({ kind: 'phrase', type: TYPES[parts[1].trim()], concept: parts[0].trim(), text: parts.slice(2).join('｜').trim().replace(/。$/, '') });
          else errors.push(`定型文は「概念｜解釈（強み・予測）｜文」か「原因 → 結果｜文」で書く：${line}`);
        } else if (m[1] === '言い換え') {
          // v.299: 言い換え：<不自然な言い方> → <自然な言い方>（文章にするときだけ使う。記録そのものは変えない）
          const e = body.split(/\s*(?:→|->|⇒|=>)\s*/);
          if (e.length !== 2 || !e[0].trim()) errors.push(`言い換えは「元の言い方 → 直した言い方」で書く：${line}`);
          else proposals.push({ kind: 'rewrite', from: e[0].trim(), to: e[1].trim() });
        } else if (m[1] === '否定') {
          const w = ctxWords(body);
          if (w.length) proposals.push({ kind: 'negation', words: w }); else errors.push(`否定の語がない：${line}`);
        }
      });
      return { proposals, errors };
    }
    // 組み込みの知識に提案を重ねる（毎回、組み込みの状態から作り直すので、同じ提案を何度入れても結果は同じ）。
    function ctxApplyProposals(list) {
      if (CTX_BASE) {
        CTX_PHRASE_EXTRA = [];
        CTX_VIEW_EXTRA = [];
        CTX_REWRITE_EXTRA = [];
        CTX_CONCEPTS.length = 0; CTX_BASE.concepts.forEach(c => CTX_CONCEPTS.push(Object.assign({}, c)));
        CTX_CAUSES.length = 0; CTX_BASE.causes.forEach(e => CTX_CAUSES.push(e.slice()));
        CTX_MEASURES.length = 0; CTX_BASE.measures.forEach(m => CTX_MEASURES.push(Object.assign({}, m)));
        CTX_NEG = CTX_BASE.neg;
      }
      const applied = [], skipped = [];
      const join = (re, words) => new RegExp(`${re ? re.source + '|' : ''}${words.map(ctxEsc).join('|')}`);
      (list || []).forEach(p => {
        if (!p || typeof p !== 'object') return;
        if (p.kind === 'concept') {
          let c = ctxFindConcept(p.name);
          if (!c) { if (!p.words.length) { skipped.push(`概念「${p.name}」は新しい概念なので「語」が必要`); return; } c = { key: `u:${p.name}`, label: p.name, re: join(null, p.words) }; CTX_CONCEPTS.push(c); }
          else if (p.words.length) c.re = join(c.re, p.words);
          // 異常を表す語は、その概念を表す語でもある（概念の判定にも足す）。異常の語が決まっていなかった概念は、もとの語も異常のまま残す
          if ((p.bad || []).length) { c.bad = c.key.startsWith('u:') && !c.bad ? join(null, p.bad) : join(c.bad || c.re, p.bad); c.re = join(c.re, p.bad); }
          applied.push(p);
        } else if (p.kind === 'cause' || p.kind === 'uncause') {
          const a = ctxFindConcept(p.from), b = ctxFindConcept(p.to);
          if (!a || !b) { skipped.push(`因果「${p.from} → ${p.to}」：概念「${!a ? p.from : p.to}」が辞書にない（先に「概念：」で語を足す）`); return; }
          const has = CTX_CAUSES.findIndex(([x, y]) => x === a.key && y === b.key);
          if (p.kind === 'cause' && has < 0) CTX_CAUSES.push([a.key, b.key]);
          if (p.kind === 'uncause' && has >= 0) CTX_CAUSES.splice(has, 1);
          applied.push(p);
        } else if (p.kind === 'measure') {
          const c = ctxFindConcept(p.concept);
          if (!c) { skipped.push(`測定「${p.name}」：概念「${p.concept}」が辞書にない`); return; }
          if (CTX_MEASURES.some(m => m.name === p.name)) { skipped.push(`測定「${p.name}」はすでにある`); return; }
          CTX_MEASURES.push({ key: c.key, name: p.name, re: new RegExp(`${ctxEsc(p.name)}\\s*[:：]?\\s*(\\d+(?:\\.\\d+)?)`, 'g'), better: p.better, delta: p.delta || undefined, cond: true, unit: p.unit || '' });
          applied.push(p);
        } else if (p.kind === 'view') {
          if (!(p.disease || []).length || !(p.words || []).length) { skipped.push(`観点「${p.check}」：病名か確認の語がない`); return; }
          const name = p.disease[0];
          let d = CTX_VIEW_EXTRA.find(x => x.name === name);
          if (!d) { d = { name, re: new RegExp(p.disease.map(ctxEsc).join('|')), views: [] }; CTX_VIEW_EXTRA.push(d); }
          d.views.push([p.need, p.check, new RegExp(p.words.map(ctxEsc).join('|')), p.why]);
          applied.push(p);
        } else if (p.kind === 'phrase') {
          if (p.type === 'edge') {
            const a = ctxFindConcept(p.from), b = ctxFindConcept(p.to);
            if (!a || !b) { skipped.push(`定型文「${p.from} → ${p.to}」：概念が辞書にない`); return; }
            CTX_PHRASE_EXTRA.push({ type: 'edge', key: `${a.key}>${b.key}`, text: p.text });
          } else {
            const c = ctxFindConcept(p.concept);
            if (!c) { skipped.push(`定型文「${p.concept}」：概念が辞書にない`); return; }
            CTX_PHRASE_EXTRA.push({ type: p.type, key: c.key, text: p.text });
          }
          applied.push(p);
        } else if (p.kind === 'rewrite') {
          if (!p.from || p.from === p.to) { skipped.push(`言い換え「${p.from}」：元と直した言い方が同じ`); return; }
          CTX_REWRITE_EXTRA.push({ from: p.from, to: p.to || '' });
          applied.push(p);
        } else if (p.kind === 'negation') {
          CTX_NEG = new RegExp(`${CTX_NEG.source.replace(/\)$/, '')}|${p.words.map(ctxEsc).join('|')})`);
          applied.push(p);
        }
      });
      return { applied, skipped };
    }
    function ctxLoadProposals() {
      try { const v = JSON.parse((typeof localStorage !== 'undefined' && localStorage.getItem(CTX_PROPOSALS_KEY)) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; }
    }
    // 新しい提案を保存済みの提案に足す（同じ提案は一つにまとめる）。保存して、すぐ反映する。
    function ctxStoreProposals(list, replace = false) {
      const sig = p => JSON.stringify(p);
      const merged = replace ? [] : ctxLoadProposals();
      (list || []).forEach(p => { if (!merged.some(q => sig(q) === sig(p))) merged.push(p); });
      try { if (typeof localStorage !== 'undefined') localStorage.setItem(CTX_PROPOSALS_KEY, JSON.stringify(merged)); } catch (e) { /* 保存できなくても、この画面では反映する */ }
      return Object.assign(ctxApplyProposals(merged), { total: merged.length });
    }
    // 修正依頼・知識依頼に添える「注意機構への修正提案の書き方」。回答をそのまま貼り付ければ取り込める形にする。
    function ctxProposalGuideText() {
      const causes = CTX_CAUSES.map(([a, b]) => `${ctxLabel(a)}→${ctxLabel(b)}`).join('、');
      return [
        '',
        '【注意機構（js/21）への修正提案の書き方】',
        'アセスメントの根拠の選び方・看護問題の要因・経過の変化の読み方を直す提案は、コードではなく次の書式の行で返してください。',
        'アプリの「学習データ管理」→「修正提案を貼り付け」でそのまま取り込まれ、全患者に同じ規則で使われます（特定の患者名・値・日付は書かない）。',
        '  【注意機構の修正提案】',
        '  概念：<概念名>｜語：<この概念を表す語>、<語>｜異常：<問題がある状態を表す語>、<語>',
        '  因果：<原因の概念> → <結果の概念>',
        '  因果を外す：<原因の概念> → <結果の概念>',
        '  測定：<概念名>｜<測定名（記録に書かれる名前）>｜小さいほど良い（または 大きいほど良い）｜差：<変化とみなす最小の差>｜単位：<単位>',
        '  否定：<直前の語を打ち消す言い方>、<言い方>',
        '  定型文：<概念名>｜解釈（または 強み・予測）｜<アセスメントの文。「〜と考えられる」の前の形で書く>',
        '  定型文：<原因の概念> → <結果の概念>｜<因果を説明する文>',
        '  観点：<病名の語、語>｜<欲求の番号>｜<確認する内容>｜<記録にあればよい語、語>｜<その観点が必要な理由（「〜が」の前に置ける形）>',
        '  言い換え：<アセスメント・看護計画の文で不自然な言い方> → <自然な言い方>（どの患者にも当てはまる言い方だけ。記録の原文は変わらない）',
        '語は記録に実際に出る書き方（略語・薬剤名も可）で、正規表現ではなく文字のまま書いてください。「異常」には、問題がある状態だけを書きます（「眠れない」は異常、「眠れた」は書かない）。',
        `今ある概念：${CTX_CONCEPTS.map(c => c.label).join('、')}`,
        `今ある因果：${causes}`,
        `今ある測定：${CTX_MEASURES.map(m => m.name).join('、')}`,
        ''
      ].join('\n');
    }
    // 組み込みの知識（看護・臨床の一般知識）。修正提案と同じ書式で書き、ここに足していけば全体に効く。
    // 薬剤の種類・疾患を概念として持ち、それが起こしやすい問題への因果を持つ（記録に薬や病名があれば、問題の要因として選ばれる）。
    const CTX_BUILTIN_KNOWLEDGE = `概念：疼痛｜語：圧痛、叩打痛、自発痛、体動時痛、疼痛時指示、頓用の鎮痛薬、トラマール、トラムセット、オキシコンチン、オキノーム、フェンタニル、モルヒネ、ペンタジン、ソセゴン、セレコックス、リリカ｜異常：圧痛、叩打痛、自発痛、体動時痛、顔をしかめ、さすっている
概念：睡眠｜語：不眠時指示、昼夜逆転、日中の傾眠、夜間覚醒、入眠剤、ハルシオン、ブロチゾラム、ゾルピデム、ルネスタ、ロゼレム、リスミー｜異常：昼夜逆転、日中の傾眠、夜間覚醒、何度も目が覚め、寝つけない、眠りが浅
概念：せん妄｜語：CAM、DST、大声、ライン類を触る、点滴を触る、つじつまが合わない、落ち着きがない、徘徊、帰宅願望｜異常：大声、ライン類を触る、点滴を触る、つじつまが合わない、落ち着きがない、徘徊、帰宅願望
概念：呼吸｜語：呼吸数、RR、副雑音、ラ音、肺雑音、努力呼吸、起座呼吸、チアノーゼ、喀痰、吸引、ネブライザー、ネーザル、カニューレ、リザーバー、喘息、ピークフロー｜異常：副雑音、ラ音、肺雑音、努力呼吸、起座呼吸、チアノーゼ、喀痰、吸引、肩呼吸、呼吸困難
概念：感染・炎症｜語：悪寒、戦慄、膿、PCT、プロカルシトニン、培養、抗菌薬、抗生剤、セファゾリン、セフトリアキソン、メロペネム、バンコマイシン、レボフロキサシン｜異常：悪寒、戦慄、膿、培養陽性、抗菌薬投与中、抗生剤投与中
概念：栄養｜語：経管栄養、胃瘻、PEG、TPN、IVH、中心静脈栄養、エンシュア、補食、栄養補助食品、食事量、喫食率、るい痩、痩せ｜異常：るい痩、痩せ、体重減少、食べられない、残す、喫食率の低下、補食
概念：排便｜語：腹鳴、排便コントロール、浣腸、摘便、ラキソベロン、センノシド、プルゼニド、グリセリン浣腸、モビコール、アミティーザ、リンゼス、下痢、軟便、水様便、宿便｜異常：浣腸、摘便、下痢、水様便、宿便、硬便、残便感、腹満
概念：排尿｜語：膀胱留置カテーテル、ウロバッグ、尿道留置、排尿困難、尿意切迫、夜間頻尿、ポータブルトイレ、尿器、おむつ、紙パンツ、パッド｜異常：排尿困難、尿意切迫、夜間頻尿、おむつ、紙パンツ、尿路感染
概念：転倒｜語：転倒歴、転倒転落アセスメント、離床センサー、センサーマット、ナースコールを押さず、立ち上がろうと｜異常：転倒歴、ナースコールを押さず、立ち上がろうと、一人で歩こうと
概念：活動・移動｜語：バーセル、Barthel、FIM、ROM、可動域、拘縮、廃用、筋力低下、歩行器歩行、T字杖、シルバーカー、ベッド上、端座位、立ち上がり｜異常：拘縮、廃用、筋力低下、可動域制限、立ち上がれない、歩けない、全介助、一部介助
概念：皮膚｜語：OHスケール、ブレーデン、DESIGN、スキンテア、MDRPU、おむつかぶれ、湿潤、骨突出、体圧分散｜異常：スキンテア、MDRPU、おむつかぶれ、湿潤、骨突出、びらん、水疱、潰瘍
概念：不安｜語：涙ぐ、落ち着かない、表情が硬、表情は硬、眠れないほど、ため息｜異常：涙ぐ、落ち着かない、表情が硬、表情は硬、ため息
概念：家族・社会｜語：介護者、主介護者、老老介護、介護度、要介護、要支援、ケアマネ、訪問看護、デイサービス、退院調整、MSW｜異常：老老介護、主介護者がいない、介護者の負担、介護疲れ
概念：循環｜語：顔面蒼白、蒼白、BP、不整脈、心房細動、AF、期外収縮、起立性低血圧、出血性ショック、ショック状態、ショックバイタル、ふらつき、動悸、冷汗、末梢冷感｜異常：顔面蒼白、蒼白、不整脈、心房細動、期外収縮、起立性低血圧、出血性ショック、ショック状態、ショックバイタル、動悸、冷汗、末梢冷感、血圧低下
概念：体液｜語：BNP、NT-proBNP、BUN、eGFR、飲水制限、水分制限、塩分制限、体重測定｜異常：BNP高値、体重増加、飲水過多、尿量減少、乏尿
概念：オピオイド｜語：オキシコンチン、オキノーム、フェンタニル、モルヒネ、トラマール、トラムセット、ナルサス、ナルラピド、タペンタ、レペタン、PCA
概念：睡眠薬・抗不安薬｜語：睡眠薬、眠剤、入眠剤、ハルシオン、ブロチゾラム、レンドルミン、ゾルピデム、マイスリー、ルネスタ、デパス、ソラナックス、ワイパックス、セルシン
概念：降圧薬・利尿薬｜語：降圧薬、利尿薬、アムロジピン、ニフェジピン、エナラプリル、カンデサルタン、オルメサルタン、フロセミド、ラシックス、スピロノラクトン、アルダクトン、トルバプタン、サムスカ
概念：抗凝固薬・抗血小板薬｜語：抗凝固、抗血小板、ワーファリン、ワルファリン、エリキュース、イグザレルト、リクシアナ、プラザキサ、ヘパリン、バイアスピリン、プラビックス、クロピドグレル
概念：ステロイド・免疫抑制薬｜語：ステロイド、プレドニン、プレドニゾロン、デカドロン、デキサメタゾン、メドロール、免疫抑制
概念：心不全｜語：心不全、うっ血、肺うっ血、胸水、EF低下、陳旧性心筋梗塞、弁膜症
概念：慢性呼吸器疾患｜語：COPD、慢性閉塞性肺疾患、肺気腫、間質性肺炎、在宅酸素、HOT
概念：糖尿病｜語：糖尿病、DM、糖尿病性、2型糖尿病、1型糖尿病
概念：認知症｜語：認知症、アルツハイマー、MMSE、HDS-R、もの忘れ、物忘れ
概念：骨折｜語：骨折、大腿骨頸部、転子部、圧迫骨折、ギプス、牽引
概念：がん｜語：癌、胃がん、肺がん、大腸がん、乳がん、膵がん、肝がん、食道がん、前立腺がん、がん性、悪性腫瘍、転移、腫瘍マーカー、緩和ケア、余命
概念：腎機能障害｜語：腎不全、CKD、透析、シャント、eGFR低下
因果：オピオイド → 排便
因果：オピオイド → 悪心・嘔吐
因果：オピオイド → せん妄
因果：オピオイド → 呼吸
因果：オピオイド → 転倒
因果：睡眠薬・抗不安薬 → 転倒
因果：睡眠薬・抗不安薬 → せん妄
因果：降圧薬・利尿薬 → 転倒
因果：降圧薬・利尿薬 → 体液
因果：降圧薬・利尿薬 → 排尿
因果：抗凝固薬・抗血小板薬 → 循環
因果：ステロイド・免疫抑制薬 → 感染
因果：ステロイド・免疫抑制薬 → 血糖
因果：ステロイド・免疫抑制薬 → 皮膚
因果：心不全 → 体液
因果：心不全 → 呼吸
因果：心不全 → 活動
因果：心不全 → 睡眠
因果：慢性呼吸器疾患 → 呼吸
因果：慢性呼吸器疾患 → 活動
因果：慢性呼吸器疾患 → 栄養
因果：慢性呼吸器疾患 → 不安
因果：糖尿病 → 血糖
因果：糖尿病 → 感染
因果：糖尿病 → 皮膚
因果：糖尿病 → 縫合不全
因果：糖尿病 → 理解
因果：認知症 → せん妄
因果：認知症 → 転倒
因果：認知症 → 理解
因果：認知症 → セルフケア
因果：認知症 → 栄養
因果：骨折 → 疼痛
因果：骨折 → 活動
因果：骨折 → 安静
因果：骨折 → 転倒
因果：骨折 → 静脈血栓
因果：がん → 栄養
因果：がん → 疼痛
因果：がん → 不安
因果：がん → 静脈血栓
因果：がん → 活動
因果：腎機能障害 → 体液
因果：腎機能障害 → 循環
因果：腎機能障害 → 理解
因果：高齢 → 排便
因果：高齢 → 理解
因果：安静 → 睡眠
因果：排尿 → 睡眠
因果：呼吸 → 睡眠
因果：悪心・嘔吐 → 不安
測定：栄養｜Alb｜大きいほど良い｜差：0.3
測定：循環｜Hb｜大きいほど良い｜差：1
測定：体液｜BNP｜小さいほど良い｜差：100
測定：活動｜FIM｜大きいほど良い｜差：5
測定：活動｜BI｜大きいほど良い｜差：10
測定：呼吸｜呼吸数｜小さいほど良い｜差：4
概念：呼吸｜語：息切れ、室内気、RA、ルームエア、room air、酸素化
概念：排尿｜語：膀胱留置
概念：栄養｜語：主食、副食、常食、全粥、五分粥、軟菜、刻み食、ミキサー食、配膳
概念：家族・社会｜語：一人暮らし、独居、長女、長男、次女、次男、配偶者、迷惑をかけ｜異常：迷惑をかけ、独居、一人暮らし
概念：セルフケア｜語：陰部洗浄、部分清拭、全身清拭、足浴、手浴、口腔ケア、洗面、ひげそり、爪切り
概念：活動・移動｜語：理学療法士、作業療法士、見守り、手すり、平行棒、上下肢、上肢、下肢筋力
概念：静脈血栓｜語：足関節の底背屈、底背屈運動、カーフパンプ
因果：安静 → 疼痛
概念：役割・仕事｜語：仕事、職業、復職、職場、会社、家事、役割、自治会、孫の世話、介護をしている｜異常：仕事を休、復職できる、役割を果たせ、家事ができ、迷惑をかけ
概念：楽しみ・気分転換｜語：趣味、楽しみ、気分転換、散歩、テレビ、読書、園芸、畑、旅行、カラオケ、囲碁、将棋、編み物｜異常：楽しみがない、することがない、退屈、気が晴れない
概念：信仰・価値観｜語：信仰、宗教、仏教、キリスト教、輸血拒否、価値観、生きがい、お参り、お祈り｜異常：輸血拒否
否定：みとめず、認められない、無く、ないとのこと、ないと話す、ないです、ありません`;
    (function ctxLoadBuiltinKnowledge() {
      const { proposals, errors } = ctxParseProposals(CTX_BUILTIN_KNOWLEDGE);
      const r = ctxApplyProposals(proposals);
      if ((errors.length || r.skipped.length) && typeof console !== 'undefined') console.warn('組み込み知識の読めない行', errors, r.skipped);
      CTX_BASE = { concepts: CTX_CONCEPTS.map(c => Object.assign({}, c)), causes: CTX_CAUSES.map(e => e.slice()), measures: CTX_MEASURES.map(m => Object.assign({}, m)), neg: CTX_NEG };
    })();
    try { const saved = ctxLoadProposals(); if (saved.length) ctxApplyProposals(saved); } catch (e) { /* 提案がなくても組み込みの知識で動く */ }
    // 学習データ管理の「修正提案を貼り付け」（クリップボードの文章）と、読み込み（.txt）の取り込み
    // ==========================================================================
    // 記録からの学習（v.287）：このブラウザの全患者の記録を読み、辞書にない語のうち、ある概念と同じ文に
    // くり返し出る語を「概念の語」の候補に、別々の患者で何度も一緒に問題として出る概念の組を「因果」の候補にする。
    // 候補は修正提案と同じ書式で示し、利用者が承認したものだけを取り込む（自動では変えない）。
    // ==========================================================================
    const CTX_LEARN_STOP = /^(?:患者|本人|家族|看護師|医師|本日|今日|昨日|明日|午前|午後|日中|夜間|入院|退院|術後|術前|手術|病棟|病室|自宅|状態|様子|経過|記録|情報|確認|観察|実施|継続|予定|指示|変化|程度|自分|以前|現在|今回|前日|翌日|毎日|時間|全体|必要|可能|問題|生活|対応|説明|会話|表情|声かけ|看護|援助|計画|評価|目標|理由|内容|場合|特に|一部|全部|部分|左右|右側|左側|上肢|下肢|その他|なし|あり|ナース|ベッド|トイレ|テレビ|カーテン|スタッフ|リハビリ|ケア|コール|ナースコール|サイン|良好|不良|身長|検温|男性|女性|主治医|徴候|状況|日目|入院前|入院後|入院時|時頃|前後|以上|以下|程度|毎食|摂取|抜去|開始|終了|中止|施行|使用|装着|挿入|留置|交換|測定|聴取|指導|面会|訪室|声掛|促|Hg|mmHg|kg|cm|mL|ml|mg|dL|kcal|Air|cal)$/;
    function ctxLearnCandidates(patients, opts = {}) {
      const minCount = opts.minCount || 2, minRatio = opts.minRatio || 0.6;
      const term = new Map();      // 語 → { n, byConcept: {key: count}, pts: Set }
      const textCause = new Map(); // "a>b" → Set(患者)：文中の「〜のため」などで結ばれた組
      (patients || []).forEach(cp => {
        if (!cp || !Array.isArray(cp.items)) return;
        const pid = cp.id || Math.random();
        cp.items.filter(i => i && !i.deleted && (i.type === 's' || i.type === 'o')).forEach(i => {
          String(i.text || '').normalize('NFKC').split(/[。\n]/).forEach(sent => {
            if (sent.length < 4) return;
            const f = ctxFact(sent);
            if (!f.concepts.size) return;
            const words = new Set([...(sent.match(/[ァ-ヶー]{3,12}/g) || []), ...(sent.match(/(?<![A-Za-z])[A-Z][A-Za-z0-9\-]{1,8}(?![A-Za-z])/g) || []), ...(sent.match(/[一-龥]{2,6}/g) || [])]);
            // 文の中の「AのためB」「AでB」「AによりB」は、AがBを起こしているという記録の書き方（因果の学習に使う）
            const cue = sent.match(/^(.*?)(?:のため|ため|ので|により|によって|が原因で|の影響で|から)(.+)$/);
            if (cue) { const a = ctxFact(cue[1]).abnormal, b = ctxFact(cue[2]); a.forEach(x => [...b.abnormal, ...b.negated].forEach(y => { if (x !== y && b.abnormal.has(y)) { const k = `${x}>${y}`; (textCause.get(k) || textCause.set(k, new Set()).get(k)).add(pid); } })); }
            words.forEach(w => {
              if (CTX_LEARN_STOP.test(w) || /^\d/.test(w)) return;
              if (CTX_CONCEPTS.some(c => c.re.test(w))) return; // 辞書にある語は学習しない
              const t = term.get(w) || { n: 0, byConcept: {}, pts: new Set() };
              t.n++; t.pts.add(pid);
              f.concepts.forEach(k => { t.byConcept[k] = (t.byConcept[k] || 0) + 1; });
              term.set(w, t);
            });
          });
        });
      });
      const words = [];
      term.forEach((t, w) => {
        const best = Object.entries(t.byConcept).sort((x, y) => y[1] - x[1])[0];
        if (!best || t.n < minCount || t.pts.size < 2 || best[1] / t.n < minRatio || CTX_NEG.test(w)) return;
        // 語の一部が別の候補語として既に出ているときは、長い方（具体的な方）を残す
        words.push({ word: w, concept: best[0], count: best[1], total: t.n, patients: t.pts.size });
      });
      words.sort((x, y) => y.count - x.count || y.word.length - x.word.length);
      const kept = words.filter(x => !words.some(y => y !== x && y.concept === x.concept && y.word.length > x.word.length && y.word.includes(x.word) && y.count >= x.count));
      const nPatients = (patients || []).filter(cp => cp && Array.isArray(cp.items) && cp.items.length).length;
      const causes = [];
      textCause.forEach((pts, k) => { const [a, b] = k.split('>'); if (pts.size >= 2 && !CTX_CAUSES.some(([x, y]) => x === a && y === b)) causes.push({ from: a, to: b, patients: pts.size }); });
      // 双方向の組は片方だけ候補にする（向きは利用者が決める）
      const causesOne = causes.filter(c => !causes.some(d => d.from === c.to && d.to === c.from && (d.patients > c.patients || (d.patients === c.patients && d.from < c.from))));
      return { words: kept.slice(0, opts.limit || 20), causes: causesOne.slice(0, 10), patients: nPatients };
    }
    function ctxLearnText(cands) {
      const byC = new Map();
      cands.words.forEach(w => { const l = ctxLabel(w.concept); (byC.get(l) || byC.set(l, []).get(l)).push(w); });
      const lines = ['【注意機構の修正提案】'];
      byC.forEach((ws, l) => lines.push(`概念：${l}｜語：${ws.map(w => w.word).join('、')}`));
      cands.causes.forEach(c => lines.push(`因果：${ctxLabel(c.from)} → ${ctxLabel(c.to)}`));
      return lines.join('\n');
    }
    async function ctxImportProposalText(text) {
      const { proposals, errors } = ctxParseProposals(text);
      if (!proposals.length) { if (typeof showToast === 'function') showToast(errors.length ? `取り込める提案がありません（${errors[0]}）` : '「概念：」「因果：」「測定：」「否定：」で始まる行が見つかりません', 'warn'); return null; }
      const kinds = { concept: '概念', cause: '因果', uncause: '因果を外す', measure: '測定', negation: '否定', phrase: '定型文', view: '観点', rewrite: '言い換え' };
      const count = {}; proposals.forEach(p => { count[kinds[p.kind]] = (count[kinds[p.kind]] || 0) + 1; });
      const msg = `${Object.entries(count).map(([k, n]) => `${k} ${n}件`).join('、')}の提案を取り込みます。全患者のアセスメント・看護計画・重点アセスメントに使われます。${errors.length ? `\n読めない行が${errors.length}行あります：${errors.slice(0, 3).join('／')}` : ''}`;
      if (typeof openDialog === 'function' && (await openDialog({ title: '注意機構の修正提案を取り込みますか？', message: msg, confirmLabel: '取り込む' })) !== true) return null;
      const r = ctxStoreProposals(proposals);
      if (typeof showToast === 'function') showToast(`修正提案を取り込みました（反映${r.applied.length}件${r.skipped.length ? `・反映できない${r.skipped.length}件：${r.skipped[0]}` : ''}）`, r.skipped.length ? 'warn' : 'success');
      ctxRenderProposalCount();
      return r;
    }
    function ctxRenderProposalCount() {
      if (typeof document === 'undefined') return;
      const el = document.getElementById('ctx-proposal-count');
      if (el) el.textContent = `取り込み済みの修正提案：${ctxLoadProposals().length}件`;
    }
    if (typeof document !== 'undefined' && document.getElementById) {
      document.getElementById('btn-import-ctx-proposals')?.addEventListener('click', async () => {
        let text = '';
        try { text = await navigator.clipboard.readText(); } catch (e) { /* 読めなければ下で知らせる */ }
        if (!text) { if (typeof showToast === 'function') showToast('クリップボードの文章を読めませんでした。提案を .txt に保存して「読み込み」から選んでください', 'warn'); return; }
        ctxImportProposalText(text);
      });
      document.getElementById('btn-learn-ctx')?.addEventListener('click', async () => {
        const pts = (typeof globalAppData !== 'undefined' && Array.isArray(globalAppData.patients)) ? globalAppData.patients : [];
        const c = ctxLearnCandidates(pts);
        if (!c.words.length && !c.causes.length) { if (typeof showToast === 'function') showToast(`記録（${c.patients}人分）から新しく学べる語は見つかりませんでした`, 'info'); return; }
        const text = ctxLearnText(c);
        const detail = [...c.words.map(w => `・${w.word} → ${ctxLabel(w.concept)}（${w.count}/${w.total}文・${w.patients}人）`), ...c.causes.map(x => `・${ctxLabel(x.from)} → ${ctxLabel(x.to)}（${x.patients}人で一緒に異常）`)].join('\n');
        if (typeof openDialog === 'function' && (await openDialog({ title: '記録から学習した候補を取り込みますか？', message: `記録${c.patients}人分から、次の候補が見つかりました。取り込むと全患者のアセスメントに使われます（あとで「提案を消す」で戻せます）。\n${detail}\n\n一部だけ取り込みたいときは「キャンセル」を押し、下の文をコピーして必要な行だけ「修正提案を貼り付け」で取り込んでください。\n${text}`, confirmLabel: 'すべて取り込む' })) !== true) return;
        const { proposals } = ctxParseProposals(text);
        const r = ctxStoreProposals(proposals);
        ctxRenderProposalCount();
        if (typeof showToast === 'function') showToast(`記録から${r.applied.length}件を学習しました`, 'success');
      });
      document.getElementById('btn-clear-ctx-proposals')?.addEventListener('click', async () => {
        if (typeof openDialog === 'function' && (await openDialog({ title: '取り込んだ修正提案を消しますか？', message: '注意機構は組み込みの知識だけで動く状態に戻ります。', confirmLabel: '消す', danger: true })) !== true) return;
        ctxStoreProposals([], true); ctxRenderProposalCount();
        if (typeof showToast === 'function') showToast('取り込んだ修正提案を消しました', 'success');
      });
      ctxRenderProposalCount();
    }
if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, { ctxRewrites, ctxPersonProfile, CTX_CONCEPTS, CTX_CAUSES, CTX_MEASURES, ctxParseProposals, ctxApplyProposals, ctxStoreProposals, ctxProposalGuideText, ctxImportProposalText, ctxFact, ctxConceptsOf, ctxAttend, ctxPickFact, ctxDedupe, ctxFactorsFor, ctxTrends, ctxDayOf, ctxProblemConcepts, ctxCurrentStage, CTX_BUILTIN_KNOWLEDGE, ctxLearnCandidates, ctxLearnText, ctxFeedbackOf, ctxSetFeedback });
