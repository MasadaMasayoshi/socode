    // v.339 記録の解釈（一般知識）。記録の値や所見が「何を意味するか」を、基準値・定義に照らして一文で添える。
    // 教員から見たアセスメントの「情報の解釈」（正常・異常の判断、何を示すか）を、どの事例でも書けるようにする。
    // 出典（docs/interpretation-knowledge.md）：共用基準範囲（JCCLS）、感染症法の届出基準（発熱37.5℃・高熱38.0℃）、
    // 日本呼吸器学会（SpO2 標準96〜99%・90%未満は呼吸不全）、MSDマニュアル（乏尿・好中球減少の重症度）、
    // 便通異常症診療ガイドライン2023（便秘）、バイタルサインの基準値（成人）。痛みの強さ・血小板・ADLの段階は一般的な看護の知識。
    // 記録の番号がついていて、まだ解釈のない文にだけ添える。同じ意味がすでに本文にあるときは添えない。小児のバイタルは対象外。

    (window.APP_FILE_VERSIONS = window.APP_FILE_VERSIONS || {})['33'] = 'v.339'; // Version stamp (scripts/stamp-version.js)
    const IN_N = s => Number(String(s).replace(/,/g, ''));
    const IN_HAS = (cp, re) => (cp && cp.items || []).some(i => i && !i.deleted && re.test(String(i.text || '').normalize('NFKC')));
    // Candidate causes looked up in this patient's records (only the ones recorded are named)
    const IN_WHY = {
      fever: [/(?:体温|BT)?\s*3[89](?:\.\d)?\s*(?:°C|℃|度)|発熱/, '発熱'],
      anemia: [/貧血|Hb\s*[:：]?\s*(?:[1-9]|1[01])(?:\.\d)?\s*g/, '貧血'],
      dehyd: [/脱水|口渇|尿[^。、]{0,6}濃い|ツルゴール/, '脱水'],
      pain: [/痛|NRS/, '痛み'],
      anxiety: [/不安|怖|こわ|緊張/, '不安'],
      hf: [/心不全/, '心不全'],
      pneumonia: [/肺炎|浸潤影|湿性ラ音|水泡音/, '肺炎'],
      sputum: [/痰/, '痰のたまり'],
      postop: [/術後|手術/, '手術後の呼吸の浅さ']
    };
    const inWhy = (cp, keys) => keys.filter(k => IN_HAS(cp, IN_WHY[k][0])).map(k => IN_WHY[k][1]).slice(0, 3);
    const inJoin = a => (a.length > 1 ? `${a.slice(0, -1).join('、')}や${a[a.length - 1]}` : a[0] || '');

    // Each rule: [re (on the sentence), (match, ctx) => { key, head, mean } | null]. key prevents saying the same thing twice.
    const IN_RULES = [
      // バイタルサイン
      [/(?:体温|BT|KT)[^。、\d]{0,8}?(3[4-9](?:\.\d)?|4[0-2](?:\.\d)?)\s*(?:°C|℃|度)|(3[89]|4[01])(?:\.\d)?\s*(?:°C|℃|度)台?の(?:発熱|熱)/, (m, c) => {
        const v = Number(m[1] || m[2]);
        if (v >= 38) return { key: '熱', head: `体温${v}℃は38.0℃以上の高熱`, mean: '体力を消耗し、脈拍や呼吸も速くなり、汗や不感蒸泄で水分も失われやすい' };
        if (v >= 37.5) return { key: '熱', head: `体温${v}℃は37.5℃以上の発熱`, mean: '体の中で炎症が起きていることを示し、体力の消耗につながる' };
        if (v < 35 && !c.child) return { key: '低体温', head: `体温${v}℃は低体温`, mean: '体の熱を保てておらず、循環や意識の変化に注意が必要である' };
        return c.vitalNormal ? { key: '熱', head: `体温${v}℃は平熱の範囲`, mean: '' } : null;
      }],
      [/(?:脈拍|心拍数?|HR|PR)\s*[:：は]?\s*(\d{2,3})\s*(?:回|bpm|\/分)/, (m, c) => {
        if (c.child) return null;
        const v = Number(m[1]);
        if (v >= 100) { const w = inWhy(c.cp, ['fever', 'anemia', 'dehyd', 'pain', 'anxiety', 'hf']); return { key: '頻脈', head: `脈拍${v}回/分は100回/分以上の頻脈`, mean: `${w.length ? `${inJoin(w)}により、` : ''}心臓が回数を増やして全身へ血液を送ろうとしており、心臓の負担が増えている` }; }
        if (v < (c.elderly ? 50 : 60)) return { key: '徐脈', head: `脈拍${v}回/分は徐脈`, mean: 'めまいやふらつき、だるさにつながることがある' };
        return c.vitalNormal ? { key: '脈', head: `脈拍${v}回/分は基準の範囲`, mean: '' } : null;
      }],
      [/呼吸数\s*[:：は]?\s*(\d{1,2})\s*(?:回)?/, (m, c) => {
        if (c.child) return null;
        const v = Number(m[1]);
        if (v >= 25) { const w = inWhy(c.cp, ['fever', 'pneumonia', 'sputum', 'hf', 'pain', 'anxiety']); return { key: '頻呼吸', head: `呼吸数${v}回/分は頻呼吸`, mean: `${w.length ? `${inJoin(w)}により、` : ''}呼吸の回数を増やして酸素を取り込もうとしており、呼吸の負担が大きい` }; }
        if (v > 20) return { key: '頻呼吸', head: `呼吸数${v}回/分は基準（12〜20回/分）よりやや多く`, mean: '呼吸の負担が増えている' };
        if (v < 10) return { key: '徐呼吸', head: `呼吸数${v}回/分は徐呼吸`, mean: '換気が不足し、二酸化炭素がたまるおそれがある' };
        return null;
      }],
      [/SpO2\s*[:：は]?\s*(\d{2,3})\s*%/i, (m, c, s) => {
        const v = Number(m[1]);
        const o2 = /(?:酸素|(?<!Sp)O2)\s*\d|\dL\/分|L\/min|マスク|カニューレ|カヌラ|酸素投与|酸素吸入/i.test(s) && !/室内気|ルームエア|room\s*air/i.test(s);
        if (o2) return v >= 90 ? { key: '酸素', head: `SpO2 ${v}%は酸素を使っている状態での値`, mean: '酸素を外すと下がる可能性があり、酸素なしで保てるかが回復の目安になる' } : null;
        if (v < 90) { const w = inWhy(c.cp, ['pneumonia', 'sputum', 'hf', 'postop']); return { key: '酸素', head: `SpO2 ${v}%は90%未満で、呼吸不全にあたる低い値`, mean: `${w.length ? `${inJoin(w)}により、` : ''}肺で酸素を十分に取り込めておらず、体の組織に届く酸素が不足している` }; }
        if (v <= 95) return { key: '酸素', head: `SpO2 ${v}%は標準（96〜99%）より低く`, mean: '酸素の取り込みが十分でなく、動くとさらに下がりやすい' };
        return c.vitalNormal ? { key: '酸素', head: `SpO2 ${v}%は標準の範囲`, mean: '' } : null;
      }],
      [/(?:血圧|BP)\s*[:：は]?\s*(\d{2,3})\s*\/\s*(\d{2,3})/, (m, c) => {
        if (c.child) return null;
        const s = Number(m[1]), d = Number(m[2]);
        if (s < 90) return { key: '低血圧', head: `血圧${s}/${d}mmHgは収縮期90mmHg未満の低血圧`, mean: '脳や腎臓などへの血流が減りやすく、ふらつきや尿量の減少に注意が必要である' };
        if (s >= 180 || d >= 110) return { key: '高血圧', head: `血圧${s}/${d}mmHgは高血圧の中でも高い範囲`, mean: '脳や心臓、血管への負担が大きい' };
        if (s >= 140 || d >= 90) return { key: '高血圧', head: `血圧${s}/${d}mmHgは高血圧の範囲`, mean: '血管や心臓への負担が続く' };
        return null;
      }],
      // 検査値（共用基準範囲）
      [/(?:Hb|ヘモグロビン)\s*[:：]?\s*(\d{1,2}(?:\.\d)?)\s*g\/dL/i, (m, c) => {
        const v = Number(m[1]), lo = c.female ? 11.6 : 13.7;
        if (v >= lo) return null;
        const lv = v < 7 ? '高度の貧血' : v < 10 ? '中等度の貧血' : '軽い貧血';
        return { key: '貧血', head: `Hb ${v}g/dL は基準（${c.female ? '女性11.6' : '男性13.7'}g/dL以上）を下回る${lv}`, mean: '血液が運べる酸素の量が減り、動いたときの息切れや疲れやすさ、ふらつきにつながる' };
      }],
      [/(?:Alb|ALB|アルブミン)\s*[:：]?\s*(\d(?:\.\d)?)\s*(?:g\/dL)?/, m => {
        const v = Number(m[1]);
        if (v >= 4.1) return null;
        const lv = v < 3.0 ? '低栄養が強く疑われる値' : v < 3.5 ? '低栄養が疑われる値' : '基準（4.1〜5.1g/dL）をやや下回る値';
        return { key: '栄養', head: `Alb ${v}g/dL は${lv}`, mean: '体のたんぱく質が不足すると、傷の治りや抵抗力が落ち、むくみも起こりやすい' };
      }],
      [/CRP\s*[:：]?\s*(\d+(?:\.\d+)?)\s*(?:mg\/dL)?/i, m => {
        const v = Number(m[1]);
        if (v <= 0.14) return null;
        return { key: '炎症', head: `CRP ${v}mg/dL は基準（0.14mg/dL以下）を${v >= 10 ? '大きく' : ''}上回り`, mean: `体の中で${v >= 10 ? '強い' : ''}炎症が起きていることを示す` };
      }],
      [/(?:WBC|白血球(?:数)?)\s*[:：]?\s*([\d,]+(?:\.\d+)?)\s*(万|×\s*10\^?3|×\s*10³)?\s*\/?\s*(?:μL|μl)?/i, m => {
        let v = IN_N(m[1]); if (m[2] && /万/.test(m[2])) v *= 10000; else if (m[2]) v *= 1000; else if (v < 100) v *= 1000;
        if (v > 8600) return { key: '白血球', head: `白血球${v.toLocaleString()}/μLは基準（3,300〜8,600/μL）より多く`, mean: '感染や炎症に体が反応していることを示す' };
        if (v < 3300) return { key: '白血球', head: `白血球${v.toLocaleString()}/μLは基準より少なく`, mean: '細菌から体を守る力が落ち、感染しやすい' };
        return null;
      }],
      [/好中球(?:数)?\s*[:：]?\s*([\d,]+)\s*\/\s*μL/i, m => {
        const v = IN_N(m[1]);
        if (v >= 1500) return null;
        const lv = v < 500 ? '500/μL未満の重度の好中球減少' : v < 1000 ? '中等度の好中球減少' : '軽度の好中球減少';
        return { key: '好中球', head: `好中球${v.toLocaleString()}/μLは${lv}`, mean: v < 500 ? '口の中や腸の常在菌でも感染を起こすほど抵抗力が落ちており、感染の危険が最も高い' : '細菌から体を守る力が落ち、感染しやすい' };
      }],
      [/(?:PLT|血小板(?:数)?)\s*[:：]?\s*(\d+(?:\.\d+)?)\s*(万|×\s*10\^?4|×\s*10⁴|×\s*10\^?3|×\s*10³)?/i, m => {
        let v = Number(m[1]); if (m[2] && /万|4|⁴/.test(m[2])) v *= 10000; else if (m[2]) v *= 1000; else if (v < 100) v *= 10000;
        if (v >= 158000) return null;
        const man = Math.round(v / 1000) / 10;
        if (v < 20000) return { key: '出血', head: `血小板${man}万/μLは2万/μL未満の著しい減少`, mean: 'ぶつけていなくても歯ぐきや皮膚、内臓から出血する危険が高い' };
        if (v < 50000) return { key: '出血', head: `血小板${man}万/μLは5万/μL未満の減少`, mean: '出血しやすく、止まりにくい' };
        return { key: '出血', head: `血小板${man}万/μLは基準（15.8〜34.8万/μL）より少なく`, mean: '出血しやすさに注意が必要である' };
      }],
      [/(?:BUN|UN|尿素窒素)\s*[:：]?\s*(\d+(?:\.\d)?)\s*(?:mg\/dL)?/, (m, c) => {
        const v = Number(m[1]);
        if (v <= 20) return null;
        const cre = c.cre; const ratio = cre ? v / cre : null;
        return { key: '腎', head: `BUN ${v}mg/dL は基準（8〜20mg/dL）より高く`, mean: ratio && ratio > 20 ? `BUN/Cre比が${Math.round(ratio)}と高いことから、脱水などで腎臓へ流れる血液が減っている可能性がある` : '脱水や腎機能の低下、たんぱく質の分解の増加が考えられる' };
      }],
      [/(?<![A-Za-z])(?:Cre|Cr|クレアチニン)\s*[:：]?\s*(\d+(?:\.\d+)?)\s*(?:mg\/dL)?/, (m, c) => {
        const v = Number(m[1]), hi = c.female ? 0.79 : 1.07;
        if (v <= hi) return null;
        return { key: '腎', head: `Cre ${v}mg/dL は基準（${c.female ? '女性0.79' : '男性1.07'}mg/dL以下）より高く`, mean: '腎臓が老廃物を出す働きが落ちている' };
      }],
      [/(?<![A-Za-z])Na\s*[:：]?\s*(1\d{2})\s*(?:mEq|mmol)?/, m => {
        const v = Number(m[1]);
        if (v < 135) return { key: 'Na', head: `Na ${v}は低ナトリウム`, mean: 'だるさや吐き気、ふらつき、意識の変化につながることがある' };
        if (v > 145) return { key: 'Na', head: `Na ${v}は高ナトリウム`, mean: '体の水分が不足している（脱水）ことを示す' };
        return null;
      }],
      [/(?<![A-Za-z])K\s*[:：]?\s*(\d(?:\.\d)?)\s*(?:mEq|mmol)/, m => {
        const v = Number(m[1]);
        if (v < 3.6) return { key: 'K', head: `K ${v}は低カリウム`, mean: '力が入りにくい、腸の動きが落ちる、不整脈が起こるといった影響がある' };
        if (v > 4.8) return { key: 'K', head: `K ${v}は基準より高く`, mean: '不整脈を起こす危険がある' };
        return null;
      }],
      [/(?:血糖(?:値)?|BS|Glu|グルコース)\s*[:：]?\s*(\d{2,3})\s*mg/i, m => {
        const v = Number(m[1]);
        if (v < 70) return { key: '血糖', head: `血糖${v}mg/dLは70mg/dL未満の低血糖`, mean: '冷や汗やふるえ、意識の低下を起こす危険がある' };
        if (v >= 200) return { key: '血糖', head: `血糖${v}mg/dLは高血糖`, mean: '感染しやすく傷が治りにくくなり、脱水にもつながる' };
        return null;
      }],
      [/HbA1c\s*[:：]?\s*(\d{1,2}(?:\.\d)?)\s*%/i, m => {
        const v = Number(m[1]);
        if (v < 6.5) return null;
        return { key: 'HbA1c', head: `HbA1c ${v}%は${v >= 8 ? '血糖の管理が十分でない値' : '糖尿病型の値'}`, mean: '過去1〜2か月の血糖が高い状態が続いており、感染や傷の治りにくさ、血管の合併症につながる' };
      }],
      [/BNP\s*[:：]?\s*(\d+(?:\.\d)?)\s*pg/i, m => {
        const v = Number(m[1]);
        if (v < 100) return null;
        return { key: 'BNP', head: `BNP ${v}pg/mLは100pg/mL以上`, mean: '心臓に負担がかかり、心不全の状態にあることを示す' };
      }],
      // 食事・水分・排泄
      [/(?:主食|副食|食事|摂取(?:量)?|朝食|昼食|夕食)[^。、]{0,10}?(\d{1,2})割|(\d{1,3})\s*%\s*(?:摂取|程度摂取)/, m => {
        const v = m[1] ? Number(m[1]) * 10 : Number(m[2]);
        if (v >= 100) return { key: '摂取', head: '食事は全量で', mean: '必要な量を摂れている' };
        if (v >= 80) return { key: '摂取', head: `食事は${v / 10}割で`, mean: '必要な量はおおむね摂れている' };
        if (v >= 50) return { key: '摂取', head: `食事は${v / 10}割で`, mean: '必要な量に足りておらず、続くと体重や筋力の低下につながる' };
        return { key: '摂取', head: `食事は${v / 10}割と半分に届かず`, mean: '必要な栄養やエネルギーが不足しており、続くと低栄養や体力の低下につながる' };
      }],
      [/尿量[^。、]{0,6}?([\d,]{2,6})\s*mL\s*\/\s*日/, m => {
        const v = IN_N(m[1]);
        if (v < 500) return { key: '尿量', head: `尿量${v}mL/日は500mL未満の乏尿`, mean: '腎臓へ流れる血液が減っているか、腎臓の働きが落ちている' };
        return null;
      }],
      [/尿量(?:は)?(?:十分|保たれ)|尿量[^。、]{0,4}十分に確保/, () => ({ key: '尿量', head: '尿量が保たれていることは', mean: '腎臓へ流れる血液と体の水分が保たれていることを示す' })],
      [/尿(?:の色)?(?:は)?[^。、]{0,4}濃(?:い|縮)|濃い黄色/, () => ({ key: '脱水', head: '尿が濃いことは', mean: '体の水分が不足し、腎臓が尿を濃くして水分を保とうとしていることを示す' })],
      [/排便(?:が)?(\d+)\s*日(?:間)?(?:なし|ない|出ていない)|(\d+)\s*日(?:間)?(?:排便(?:が)?(?:なし|ない))|(?:一昨日|入院時)から[^。]{0,6}(?:排便|出て)(?:が)?(?:なし|ない|いない)/, m => {
        const d = Number(m[1] || m[2] || 3);
        if (d < 3) return null;
        return { key: '便秘', head: `${d}日以上排便がないことは`, mean: '便が腸にとどまって硬くなり、腹部の張りや食欲の低下につながりやすい（便秘の目安は排便が週3回未満）' };
      }],
      [/排ガス(?:が)?(?:あり|出|みられ)/, (m, c) => (c.surgery ? { key: '腸', head: '排ガスがあることは', mean: '手術で一時的に止まっていた腸の動きが戻ってきていることを示す' } : null)],
      [/嚥下調整食|とろみ|きざみ食|刻み食|ミキサー食/, () => ({ key: '食形態', head: '飲み込みに合わせた形の食事であることは', mean: '飲み込む機能が落ちているため、むせずに食べられるか、量が足りているかを確かめる必要がある' })],
      [/水様便|下痢/, () => ({ key: '下痢', head: '水のような便は', mean: '水分や電解質（ナトリウム・カリウム）が失われ、脱水や皮膚のただれにつながりやすい' })],
      // 痛み・睡眠
      [/NRS\s*[:：は]?\s*(\d{1,2})(?:\s*\/\s*10)?/i, m => {
        const v = Number(m[1]);
        if (v === 0) return { key: '痛', head: 'NRS 0は', mean: '痛みがないことを示す' };
        if (v <= 3) return { key: '痛', head: `NRS ${v}は軽い痛み`, mean: '日常の動作はできる程度だが、変化を続けて確かめる必要がある' };
        if (v <= 6) return { key: '痛', head: `NRS ${v}は中等度の痛み`, mean: '動作や睡眠を妨げやすく、鎮痛の効果を確かめる必要がある' };
        return { key: '痛', head: `NRS ${v}は強い痛み`, mean: '動くことや眠ることが難しく、早く痛みを和らげる必要がある' };
      }],
      [/(\d)\s*回[^。、]{0,4}(?:覚醒|目が覚め|起き)|(?:覚醒|目が覚め)[^。、]{0,8}(\d)\s*回/, m => {
        const v = Number(m[1] || m[2]);
        if (v < 2) return null;
        return { key: '睡眠', head: `夜間に${v}回目が覚めていることは`, mean: '眠りが途切れ、十分な休息がとれていないことを示す' };
      }],
      // 動作の自立度（ADL）
      [/全介助/, () => ({ key: 'ADL', head: '全介助であることは', mean: 'その動作のすべてに援助が必要な状態であることを示す' })],
      [/一部介助|軽介助|1名介助/, () => ({ key: 'ADL', head: '一部介助であることは', mean: '自分でできる部分を生かしながら、できない部分を補う援助が必要な段階であることを示す' })],
      [/見守り/, () => ({ key: 'ADL', head: '見守りが必要であることは', mean: '動作はできるが、安全のために人の確認が必要な段階であることを示す' })],
      // 皮膚・粘膜・呼吸の所見
      [/発赤[^。]{0,12}(?:消退しない|消えない|持続)/, () => ({ key: '褥瘡', head: '押しても消えない発赤は', mean: '褥瘡の初期（d1）にあたり、同じ所への圧迫が続いていることを示す' })],
      [/発赤[^。]{0,8}(?:消退する|\(消退)/, () => ({ key: '褥瘡', head: '押すと消える発赤は', mean: '圧迫による一時的なもので、褥瘡の手前の段階である' })],
      [/口腔(?:内|粘膜)?[^。]{0,10}(?:びらん|潰瘍|口内炎)/, () => ({ key: '口腔', head: '口腔粘膜のびらんは', mean: '粘膜が傷ついた状態で、痛みで食べにくくなり、細菌の入り口にもなる' })],
      [/(?:刺入部|挿入部)[^。]{0,10}(?:発赤|腫脹)[^。]{0,6}(?:なし|ない|認めず)/, () => ({ key: '刺入部', head: '刺入部に発赤や腫れがないことは', mean: 'カテーテルからの感染の徴候が今のところないことを示す' })],
      [/圧痕[^。]{0,6}浮腫|浮腫[^。]{0,10}圧痕|浮腫\s*\(?\+/, () => ({ key: '浮腫', head: '押すと跡が残るむくみは', mean: '体に水分がたまっていることを示し、皮膚も傷つきやすい' })],
      [/湿性ラ音|水泡音|ラ音/, () => ({ key: '痰', head: '湿った呼吸音は', mean: '気道や肺に痰などの分泌物がたまっていることを示す' })],
      [/痰[^。]{0,10}(?:黄色|膿性|緑色)/, () => ({ key: '痰色', head: '黄色い痰は', mean: '細菌による感染が起きていることを示す' })],
      [/喘鳴/, () => ({ key: '喘鳴', head: '喘鳴は', mean: '気道が狭くなり、空気が通りにくくなっていることを示す' })],
      [/呼吸音[^。]{0,8}(?:減弱|低下|聴取しにく)/, () => ({ key: '呼吸音', head: '呼吸音が弱いことは', mean: 'その部分の肺に空気が入りにくくなっていることを示す' })]
    ];
    // 経過（変化の向き）の読み方：「経過をみると、…は…から…へ下がった／上がった／広がった／増えた／減った」
    const IN_TREND = [
      [/体温[^。]{0,30}へ(?:下が|低下)/, '熱が下がってきており、炎症が落ち着いてきている'],
      [/体温[^。]{0,30}へ(?:上が|上昇)/, '熱が上がってきており、炎症や感染が強まっている可能性がある'],
      [/SpO2[^。]{0,30}(\d{2})%へ(?:上が|改善)/, m => (Number(m[1]) >= 96 ? '酸素の取り込みが標準の範囲まで戻ってきている' : '酸素の取り込みは良くなってきているが、まだ標準（96〜99%）には届いていない')],
      [/SpO2[^。]{0,30}へ(?:下が|低下)/, '酸素の取り込みが悪くなってきている'],
      [/(?:摂取量|食事)[^。]{0,30}へ(?:増え|増加|上が)/, '食べられる量が戻ってきており、回復に向かっている'],
      [/(?:摂取量|食事)[^。]{0,30}へ(?:減っ|減少|下が)/, '食べられる量が減ってきており、原因を確かめて手を打つ必要がある'],
      [/動ける範囲[^。]{0,40}へ広が/, '動ける範囲が広がってきており、回復に合わせて次の段階の動作を練習できる時期にある'],
      [/自立度[^。]{0,40}へ上が/, '動作の自立度が上がってきており、できるようになった動作を生活の中で続けられるよう支える時期にある'],
      [/自立度[^。]{0,40}へ下が/, '動作の自立度が下がってきており、その原因を確かめる必要がある'],
      [/動ける範囲[^。]{0,40}へ(?:狭ま|戻)/, '動ける範囲が狭まっており、その原因を確かめる必要がある'],
      [/(?:NRS|痛み)[^。]{0,30}へ(?:下が|減|軽)/, '痛みが和らいできており、動作や休息を広げやすくなっている'],
      [/(?:NRS|痛み)[^。]{0,30}へ(?:上が|増|強)/, '痛みが強まってきており、原因と鎮痛の効果を確かめる必要がある'],
      [/体重[^。]{0,30}へ(?:増え|増加)/, '体重が増えており、むくみなど体に水分がたまっていないかを確かめる必要がある'],
      [/体重[^。]{0,30}へ(?:減っ|減少)/, '体重が減っており、栄養が足りていないか水分が抜けている可能性がある']
    ];
    // 入院前の生活・背景の読み方（欲求ごと）
    const IN_LIFE = [
      [/一人暮らし|独居/, [9, 12, 14], '一人暮らしであり、退院後は身の回りのことを自分で担うことになるため、退院までにできることを確かめ、支援の手配を考える必要がある'],
      [/(?:夫|妻)と2人暮らし|夫婦(?:二|2)人/, [9, 12, 14], '夫婦2人の暮らしであり、退院後の支えは配偶者が中心になるため、配偶者の体力や介護の負担も考える必要がある'],
      [/(?:長男|長女|次男|次女|息子|娘)[^。、]{0,12}(?:世話|支援|援助者|キーパーソン|同居)/, [9, 10, 12, 14], '子どもが支え手になっており、退院後の生活や介護の相談に加わってもらえる'],
      [/家事(?:全般)?を(?:担|して|担当)|主婦/, [12], '家庭での役割を担っており、退院後にその役割をどこまで続けられるかが本人の目標になる'],
      [/元(?:会社員|教員|教諭|大工|[^、。\s]{1,6}職)|退職|引退|年金生活/, [12], '仕事を退いており、今は家庭や地域での役割、日々の過ごし方が本人の生きがいや張り合いになる'],
      [/勤務|会社員|教員|自営|仕事|職業/, [12], '仕事をもっており、入院による仕事への影響や復帰の見通しが本人の気がかりになりやすい'],
      [/趣味|サークル|散歩が日課|庭の手入れ|旅行|読書|合唱|カラオケ|ゲートボール|囲碁|将棋/, [13], '楽しみにしている活動があり、それを再び行えることが回復への意欲の支えになる'],
      [/階段|2階建て|二階建て|布団|畳/, [4, 9], '自宅の造り（階段・床での生活）から、退院後には階段の上り下りや床からの立ち上がりが必要になる'],
      [/迷惑をかける|申し訳なく|遠慮/, [10, 12], '人に迷惑をかけたくないという性格から、困りごとや痛みを自分から言い出しにくい可能性がある']
    ];
    // 既往歴の読み方（欲求ごと）
    const IN_HISTORY = [
      [/糖尿病|DM(?![A-Za-z])/, [2, 7, 8, 9], '糖尿病があり、傷が治りにくく感染しやすいほか、食事量の変化で血糖値が乱れやすい'],
      [/網膜症|白内障|緑内障|視力(?:低下|障害)/, [9, 10, 14], '目の病気があり、見えにくさから転倒や、薬・注射の自己管理のしにくさにつながる'],
      [/骨粗鬆症/, [4, 9], '骨粗鬆症があり、骨がもろく、転倒すると骨折しやすい'],
      [/便秘(?:症)?/, [3], 'もともと便秘があり、入院や安静でさらに便が出にくくなりやすい'],
      [/高血圧/, [1, 9], '高血圧があり、脳や心臓の病気の危険が高いほか、降圧薬で立ち上がったときにふらつくことがある'],
      [/心不全|心筋梗塞|狭心症|心房細動/, [1, 4], '心臓の病気があり、動いたときに心臓の負担が増えやすい'],
      [/COPD|喘息|肺気腫|間質性肺炎/, [1, 4], '肺の病気があり、もともと呼吸の予備力が少ない'],
      [/脳梗塞|脳出血/, [2, 4, 10], '脳卒中の既往があり、麻痺や飲み込み・言葉の障害が残っていないかが生活に影響する'],
      [/認知症|もの忘れ/, [9, 10, 14], '認知機能の低下があり、説明の理解や記憶、入院による混乱（せん妄）に配慮が必要である'],
      [/難聴/, [10], '耳が聞こえにくく、説明や会話が伝わっているかを確かめる必要がある'],
      [/腎(?:不全|臓病)|CKD|透析/, [2, 3], '腎臓の病気があり、水分・塩分・カリウムや薬の量の調整が必要になる'],
      [/^(?![\s\S]*禁煙)[\s\S]*(?:喫煙(?!歴なし|なし)|タバコ|たばこ)/, [1], '喫煙により痰が多く、手術後の肺の合併症や傷の治りにくさにつながりやすい']
    ];
    // 指示・治療の読み方
    const IN_ORDER = [
      [/(?:ベッド上|床上)安静|安静(?:度)?(?:が)?(?:指示|の指示)/, [3, 4, 8, 9], '安静が続くと活動量が減り、筋力の低下や便秘、褥瘡、血栓につながりやすい'],
      [/禁食|絶食|絶飲食/, [2], '口から食べられないため、点滴での水分・栄養の補給と、食事再開後の様子を確かめる必要がある'],
      [/塩分制限|水分制限|飲水制限/, [2, 14], '制限を守れるかが、むくみや息切れの悪化と再入院を防ぐ鍵になる'],
      [/(?:膀胱|尿道)(?:留置)?カテーテル|バルーン/, [3, 9], '管を伝って細菌が入りやすく、尿路感染に注意が必要である'],
      [/(?:中心静脈|CV)カテーテル|CVC/, [9], 'カテーテルが細菌の入り口になり、刺入部からの感染に注意が必要である']
    ];
    // 本人の言葉の読み方（その言葉にまだ解釈がないとき）
    const IN_WORDS = [
      [/怖い|こわい|不安|心配(?!しないで|いらない)|どうなる/, '先の見通しが持てない不安を言葉にしており、何が不安なのかを確かめる手がかりになる'],
      [/迷惑|申し訳|悪い(?:ね|な)|世話になりたくない/, '人に頼ることへの遠慮があり、援助を求めにくい可能性がある'],
      [/したい|早く|帰りたい|行きたい|頑張/, '回復への意欲があり、目標として援助に生かせる'],
      [/わから|分から|教えて|知りたい|ですか[?？]|でしょうか/, '知りたいことを言葉にしており、説明の手がかりになる'],
      [/痛い|つらい|辛い|しんどい|苦しい/, '苦痛を感じており、それが動作や休息を妨げている可能性がある'],
      [/嫌|いい(?:です)?」|やりたくない|しなくていい/, '気が進まない思いがあり、その理由を確かめる必要がある'],
      [/年のせい|仕方ない|しょうがない/, '体の変化を年齢のせいと受け止めており、受診や治療が遅れやすい考え方がある'],
      [/見られたくない|恥ずかし/, '外見や人目を気にしており、自尊心への配慮が必要である'],
      [/情けな|悔し|みじめ|だめだな|だめね/, '今の自分の状態を否定的に受け止めており、その思いを聴く必要がある'],
      [/食べたくない|食欲がない|味がしない|まずい|においがつらい/, '食べる意欲が落ちており、その理由を確かめて食べやすくする工夫が必要である'],
      [/(?:方|ほう)が楽|楽(?:だ|です|になる)/, '楽になる姿勢や方法を本人がつかんでおり、援助に生かせる'],
      [/気がまぎれ|楽しみ|好き|ほしい/, '気分転換や楽しみになるものがあり、入院中の過ごし方の工夫に生かせる'],
      [/大丈夫|平気|我慢できる/, '本人は耐えられると受け止めているが、我慢していないかを確かめる必要がある'],
      [/眠れ(?:た|る|ます)|すぐ寝る|よく寝/, '休息はとれていると本人も感じている']
    ];

    // Words already in the text that say the same meaning
    const IN_SAID = { 熱: /発熱|高熱|解熱|熱が/, 頻脈: /頻脈|心臓の負担/, 頻呼吸: /頻呼吸|呼吸の負担/, 酸素: /酸素の取り込み|低酸素|呼吸不全|酸素化/, 低血圧: /低血圧/, 高血圧: /高血圧/, 貧血: /貧血|酸素を運ぶ/, 栄養: /低栄養|栄養状態/, 炎症: /炎症/, 白血球: /白血球が|感染しやすい/, 好中球: /好中球減少|感染の危険/, 出血: /出血しやすい|出血の危険|出血傾向/, 腎: /腎臓|脱水/, 摂取: /足りて|不足|摂れて|摂取量の(?:低下|減少)|食事が十分/, 尿量: /乏尿|腎臓へ/, 脱水: /脱水|水分が不足/, 便秘: /便秘/, 腸: /腸の動き|腸蠕動/, 下痢: /脱水|電解質/, 痛: /軽い痛み|中等度の痛み|強い痛み|痛みがない/, 睡眠: /休息がとれ|眠りが/, ADL: /援助が必要な(?:段階|状態)|自立度/, 食形態: /飲み込み|嚥下/, 褥瘡: /褥瘡/, 口腔: /粘膜が傷/, 刺入部: /感染の徴候/, 浮腫: /水分がたまって/, 痰: /分泌物/, 痰色: /細菌/, 喘鳴: /気道が狭/, 呼吸音: /空気が入りにく/ };

    function inContext(cp) {
      const all = (cp && cp.items || []).map(i => String(i && i.text || '')).join('\n').normalize('NFKC');
      const age = (all.match(/(\d{1,3})\s*歳/) || [])[1];
      const cre = (all.match(/(?<![A-Za-z])(?:Cre|Cr|クレアチニン)\s*[:：]?\s*(\d+(?:\.\d+)?)/) || [])[1];
      return {
        cp,
        female: /女性|女児|妊|産褥|褥婦/.test(all) && !/男性/.test(all.slice(0, 200)),
        child: (age !== undefined && Number(age) < 15) || /小児|児童|乳児|幼児|新生児|小学|中学/.test(all.slice(0, 400)),
        elderly: age !== undefined && Number(age) >= 65,
        surgery: /術後|手術|全身麻酔/.test(all),
        cre: cre ? Number(cre) : null,
        vitalNormal: false
      };
    }
    // The readings of one sentence: [{ key, head, mean }]
    function inReadings(sentence, ctx) {
      const s = String(sentence || '').normalize('NFKC');
      const out = [];
      // a change over time (「…から…へ下がった」) is read as a change, not as one value
      if (/から[^。]{1,30}へ(?:下が|上が|広が|増え|減っ|改善|低下|狭ま|戻)/.test(s)) return out;
      IN_RULES.forEach(([re, fn]) => {
        const g = new RegExp(re.source, re.flags.replace('g', '') + 'g'); let m, last = null;
        while ((m = g.exec(s))) { last = m; if (!m[0].length) g.lastIndex++; }
        // the latest value in the sentence (「38.4度から36.9度へ」 reads the later one)
        if (!last) return;
        // a finding the sentence denies (「発赤なし」「下痢はない」) is not read, except rules written for the denial itself
        const after = s.slice(last.index + last[0].length, last.index + last[0].length + 5);
        if (/^(?:は|が|も)?(?:なし|ない|なく|認めず|みられず)/.test(after) && !/なし|ない|認めず/.test(last[0])) return;
        const r = fn(last, ctx, s);
        if (r && !out.some(x => x.key === r.key)) out.push(r);
      });
      return out;
    }
    // head + meaning as one sentence: 「…は」+ meaning, 「…より低く」+「、」+ meaning, a noun + 「であり、」+ meaning
    function inSentence(r) {
      const h = r.head, m = String(r.mean).replace(/。$/, '');
      if (!h && r.key === 'dx') return `${m}。`;
      if (!h) return /(?:である|がある|いる|ない|示す)$/.test(m) && !/可能性がある$/.test(m) ? `${m.replace(/示す$/, '示している')}。` : `${m}と考える。`;
      const join = /は$/.test(h) ? '、' : /(?:く|り|ず|で)$/.test(h) ? '、' : 'であり、';
      const end = /示す$/.test(m) ? m.replace(/示す$/, '示している。') : /である$|がある$/.test(m) ? `${m}。` : `${m}と考える。`;
      return `${h}${join}${end}`;
    }
    const IN_INTERP = /考え|判断|可能性|おそれ|推察|アセスメント|必要|状態にある|認められる|示す|示し|意味/;
    const IN_FRAME = /^(?:その背景には|満たされていない背景|今ある問題の背景|[^。]{0,12}を働きに分けて|[^。]{0,8}動作に分けて|よって、|以上から|アセスメントの視点|#\d)/;
    // Add one reading sentence after each cited sentence that has none (at most two findings per sentence, six per need).
    // Readings that are not values: the direction of a change, the life before admission, past illnesses, orders, the patient's words.
    function inOtherReadings(x, needId, said) {
      const t = String(x).normalize('NFKC');
      const out = [];
      const add = (key, text) => { if (!said.includes(text.slice(0, 14)) && !out.some(o => o.key === key)) out.push({ key, text }); };
      if (/経過をみると|へ(?:下が|上が|広が|増え|減っ|改善|低下|狭ま)/.test(t)) { const r = IN_TREND.find(([re]) => re.test(t)); if (r) { const m = t.match(r[0]); add('trend', typeof r[1] === 'function' ? r[1](m) : r[1]); } }
      // a diagnosis: what the disease does to this need (the disease views of js/22)
      if (/診断|疾患名|病名/.test(t) && needId && typeof AP_DISEASE_VIEWS !== 'undefined') {
        const d = AP_DISEASE_VIEWS.find(v => v.re.test(t) && (v.views || []).some(w => w[0] === needId));
        if (d) { const w = d.views.find(v => v[0] === needId); const v3 = String(w[3]).replace(/。$/, ''); add('dx', /^[^、。]{2,16}(?:は|では)、?/.test(v3) && !/^(?:治療中|退院後|急性期)/.test(v3) ? v3 : `${String(d.name).replace(/（[^）]*）$|の術後$/, '')}では、${v3}`); }
      }
      const plain = t.replace(/「[^」]*」/g, '');
      const fit = list => list.filter(([re, needs]) => { const m = plain.match(re); return m && !/^(?:は|が)?(?:なし|ない|無し|なく)/.test(plain.slice(m.index + m[0].length, m.index + m[0].length + 4)) && (!needId || needs.includes(needId)); });
      if (!out.length && /入院前|既往|性格|暮らし|生活|自宅|住居/.test(t)) fit(IN_LIFE).slice(0, 1).forEach(([, , m]) => add('life', m));
      if (!out.length && /入院前|既往|歴/.test(t)) fit(IN_HISTORY).slice(0, 1).forEach(([, , m]) => add('history', m));
      if (!out.length && /指示|開始|留置|挿入|中|予定/.test(t)) fit(IN_ORDER).slice(0, 1).forEach(([, , m]) => add('order', m));
      if (!out.length && /「[^」]{2,}」|[^「]{2,}」/.test(t) && /[（(]S-\d+/.test(t)) { const q = (t.match(/「([^」]{2,})」/) || t.match(/^([^「]{2,})」/) || [])[1] || ''; const w = IN_WORDS.find(([re]) => re.test(q)); if (w) add('words', `この言葉は、${w[1]}`); }
      return out.slice(0, 1).map(o => ({ key: o.key, head: '', mean: o.text }));
    }
    // split at 。 outside quotes
    function inSplit(line) {
      const out = []; let cur = '', depth = 0;
      for (const ch of String(line)) { cur += ch; if (ch === '「') depth++; else if (ch === '」') depth = Math.max(0, depth - 1); else if (ch === '。' && !depth) { out.push(cur); cur = ''; } }
      if (cur) out.push(cur);
      return out;
    }
    // After each cited sentence that has no reading, add the meaning of its findings (two per sentence, six per need).
    function inInterpretLines(lines, cp, needId) {
      const ctx = inContext(cp);
      let budget = 6;
      const out = lines.slice();
      for (let k = 0; k < out.length && budget > 0; k++) {
        const parts = inSplit(out[k]);
        let changed = false;
        for (let n = 0; n < parts.length && budget > 0; n++) {
          const x = parts[n];
          if (!/[SO]-\d+/.test(x) || IN_INTERP.test(x) || /から、|より、|ことから/.test(x) || IN_FRAME.test(x.trim())) continue;
          const nxt = parts[n + 1] || '';
          if (IN_INTERP.test(nxt) && /^(?:これらを合わせると|このことから|これは|そのため)/.test(nxt.trim())) continue; // already read just after
          const said = out.join('\n');
          let rs = inReadings(x, ctx).filter(r => r.mean && !(IN_SAID[r.key] && IN_SAID[r.key].test(said))).slice(0, 2);
          if (!rs.length) rs = inOtherReadings(x, needId, said);
          if (!rs.length) continue;
          budget -= rs.length;
          parts[n] = x + rs.map(inSentence).join('');
          changed = true;
          out[k] = parts.join('');
        }
        if (changed) out[k] = parts.join('');
      }
      return out;
    }

if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, { IN_RULES, inReadings, inContext, inInterpretLines });
