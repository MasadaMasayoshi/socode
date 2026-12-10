// 問題の推論 → 理論的裏付け → 患者固有の原因分析 を、症状ごとの知識表から共通の手順で行う。
// 一般的な知識（定義・病態・典型的な原因）は、患者に実際に起きた事実とは分けて扱う。
// 記録にない原因（水分摂取不足など）は作らず、「記録がない」「可能性がある」と書く。
    (window.APP_FILE_VERSIONS = window.APP_FILE_VERSIONS || {})['20'] = 'v.338'; // Version stamp (scripts/stamp-version.js)

    // v.265: a cause/finding/info entry with `ctx` applies only when the record's own context fits (e.g. dislocation only for hip/joint-replacement or fracture cases).
    const CR_CTX_ORTHO = /股関節|人工骨頭|人工関節|人工膝|THA|BHA|TKA|大腿骨|骨折|脱臼|免荷|(?:股|膝)[^。]{0,6}荷重制限|下肢の手術/;
    const CR_CTX_FRAIL = /(?:[7-9]\d)\s*歳|高齢|筋力|ふらつ|転倒歴|フレイル|サルコペニア|麻痺|歩行器|杖|要介護|MMT|骨折/;
    const CR_TOPICS = [
      { id: 'bowel', label: '便秘', needs: [3], plan: /便秘|排便|イレウス|腸管|消化管運動/,
        definition: '便が腸内にとどまり、排便の回数や量が減る、または出しにくくなった状態',
        patho: '腸内に便が長くとどまると水分が吸収されて硬くなり、排出しにくくなる。安静・術後・麻酔・オピオイドなどで腸の動きが落ちる、水分や食事の量が減る、腹圧をかけにくいといった要因が重なると起こりやすい。排便がない日数だけでは便秘とは決められず、腹部症状や腸蠕動、排ガスと合わせて判断する',
        triggers: [{ label: '排便がない', re: /排便(?:は|が)?\s*(?:なし|ない|なかった|みられず)|\d+日(?:目)?(?:なし|間.{0,3}なし|排便なし)|便(?:が|は)出(?:ない|ていない)|便秘/, absence: true }],
        findings: [{ label: '腹部の張り・膨満', re: /腹部膨満|お腹が張|おなかが張|腹満|膨満感/ }, { label: '排便時の苦痛・残便感', re: /残便感|いきむ|硬便|兎糞|排便困難/ }],
        causes: [{ label: '安静・活動量の低下', re: /安静|臥床|ベッド上|動けない|動いてない|歩行.{0,4}(?:不可|困難)|離床.{0,4}(?:できず|困難)/ },
          { label: '術後・麻酔による腸蠕動の低下', re: /術後|麻酔|腸蠕動.{0,3}(?:低下|弱|減弱)/ },
          { label: 'オピオイドなどの薬剤', re: /オピオイド|フェンタニル|モルヒネ|オキシコドン|麻薬|トラマドール|抗コリン/ },
          { label: '食事量の低下', re: /(?:食事|摂取|食欲)[^。]{0,8}(?:半分|少な|低下|減|ない)|おなかすかない/ },
          { label: '水分摂取量の低下', re: /水分[^。]{0,8}(?:少な|低下|減|控え|摂れ)/ },
          { label: '床上排泄や人に頼ることへの抵抗', re: /尿器|便器|床上排泄|ポータブル|羞恥|恥ずかし|遠慮|頼れ/ }],
        counter: [{ label: '排ガスがある', re: /排ガス(?:は)?\s*(?:あり|有|認め)/, bearing: '腸管の通過は保たれていると考えられる' }, { label: '腸蠕動がある', re: /腸蠕動(?:は)?\s*(?:あり|聴取|良好|正常)/, bearing: '腸の動きは保たれていると考えられる' }],
        info: [{ label: '入院前の排便習慣', re: /普段|排便習慣|便通|毎日.{0,3}排便|\d回\/(?:日|週)/ }, { label: '便の性状', re: /硬便|軟便|普通便|兎糞|性状|ブリストル/ }, { label: '腸蠕動音', re: /腸蠕動|腸音/ }, { label: '排ガスの有無', re: /排ガス/ }, { label: '水分摂取量', re: /水分[^。]{0,6}(?:\d|量)|飲水|輸液/ }, { label: '下剤・整腸薬の使用', re: /下剤|酸化マグネシウム|センノシド|ラキソ|緩下|整腸/ }],
        note: '排便がない日数だけで、便秘やイレウスとは判断しない。' },
      { id: 'pain', label: '疼痛', needs: [4], plan: /疼痛|痛み/,
        definition: '組織の損傷やその刺激によって生じる、不快な感覚や情動の体験',
        patho: '手術や外傷で組織が傷つくと発痛物質が放出されて痛みが生じ、動かす・体位を変えるなどの刺激で強まりやすい。痛みは動作の拒否、睡眠や食欲の低下、不安の増強につながり、回復に必要な離床を妨げる',
        triggers: [{ label: '痛みの訴え', re: /痛(?:い|み|くて)|疼痛|NRS|ペインスケール|苦痛表情/ }],
        findings: [{ label: '痛みの強さの数値化', re: /NRS\s*\d|ペインスケール\s*[「]?\d|VAS/ }, { label: '動作による増強', re: /動(?:く|かす|き始め|かし始め)[^。]{0,8}痛|体位変換時|荷重[^。]{0,6}痛/ }],
        causes: [{ label: '手術による組織損傷', re: /術後|手術|創部|骨折/ }, { label: '体動・体位変換の刺激', re: /動(?:く|かす)|体位変換|荷重|移乗|リハ/ }, { label: '痛みへの不安・恐怖', re: /怖|不安|こわ|ずれ/ }],
        counter: [{ label: '鎮痛薬で緩和している', re: /鎮痛[^。]{0,8}(?:効|軽減|落ち着)|痛み[^。]{0,6}(?:軽減|落ち着|改善)/, bearing: '痛みは薬で調整できている部分がある' }],
        info: [{ label: '痛みの部位・性質', re: /部位|ズキ|鈍痛|創部痛|右.{0,4}痛/ }, { label: '鎮痛薬の使用と効果', re: /鎮痛|ロキソ|アセリオ|カロナール|レペタン|坐薬/ }, { label: '安静時と動作時の違い', re: /安静時|体位変換時|動作時|体動時/ }],
        note: '痛みの訴えは主観であり、数値・表情・行動と合わせて判断する。' },
      { id: 'nutrition', label: '栄養摂取量の不足', needs: [2], plan: /栄養|摂取|食事/,
        definition: '体が必要とする量の食事・水分を摂れていない状態',
        patho: '食事量が必要量を下回る状態が続くと、体内に蓄えられたエネルギーやたんぱく質が使われ、創傷治癒や筋力の回復が遅れる。ただし食事量が一時的に減っただけでは低栄養とは言えず、期間・体重・検査値を合わせて見る',
        triggers: [{ label: '食事量が少ない', re: /(?:主食|副食|全体|朝食|昼食|夕食)[^。、]{0,4}[0-7]割|(?:食事|摂取|食欲)[^。「」]{0,10}(?:半分|少な|低下|減|(?<!物足り|足り|変わら|問題)ない)|おなかすかない|残(?:す|した|食)/ }],
        findings: [{ label: '体重の減少', re: /体重[^。]{0,8}(?:減|低下)/ }, { label: '嚥下・むせ', re: /むせ|嚥下[^。]{0,4}(?:困難|障害|低下)/ }],
        causes: [{ label: '活動量が少なく食欲が出ない', re: /動いてない|おなかすかない|安静/ }, { label: '痛みによる食欲低下', re: /痛[^。]{0,10}食|食[^。]{0,10}痛/ }, { label: '悪心・嘔吐', re: /悪心|嘔気|嘔吐|吐き気/ }, { label: '食事内容・味が合わない', re: /味[^。]{0,6}(?:が薄い|がしない|が合わ)|おいしくない/ }],
        counter: [{ label: '自力で食事を摂取できる', re: /自力摂取|自分で(?:食べ|摂取)|摂取でき/, bearing: '食べる動作は保たれている' }],
        info: [{ label: '摂取量の経過', re: /\d割|全量|半分|摂取量/ }, { label: '体重・BMI', re: /体重|BMI/ }, { label: '嚥下の状態', re: /嚥下|むせ/ }, { label: '入院前の食習慣', re: /食習慣|普段|偏食|1日\d食/ }],
        note: '食事量の低下だけで低栄養とは判断せず、検査値（Albなど）単独でも判断しない。' },
      { id: 'sleep', label: '睡眠の障害', needs: [5], plan: /睡眠/,
        definition: '十分な休息が得られる睡眠がとれていない状態',
        patho: '痛み・不安・環境の変化（音や明るさ、処置）などで入眠や睡眠の維持が妨げられると、回復や痛みの感じ方、日中の活動にも影響する',
        triggers: [{ label: '眠れない', re: /眠れ(?:ない|なかった|ず)|不眠|睡眠[^。]{0,6}(?:不足|とれ(?:ない|ず))/ }],
        findings: [{ label: '夜間の覚醒', re: /夜間[^。]{0,6}(?:覚醒|目が覚め)|中途覚醒/ }],
        causes: [{ label: '痛み', re: /痛[^。]{0,8}眠|眠[^。]{0,8}痛|痛みのため/ }, { label: '不安', re: /不安|心配/ }, { label: '環境の変化', re: /環境|音|明る|ライン|ドレーン|夜間.{0,4}処置/ }],
        counter: [{ label: '眠れている', re: /(?:よく|ぐっすり|十分)?眠れた|(?:よく|ぐっすり|十分)眠れ|睡眠(?:は)?(?:良好|とれ)/, bearing: '睡眠は確保できている' }],
        info: [{ label: '入院前の睡眠習慣', re: /就寝|睡眠時間|睡眠薬/ }, { label: '日中の様子', re: /日中|傾眠|昼寝/ }],
        note: '前日に眠れなくても、最新の記録で眠れていれば現在は改善している。' },
      { id: 'mobility', label: '移動・活動の制限', needs: [4], plan: /可動|移動/,
        definition: '体位を変える、移乗する、歩くといった動作を自分の力で安全に行うことが制限された状態',
        patho: '骨折・手術・痛み・治療上の安静などで動かせる範囲に制限が生じ、痛みや不安が重なると動く機会が減る。動かない状態が続くと筋力低下や関節拘縮、血栓などの合併症が起こりやすい',
        triggers: [{ label: '動作の制限や介助の必要性', re: /介助|見守り|動けない|制限|禁止|免荷|安静|中止|不可/ }],
        findings: [{ label: '移乗・歩行の実施', re: /移乗|歩行訓練|端坐位|車いす|車椅子/ }],
        causes: [{ label: '痛み', re: /動[^。]{0,8}痛|痛[^。]{0,8}動|疼痛/ }, { label: '動くことへの不安・転倒への不安', re: /(?:動|歩|立)[^。]{0,8}(?:不安|怖)|(?:不安|怖)[^。]{0,8}(?:動|歩|立)|転倒|ずれ|脱臼/ }, { label: '脱臼への不安', re: /ずれ|脱臼/, ctx: CR_CTX_ORTHO }, { label: '治療による制限', re: /股関節|屈曲禁止|荷重|牽引|固定|安静/ }, { label: '入院前からの筋力・バランスの低下', re: /筋力(?:の)?(?:低下|が弱|が落ち)|ふらつ|(?:立位|歩行|姿勢)バランス|バランス(?:不良|低下|が悪|が不安定)|MMT/, ctx: CR_CTX_FRAIL }],
        counter: [{ label: '自力で動作ができる', re: /自力で|自分で[^。]{0,6}(?:動|移|立)|ひとりで/, bearing: '自分で行える動作を足がかりに離床を進められる' }],
        info: [{ label: '入院前のADL', re: /ADL|自立|入院前/ }, { label: '筋力（MMT）', re: /MMT|筋力/, ctx: CR_CTX_FRAIL }, { label: '退院後の住環境', re: /階段|2階|段差|住居|布団/ }],
        note: '動作の改善は、動作そのものの記録で確かめ、他の側面の改善とは分けて見る。' },
      // Scope: need 14 in any phase. A question or 「わからない」 about daily life, movement or drugs shows a knowledge gap; it is
      // expected before teaching, so the problem is the gap itself plus readiness to learn, never a lack of will.
      { id: 'knowledge', label: '療養生活に関する知識の不足', needs: [14], plan: /知識|指導|理解|学習/,
        definition: '回復や退院後の生活に必要な知識・技術を、まだ十分に持てていない状態',
        patho: '病気や治療、退院後の生活に必要な知識や技術が十分でないと、不安や自己管理のつまずきにつながる。説明や練習を重ねることで、自分で判断して行動できるようになる',
        triggers: [{ label: '知りたいこと・わからないことの表明', re: /わから(?:ない|ず)|教えて|知りたい|どうすれば|気を付け(?:ないと|る)[^。]{0,8}(?:か|わから)/ }, { label: '覚えることへの負担の表明', re: /頭に入らない|覚えられな|覚えきれ|覚えることが多/ }],
        findings: [{ label: '治療や生活についての質問', re: /いいの[?？]|大丈夫なの[?？]|しないかしら|ですか[?？]|でしょうか|のかな/ }],
        causes: [{ label: '初めての入院・治療', re: /初めて/ }, { label: '鎮痛薬の使い方の思い込み', re: /我慢できなくなってから|痛み止め[^。]{0,10}我慢/, ctx: /術後|手術|疼痛|鎮痛|痛み止め/ }, { label: '生活上の注意の指導が未実施', re: /指導を行う予定|今後指導|(?:説明|指導)(?:は)?(?:未|まだ)/ }, { label: '脱臼・転倒への不安', re: /ずれ|脱臼|転倒/, ctx: CR_CTX_ORTHO }, { label: '低血糖や退院後の生活への不安', re: /低血糖[^。]{0,8}(?:怖|不安|心配)|(?:怖|不安|心配)[^。]{0,12}(?:家|退院|仕事)/ }],
        counter: [{ label: '理解力が保たれている', re: /理解(?:力)?(?:あり|良好)|理解している|理解できている/, bearing: '説明を受け止めて活かす力がある' }],
        info: [{ label: '理解力', re: /理解/ }, { label: '退院後の生活環境', re: /階段|2階|布団|一人暮らし|独居|住居|家の中/ }, { label: '学習への意欲', re: /頑張|教えて|知りたい|よくなって帰りたい/ }],
        note: '知識の不足は、意欲や意思の弱さとは区別する。説明を受ける前の不足は当然であり、本人の関心と理解力を手がかりに指導の時期と内容を決める。' },
      // Scope: self-care of cleanliness/dressing after surgery or fracture (needs 6 and 8); the cause is read from the record, not assumed.
      { id: 'selfcare', label: 'セルフケア不足（清潔・更衣）', needs: [6, 8], plan: /清潔|更衣|入浴|清拭|セルフケア/,
        definition: '入浴・清拭・更衣などの動作を、必要な水準まで自分で行えない状態',
        patho: '動作の制限や痛み、ライン類があると、体を動かして洗う・着替える動作が難しくなり、清潔の保持を介助に頼ることになる',
        triggers: [{ label: '清潔・更衣への介助', re: /清拭|陰部洗浄|全介助|入浴(?:不可|できない|禁止)|更衣[^。]{0,6}介助|介助[^。]{0,6}更衣/ }, { label: '体が清潔に保てないことによる不快感', re: /べたつき|べたべた|気持ち(?:が)?悪|お風呂に入りたい/ }],
        findings: [{ label: '清拭・更衣の実施', re: /清拭|更衣|陰部洗浄|洗髪/ }],
        causes: [{ label: '痛み', re: /疼痛|痛[^。]{0,8}(?:動|増強)|動[^。]{0,8}痛/ }, { label: '動作の制限', re: /屈曲禁止|荷重|安静|牽引|固定|ベッド上|禁止/ }, { label: 'ラインやドレーン', re: /ドレーン|SBチューブ|カテーテル|ルート|点滴/ }, { label: '脱臼や転倒への不安', re: /怖|不安|ずれ|脱臼/, ctx: /人工骨頭|人工関節|脱臼|股関節|大腿骨/ }, { label: '動くことへの不安', re: /怖|不安/, ctx: /^(?![\s\S]*(?:人工骨頭|人工関節|脱臼|股関節|大腿骨))/ }],
        counter: [{ label: '一部は自分で行える', re: /自分で[^。]{0,8}(?:洗|拭|着替|更衣|歯磨)|洗面[^。]{0,6}自立|歯磨き[^。]{0,6}(?:自立|自分)/, bearing: '行える動作が残っている' }],
        info: [{ label: '入院前の清潔習慣', re: /入浴|洗髪|歯磨き|きれい好き/ }, { label: '皮膚の状態', re: /皮膚|発赤|掻痒|湿疹/ }, { label: '本人の希望', re: /お風呂に入りたい|さっぱり|気持ち(?:が)?悪/ }],
        note: '清潔の保持（皮膚の状態）と、清潔動作を自分で行える度合いは分けて評価する。入院前の自立は、術後の自立を意味しない。' },
      // v.311: 看護計画に挙がる問題ごとに、推論の型（定義・病態・この患者に当てはまる要因・反証・不足情報）を持つ。
      // risk: リスク状態（危険因子から「おそれ」を推論する）。needsPlan: 看護計画にその問題があるときだけ使う（新しい問題は作らない）。
      // info の why は「その情報で何を判断できるか」、lv は重要度（高＝判定・問題の判断に要る／中＝原因や個別性を深める）。
      { id: 'anxiety', label: '不安', needsPlan: true, needs: [10], plan: /^不安(?!定)|[^族の]不安(?!定)/,
        definition: '漠然とした脅威を感じ、落ち着かない・心配が続くといった情緒の状態',
        patho: '病気や治療の見通しが立たない、痛みや動けなさが続く、生活や役割が変わるといったことが重なると、先のことへの心配が強まる。不安が強いと眠りや食欲、治療への取り組みにも影響する',
        triggers: [{ label: '不安・心配の訴え', re: /不安|心配|怖い|こわい|恐怖|どうなる(?:の|ん)/ }],
        findings: [{ label: '落ち着かない様子・表情', re: /落ち着かな|表情(?:が)?(?:硬|暗|険し)|そわそわ|涙|泣/ }, { label: '眠れない', re: /眠れ(?:ない|なかった|ず)/ }],
        causes: [{ label: '手術や治療への心配', re: /手術[^。]{0,10}(?:不安|心配|怖)|(?:不安|心配|怖)[^。]{0,10}手術|合併症/ }, { label: '痛み', re: /疼痛|痛[みいく]/ }, { label: '先の生活の見通しが立たないこと', re: /退院後|家に帰|仕事|生活が|これから|今後/ }, { label: '初めての経験であること', re: /初めて/ }],
        counter: [{ label: '安心を示す言葉', re: /安心した|ほっとした|大丈夫(?:そう|になった)|気持ちが楽/, bearing: '不安は和らいでいると考えられる' }],
        info: [{ label: '何が不安なのか（不安の対象）', re: /(?:が|について)[^。]{0,8}(?:不安|心配)/, why: '援助で取り除ける不安かどうか', lv: '高' }, { label: '家族やまわりの支え', re: /家族|妻|夫|娘|息子|面会/, why: '不安を和らげる支えがあるか', lv: '中' }] },
      { id: 'infection', label: '感染', risk: true, needsPlan: true, needs: [9], plan: /感染/,
        definition: '病原体が体内に入り込んで増え、発熱や炎症を起こすこと',
        patho: '手術の傷やカテーテルなど皮膚の守りが破れた所があると病原体が入りやすく、高齢・低栄養・高血糖・免疫を抑える薬などで体の抵抗力が落ちていると、感染が起こりやすい',
        causes: [{ label: '手術の傷', re: /術後|創部|手術/ }, { label: '体に入っている管（点滴・尿道カテーテル・ドレーン）', re: /点滴|ルート|カテーテル|バルーン|ドレーン|CV/ }, { label: '高齢', re: /(?<!(?:夫|妻|息子|娘|長女|長男|次女|次男|母|父|孫|兄|姉|弟|妹|家族)[^。、\n]{0,3})(?:[7-9]\d)\s*歳|(?<!夫|妻)高齢/ }, { label: '栄養状態の低下', re: /Alb\s*[0-2]\.|Alb\s*3\.[0-4]|低栄養|アルブミン[^。]{0,6}低/ }, { label: '高血糖・糖尿病', re: /糖尿病|HbA1c|血糖[^。]{0,6}(?:高|2\d\d|3\d\d)/ }, { label: '免疫を抑える治療', re: /ステロイド|免疫抑制|抗がん剤|化学療法/ }],
        counter: [{ label: '発熱や炎症の所見がない', re: /発熱(?:は)?(?:なし|ない|認めず)|発赤(?:は)?(?:なし|ない)|感染徴候(?:は)?(?:なし|ない)/, bearing: '現時点で感染の徴候はないと考えられる' }],
        info: [{ label: '体温の推移', re: /体温|℃|発熱|熱/, why: '感染が起きていないか', lv: '高' }, { label: '傷や刺入部の状態（発赤・腫れ・熱感）', re: /創部|刺入部|発赤|腫脹|熱感/, why: '局所の感染の徴候があるか', lv: '高' }, { label: 'WBC・CRP', re: /WBC|CRP|白血球/, why: '体の炎症の程度', lv: '中' }] },
      { id: 'fall', label: '転倒・転落', risk: true, needsPlan: true, needs: [9], plan: /転倒|転落/,
        definition: '自分の意思に反して、床や低い所に倒れたり落ちたりすること',
        patho: '筋力やバランスの低下、ふらつき、痛み、薬による眠気や血圧の低下、慣れない病室の環境、夜間の排泄などが重なると、立ち上がりや歩行の途中で転倒しやすくなる。高齢者では骨折などの重い外傷につながる',
        causes: [{ label: '高齢', re: /(?<!(?:夫|妻|息子|娘|長女|長男|次女|次男|母|父|孫|兄|姉|弟|妹|家族)[^。、\n]{0,3})(?:[7-9]\d)\s*歳|(?<!夫|妻)高齢/ }, { label: 'ふらつき・バランスの低下', re: /ふらつ|バランス|すくみ|小刻み|突進/ }, { label: '筋力の低下', re: /筋力[^。]{0,6}低下|MMT\s*[0-3]|動作緩慢|筋固縮/ }, { label: '転倒したことがある', re: /転倒/ }, { label: '歩行補助具の使用', re: /杖|歩行器|車椅子|車いす/ }, { label: '夜間の排泄', re: /夜間[^。]{0,8}(?:トイレ|排尿|尿意)|夜間頻尿/ }, { label: '眠気やふらつきが出る薬', re: /睡眠薬|眠剤|降圧|利尿|オピオイド|抗パーキンソン|レボドパ/ }, { label: '起立時の血圧低下', re: /起立性低血圧|起立時[^。]{0,8}(?:低下|ふらつ)/ }],
        counter: [{ label: '安定して歩ける', re: /歩行(?:は)?(?:安定|自立)|ふらつき(?:は)?(?:なし|ない)/, bearing: '移動は安定していると考えられる' }],
        info: [{ label: '住まいの環境（段差・手すり・寝具）', re: /段差|手すり|階段|ベッド|布団|住宅|自宅[^。]{0,6}(?:環境|構造)/, why: '退院後も安全に移動できるか', lv: '高' }, { label: '家族の支援', re: /家族|妻|夫|娘|息子|同居|独居|一人暮らし/, why: '見守りや手助けが得られるか', lv: '中' }, { label: '夜間のトイレの回数', re: /夜間[^。]{0,8}(?:トイレ|排尿)|夜間頻尿/, why: '夜間の転倒の危険がどれくらいあるか', lv: '中' }] },
      { id: 'resp', label: '呼吸器合併症', risk: true, needsPlan: true, needs: [1], plan: /呼吸器合併症/,
        definition: '手術や麻酔の後に起こる、無気肺や肺炎などの呼吸器の合併症',
        patho: '全身麻酔や手術の傷の痛みで深い呼吸や咳がしにくくなると、痰がたまって肺の一部がふくらまなくなり（無気肺）、肺炎につながる。喫煙歴や高齢、肺の病気があると起こりやすい',
        causes: [{ label: '全身麻酔での手術', re: /全身麻酔|(?<!不)全麻(?![痺酔])|手術/ }, { label: '傷の痛みで深呼吸や咳がしにくいこと', re: /痛[^。]{0,10}(?:咳|深呼吸|呼吸)|(?:咳|深呼吸)[^。]{0,10}痛/ }, { label: '喫煙歴', re: /喫煙|タバコ|たばこ|本\/日/ }, { label: '痰が出しにくいこと', re: /痰[^。]{0,8}(?:多|出しにく|喀出困難|絡)/ }, { label: '高齢', re: /(?<!(?:夫|妻|息子|娘|長女|長男|次女|次男|母|父|孫|兄|姉|弟|妹|家族)[^。、\n]{0,3})(?:[7-9]\d)\s*歳|(?<!夫|妻)高齢/ }, { label: '離床の遅れ', re: /ベッド上|床上|安静/ }],
        counter: [{ label: '呼吸音や酸素化が保たれている', re: /呼吸音(?:は)?(?:清|良好)|SpO2\s*9[5-9]/, bearing: '今のところ酸素化は保たれていると考えられる' }],
        info: [{ label: '呼吸音・痰の性状', re: /呼吸音|ラ音|痰/, why: '痰がたまっていないか', lv: '高' }, { label: '術前の呼吸機能', re: /呼吸機能|肺活量|%VC|FEV/, why: 'もともとの呼吸の予備力', lv: '中' }] },
      { id: 'vte', label: '深部静脈血栓症', risk: true, needsPlan: true, needs: [4], plan: /血栓|塞栓/,
        definition: '足などの深い所の静脈に血の塊（血栓）ができること',
        patho: '安静で足の筋肉が動かないと血液が滞り、手術や骨折の傷で血液が固まりやすくなる。できた血栓が肺に流れると肺塞栓症という命にかかわる状態になる',
        causes: [{ label: '安静・活動量の低下', re: /安静|臥床|ベッド上|床上/ }, { label: '手術・骨折', re: /術後|手術|骨折/ }, { label: '高齢', re: /(?<!(?:夫|妻|息子|娘|長女|長男|次女|次男|母|父|孫|兄|姉|弟|妹|家族)[^。、\n]{0,3})(?:[7-9]\d)\s*歳|(?<!夫|妻)高齢/ }, { label: 'Dダイマーの上昇', re: /ダイマー[^。]{0,8}(?:高|上昇|\d{1,2}(?:\.\d)?\s*μ)/ }, { label: '肥満', re: /肥満|BMI\s*(?:2[5-9]|3\d)/ }],
        counter: [{ label: '下肢の腫れや痛みがない', re: /(?:腫脹|浮腫|左右差|ホーマンズ)[^。]{0,6}(?:なし|ない|認めず|陰性)|足背動脈[^。]{0,6}(?:触知良好|良好)/, bearing: '現時点で血栓を疑う所見はないと考えられる' }],
        info: [{ label: '下肢の腫れ・痛み・左右差', re: /下肢|下腿|腫脹|左右差|ホーマンズ/, why: '血栓ができていないか', lv: '高' }, { label: '予防の実施（弾性ストッキング・足の運動）', re: /弾性|フットポンプ|足関節(?:の)?運動|底背屈/, why: '予防が行えているか', lv: '中' }] },
      { id: 'disuse', label: '廃用症候群', risk: true, needsPlan: true, needs: [4], plan: /廃用/,
        definition: '体を動かさない状態が続くことで、筋力・関節・心肺などの働きが衰えること',
        patho: '安静が続くと筋力は短い期間で落ち、関節が硬くなり、立ったときの血圧の調整も弱まる。高齢者では回復に時間がかかり、元の生活に戻りにくくなる',
        causes: [{ label: '安静・活動量の低下', re: /安静|臥床|ベッド上|床上|動けない/ }, { label: '高齢', re: /(?<!(?:夫|妻|息子|娘|長女|長男|次女|次男|母|父|孫|兄|姉|弟|妹|家族)[^。、\n]{0,3})(?:[7-9]\d)\s*歳|(?<!夫|妻)高齢/ }, { label: '痛みで動くのを控えていること', re: /痛[^。]{0,8}(?:動|歩)|動[^。]{0,8}痛/ }, { label: '動作の制限（免荷・安静度）', re: /免荷|荷重制限|安静度|禁止/ }],
        counter: [{ label: '離床が進んでいる', re: /離床[^。]{0,6}(?:進|拡大)|歩行[^。]{0,8}(?:\d+\s*m|自立|拡大)/, bearing: '活動の範囲は広がりつつあると考えられる' }],
        info: [{ label: '筋力（MMT）', re: /MMT|筋力/, why: '筋力がどれくらい落ちているか', lv: '高' }, { label: '入院前の活動量・ADL', re: /入院前|ADL|自立/, why: 'どこまでの回復を目標にするか', lv: '中' }] },
      { id: 'activity', label: '活動耐性の低下', needsPlan: true, needs: [4], plan: /活動耐性/,
        definition: '必要な日常の活動を行うための体力や心肺の余力が足りない状態',
        patho: '心臓や肺の働きが落ちていたり貧血があったりすると、動いたときに必要な酸素を体に送れず、息切れや疲れ、SpO2の低下が起こる',
        triggers: [{ label: '動いたときの息切れ・疲れ', re: /(?:動|歩|労作|清拭|更衣|トイレ)[^。]{0,12}(?:息切れ|息が上が|疲れ|しんど|呼吸困難)|労作時[^。]{0,6}(?:息切れ|呼吸困難)/ }],
        findings: [{ label: '動いたときのSpO2の低下', re: /(?:歩行|動|労作|清拭)[^。]{0,12}SpO2\s*[89]\d[^。]{0,6}(?:まで)?低下|SpO2[^。]{0,8}低下/ }, { label: '息切れの程度の数値化', re: /Borg|NYHA/ }],
        causes: [{ label: '心臓の働きの低下', re: /心不全|心機能|EF\s*\d|NYHA/ }, { label: '肺の病気', re: /COPD|肺気腫|間質性|肺炎/ }, { label: '貧血', re: /貧血|Hb\s*[5-9]\.|Hb\s*1[0-1]\./ }, { label: '安静が続いたことによる体力の低下', re: /安静|臥床|ベッド上/ }],
        counter: [{ label: '休むと回復する', re: /(?:休|安静)[^。]{0,10}(?:回復|戻る|改善)|\d+分で回復/, bearing: '活動の後に回復する力は保たれていると考えられる' }],
        info: [{ label: '動いたときのSpO2と休んだ後の回復', re: /(?:歩行|動|労作)[^。]{0,12}SpO2|回復/, why: '安全に活動範囲を広げられるか', lv: '高' }, { label: '入院前の活動量', re: /入院前|ADL|自立/, why: 'どこまでの活動を目標にするか', lv: '中' }] },
      { id: 'bleed', label: '出血', risk: true, needsPlan: true, needs: [9], plan: /出血/,
        definition: '血管の外に血液が出ること',
        patho: '手術の直後や、血を固まりにくくする薬を使っているとき、血小板が少ないときには出血しやすく、多く失われると血圧の低下や貧血につながる',
        causes: [{ label: '手術の直後であること', re: /術後|手術当日|帰室/ }, { label: '血を固まりにくくする薬', re: /抗凝固|抗血小板|ワーファリン|ワルファリン|ヘパリン|バイアスピリン|アスピリン|DOAC|エリキュース|イグザレルト/ }, { label: '血小板の減少', re: /血小板[^。]{0,6}(?:減|低)|PLT\s*[0-9](?:\.\d)?万/ }],
        counter: [{ label: '出血の徴候がない', re: /出血(?:は)?(?:なし|ない|認めず)|血性[^。]{0,6}(?:なし|減少)/, bearing: '現時点で出血の徴候はないと考えられる' }],
        info: [{ label: 'Hbの推移', re: /Hb|ヘモグロビン/, why: '出血が続いていないか', lv: '高' }, { label: '血圧・脈拍の推移', re: /血圧|BP|脈拍|HR/, why: '出血による循環の変化がないか', lv: '高' }] },
      { id: 'fluidLoss', label: '体液量の不足', needsPlan: true, needs: [2], plan: /体液量不足/,
        definition: '体に必要な水分が足りなくなった状態（脱水）',
        patho: '飲める量が減る、嘔吐・下痢・発熱・出血などで水分が失われると、尿量が減り、口が渇き、血圧が下がって、腎臓の働きにも影響する',
        triggers: [{ label: '水分摂取の不足・水分の喪失', re: /水分[^。]{0,8}(?:少な|摂れ|不足|控え)|嘔吐|下痢|脱水/ }],
        findings: [{ label: '尿量の減少', re: /尿量[^。]{0,8}(?:減|少)|乏尿/ }, { label: '口渇・皮膚の乾燥', re: /口渇|口が渇|乾燥|ツルゴール/ }, { label: 'BUN・Crの上昇', re: /BUN|Cr\s*\d/ }],
        causes: [{ label: '食事や水分が摂れていないこと', re: /(?:食事|水分|飲水)[^。]{0,8}(?:摂れ|少な|不十分|控え)/ }, { label: '嘔吐・下痢', re: /嘔吐|下痢/ }, { label: '発熱', re: /発熱|3[89]\.\d/ }, { label: '利尿薬', re: /利尿|フロセミド|ラシックス/ }],
        counter: [{ label: '水分が摂れている', re: /水分[^。]{0,8}(?:摂れ|1,?[0-9]{3}\s*mL)/, bearing: '水分の摂取は保たれていると考えられる' }],
        info: [{ label: '水分の摂取量と尿量', re: /水分|飲水|尿量/, why: '体に入る水分と出る水分のつり合い', lv: '高' }] },
      { id: 'fluidOver', label: '体液量の過剰', needsPlan: true, needs: [2], plan: /体液量過剰/,
        definition: '体に水分がたまりすぎた状態',
        patho: '心臓や腎臓の働きが落ちると、水分や塩分を体の外に出しきれずにたまり、むくみや体重の増加、肺に水がたまることによる息切れが起こる',
        triggers: [{ label: 'むくみ・体重の増加', re: /浮腫|むくみ|体重[^。]{0,10}(?:増|kg増)/ }],
        findings: [{ label: '息切れ・起座呼吸', re: /起座呼吸|横になると[^。]{0,6}息|息切れ|呼吸困難/ }, { label: '胸部X線のうっ血・胸水', re: /うっ血|胸水|CTR/ }],
        causes: [{ label: '心臓の働きの低下', re: /心不全|心機能|EF\s*\d/ }, { label: '腎臓の働きの低下', re: /腎不全|腎機能|CKD|透析/ }, { label: '塩分や水分の摂りすぎ', re: /塩分|漬物|味の濃|水分[^。]{0,6}(?:多|摂りすぎ)/ }],
        counter: [{ label: 'むくみや体重が減ってきている', re: /浮腫[^。]{0,6}(?:軽減|改善|\(±\))|体重[^。]{0,8}減/, bearing: '水分のたまりは改善に向かっていると考えられる' }],
        info: [{ label: '毎日の体重', re: /体重/, why: '水分のたまり具合の変化', lv: '高' }, { label: '水分の摂取量と尿量', re: /水分|飲水|尿量/, why: '水分の出入りのつり合い', lv: '高' }] },
      { id: 'leak', label: '縫合不全', risk: true, needsPlan: true, needs: [3], plan: /縫合不全/,
        definition: '手術でつないだ腸などの縫い目がうまくつながらず、中身が漏れること',
        patho: '縫い目の血流が悪い、栄養状態が悪い、糖尿病やステロイドの使用があると、つないだ所が治りにくく、術後数日たってから腹痛や発熱、排液の性状の変化として現れる',
        causes: [{ label: '腸をつなぐ手術', re: /吻合|切除術|腸切除|胃切除|結腸|直腸/ }, { label: '栄養状態の低下', re: /Alb\s*[0-2]\.|Alb\s*3\.[0-4]|低栄養/ }, { label: '糖尿病・高血糖', re: /糖尿病|HbA1c|血糖[^。]{0,6}高/ }, { label: '高齢', re: /(?<!(?:夫|妻|息子|娘|長女|長男|次女|次男|母|父|孫|兄|姉|弟|妹|家族)[^。、\n]{0,3})(?:[7-9]\d)\s*歳|(?<!夫|妻)高齢/ }],
        counter: [{ label: '排液の性状に変化がない', re: /排液[^。]{0,10}(?:淡|漿液|性状変化なし|減少)/, bearing: '現時点で縫合不全を疑う所見はないと考えられる' }],
        info: [{ label: 'ドレーン排液の量と性状', re: /排液|ドレーン/, why: '縫い目から漏れていないか', lv: '高' }, { label: '腹痛・発熱', re: /腹痛|発熱|体温/, why: '縫合不全の始まりがないか', lv: '高' }] },
      { id: 'delirium', label: 'せん妄', risk: true, needsPlan: true, needs: [10], plan: /急性混乱|せん妄/,
        definition: '体の病気や薬、環境の変化をきっかけに、短い間に意識が乱れ、注意や判断が保てなくなる状態',
        patho: '高齢、認知症、手術や痛み、眠れないこと、薬、慣れない環境などが重なると起こりやすく、夜に強まることが多い。転倒やルートの自己抜去の原因になる',
        causes: [{ label: '高齢', re: /(?<!(?:夫|妻|息子|娘|長女|長男|次女|次男|母|父|孫|兄|姉|弟|妹|家族)[^。、\n]{0,3})(?:[7-9]\d)\s*歳|(?<!夫|妻)高齢/ }, { label: '認知症・もの忘れ', re: /認知症|もの忘れ|物忘れ|HDS|MMSE/ }, { label: '手術', re: /術後|手術/ }, { label: '眠れないこと', re: /眠れ(?:ない|なかった|ず)|不眠/ }, { label: '入院という環境の変化', re: /入院|個室|ICU/ }, { label: '意識や行動の変化', re: /つじつま|大声|興奮|落ち着かず|ルート[^。]{0,6}(?:抜|触)|見当識/ }],
        counter: [{ label: '受け答えがはっきりしている', re: /見当識(?:は)?(?:良好|保たれ)|会話(?:は)?(?:成立|可能)|意識清明/, bearing: '今のところ意識は保たれていると考えられる' }],
        info: [{ label: '夜間の様子と睡眠', re: /夜間|睡眠|眠/, why: 'せん妄が始まっていないか', lv: '高' }, { label: '入院前の認知機能', re: /認知|もの忘れ|物忘れ|HDS|MMSE/, why: 'もとの状態との違い', lv: '中' }] },
      { id: 'ulcer', label: '褥瘡', risk: true, needsPlan: true, needs: [8], plan: /褥瘡/,
        definition: '体の重みで同じ所が長く圧迫され、皮膚や皮下の組織の血流が途絶えて傷ができること',
        patho: '自分で体の向きを変えられない、やせて骨が出ている、栄養状態が悪い、皮膚が湿っているといった条件が重なると、骨の出た所に褥瘡ができやすい',
        causes: [{ label: '自分で体の向きを変えられないこと', re: /体位変換[^。]{0,8}(?:困難|介助|できない)|寝返り[^。]{0,6}(?:困難|できない)|自力[^。]{0,6}(?:困難|できない)/ }, { label: '栄養状態の低下', re: /Alb\s*[0-2]\.|Alb\s*3\.[0-4]|低栄養|るいそう|やせ/ }, { label: '高齢', re: /(?<!(?:夫|妻|息子|娘|長女|長男|次女|次男|母|父|孫|兄|姉|弟|妹|家族)[^。、\n]{0,3})(?:[7-9]\d)\s*歳|(?<!夫|妻)高齢/ }, { label: '皮膚の湿り（失禁・発汗）', re: /失禁|おむつ|オムツ|発汗/ }],
        counter: [{ label: '皮膚に発赤がない', re: /(?:発赤|皮膚トラブル)(?:は)?(?:なし|ない|みられず|認めず)/, bearing: '現時点で褥瘡はできていないと考えられる' }],
        info: [{ label: '骨の出た所の皮膚の状態', re: /仙骨|踵|発赤|皮膚/, why: '褥瘡ができ始めていないか', lv: '高' }, { label: '褥瘡の危険の評価（ブレーデンスケール）', re: /ブレーデン|Braden|OHスケール/, why: '褥瘡の危険の大きさ', lv: '中' }] },
      { id: 'dislocation', label: '人工骨頭の脱臼', risk: true, needsPlan: true, needs: [4], plan: /脱臼/,
        definition: '人工骨頭が股関節の受け皿から外れること',
        patho: '後方から入る手術では、関節の後ろの組織が治るまでの間（術後3週間ほど）、股関節を深く曲げる・内側にひねる・内側に閉じる動きで脱臼しやすい',
        causes: [{ label: '人工骨頭・人工関節の手術', re: /人工骨頭|人工関節|BHA|THA/ }, { label: '後方からの手術', re: /後方アプローチ|後方進入/ }, { label: '脱臼しやすい動きへの理解が十分でないこと', re: /(?:何に|どう)[^。]{0,10}(?:気を付け|わから)|ずれたり/ }],
        counter: [{ label: '脱臼しやすい肢位を守れている', re: /(?:禁忌肢位|脱臼肢位)[^。]{0,10}(?:守|理解)/, bearing: '指示された肢位は守れていると考えられる' }],
        info: [{ label: '禁止されている肢位の理解', re: /禁忌肢位|脱臼肢位|肢位/, why: '退院後も脱臼を防げるか', lv: '高' }, { label: '家での動作（椅子・トイレ・布団）', re: /椅子|洋式|和式|布団|ベッド/, why: '家の環境で脱臼しやすい動きが避けられるか', lv: '中' }] },
      { id: 'nausea', label: '悪心', needsPlan: true, needs: [2], plan: /悪心|嘔気/,
        definition: '吐きたくなるような不快な感覚',
        patho: '麻酔や医療用麻薬、抗がん剤、腸の動きの低下などが脳の嘔吐中枢を刺激すると悪心が起こり、食事が摂れない原因になる',
        triggers: [{ label: '吐き気の訴え', re: /悪心|嘔気|吐き気|気持ち悪|むかむか|ムカムカ/ }],
        findings: [{ label: '嘔吐', re: /嘔吐|吐いた/ }, { label: '食事が摂れない', re: /(?:食事|摂取)[^。]{0,8}(?:少な|摂れ|半分|[0-4]割)/ }],
        causes: [{ label: '麻酔・手術', re: /術後|麻酔/ }, { label: '医療用麻薬', re: /オピオイド|フェンタニル|モルヒネ|オキシコドン/ }, { label: '抗がん剤', re: /抗がん剤|化学療法/ }],
        counter: [{ label: '吐き気がおさまっている', re: /(?:悪心|嘔気|吐き気)(?:は)?(?:なし|ない|消失|軽減|おさま)/, bearing: '悪心は和らいでいると考えられる' }],
        info: [{ label: '吐き気の出る時間と食事との関係', re: /食後|食前|時間/, why: '原因と対処の時機', lv: '中' }] },
      { id: 'swallow', label: '嚥下障害', needsPlan: true, needs: [2], plan: /嚥下/,
        definition: '食べ物や飲み物を口から胃へ安全に送り込むことが難しい状態',
        patho: '脳や神経の病気、筋力の低下、高齢などで飲み込む動きが弱まると、むせたり食べ物が気管に入ったりして、誤嚥性肺炎につながる',
        triggers: [{ label: 'むせ・飲み込みにくさ', re: /むせ|嚥下[^。]{0,6}(?:困難|障害|遅れ)|飲み込[^。]{0,6}(?:にく|づら)/ }],
        findings: [{ label: '嚥下の評価', re: /嚥下評価|水飲みテスト|RSST|VF|VE/ }, { label: '食形態の調整', re: /とろみ|ミキサー|ゼリー食|嚥下調整/ }],
        causes: [{ label: '神経の病気', re: /パーキンソン|脳梗塞|脳出血|ALS|神経/ }, { label: '高齢', re: /(?<!(?:夫|妻|息子|娘|長女|長男|次女|次男|母|父|孫|兄|姉|弟|妹|家族)[^。、\n]{0,3})(?:[7-9]\d)\s*歳|(?<!夫|妻)高齢/ }, { label: '誤嚥性肺炎の既往', re: /誤嚥性肺炎/ }],
        counter: [{ label: 'むせなく食べられている', re: /むせ(?:は)?(?:なし|ない|みられず)/, bearing: '今の食形態では安全に食べられていると考えられる' }],
        info: [{ label: '食事中のむせと食事の量', re: /むせ|摂取/, why: '今の食形態が合っているか', lv: '高' }] },
      { id: 'glucose', label: '血糖値の乱れ', risk: true, needsPlan: true, needs: [2], plan: /血糖/,
        definition: '血糖値が高すぎたり低すぎたりして、安定しないこと',
        patho: '糖尿病がある人は、手術などのストレス、食事量の変化、ステロイド、インスリンや飲み薬の量と食事の合わなさによって、高血糖にも低血糖にもなりやすい',
        causes: [{ label: '糖尿病', re: /糖尿病|HbA1c/ }, { label: '食事量の変化', re: /(?:食事|摂取)[^。]{0,8}(?:少な|半分|[0-4]割|摂れ)|絶食/ }, { label: '手術などのストレス', re: /術後|手術/ }, { label: 'ステロイド', re: /ステロイド|プレドニン/ }, { label: '血糖を下げる薬', re: /インスリン|メトホルミン|SU薬|DPP|SGLT/ }],
        counter: [{ label: '血糖値が安定している', re: /血糖[^。]{0,8}(?:安定|1[0-7]\d\s*mg)/, bearing: '血糖は保たれていると考えられる' }],
        info: [{ label: '血糖値の推移', re: /血糖|BS/, why: '高血糖や低血糖が起きていないか', lv: '高' }, { label: '低血糖の症状', re: /冷汗|手の震え|動悸|低血糖/, why: '低血糖に本人が気づけるか', lv: '中' }] },
      { id: 'selfmanage', label: '自己管理の難しさ', needsPlan: true, needs: [14], plan: /健康自主管理|自己管理/,
        definition: '病気の治療や悪くしないための生活上の工夫を、日々の生活の中で続けることが難しい状態',
        patho: '治療の必要性の理解が足りない、生活習慣を変える負担が大きい、続けるための支えがないと、食事・内服・体重測定などの自己管理が続かず、病気の悪化や再入院につながる',
        triggers: [{ label: '自己管理が続かない', re: /守れ(?:ない|ていない|ず)|飲み忘れ|自己中断|面倒|続かな/ }],
        findings: [{ label: '指示と違う生活', re: /漬物|間食|塩分[^。]{0,6}(?:多|摂りすぎ)|飲酒/ }],
        causes: [{ label: '治療の必要性の理解が足りないこと', re: /意味が(?:よく)?(?:分から|わから)|必要性[^。]{0,6}(?:理解|わから)/ }, { label: '生活を変える負担', re: /面倒|大変|負担|好きな/ }, { label: '支えてくれる人がいないこと', re: /独居|一人暮らし/ }],
        counter: [{ label: '自分で管理できている', re: /自己管理(?:は)?(?:良好|できている)|自分で[^。]{0,8}(?:管理|測)/, bearing: '自己管理の力は保たれていると考えられる' }],
        info: [{ label: '退院後の生活の様子（誰と暮らし、誰が食事を作るか）', re: /同居|独居|一人暮らし|食事[^。]{0,6}(?:作|準備)/, why: '退院後に続けられる方法を選べるか', lv: '高' }] },
      { id: 'gas', label: '酸素の取り込みの障害', needsPlan: true, needs: [1], plan: /ガス交換|呼吸パターン|気道浄化/,
        definition: '肺で酸素を取り込み二酸化炭素を出す働き、またはそのための呼吸や痰を出す力が十分でない状態',
        patho: '肺に水がたまる、肺の炎症で痰が増える、痛みや筋力の低下で深く息を吸えない・咳ができないと、肺での酸素の取り込みが落ち、SpO2の低下や息苦しさが出る',
        triggers: [{ label: 'SpO2の低下・息苦しさ', re: /SpO2\s*(?:[0-8]\d|9[0-3])(?!\d)|息苦し|呼吸困難|息切れ|起座呼吸/ }],
        findings: [{ label: '酸素投与', re: /酸素\s*\d|O2\s*\d|L\/分|酸素(?:投与|吸入)/ }, { label: '痰・呼吸音の異常', re: /痰|副雑音|ラ音|呼吸音[^。]{0,4}(?:減弱|低下)/ }],
        causes: [{ label: '心臓の働きの低下による肺のうっ血', re: /心不全|うっ血|胸水/ }, { label: '肺の炎症', re: /肺炎|気管支炎|肺[^。]{0,4}炎症/ }, { label: '痰を出しにくいこと', re: /痰[^。]{0,8}(?:出しにく|多|絡|喀出困難)/ }],
        counter: [{ label: '酸素化が改善している', re: /酸素[^。]{0,6}(?:減量|終了|中止)|SpO2[^。]{0,10}9[4-9]/, bearing: '酸素の取り込みは改善に向かっていると考えられる' }],
        info: [{ label: '動いたときのSpO2と休んだ後の回復', re: /(?:歩行|動|労作)[^。]{0,12}SpO2|回復/, why: '安全に活動範囲を広げられるか', lv: '高' }, { label: '呼吸音・痰の性状', re: /呼吸音|ラ音|痰/, why: '痰や肺の水のたまりが残っていないか', lv: '高' }] },
      { id: 'family', label: '家族の不安・負担', needsPlan: true, needs: [10], plan: /家族/,
        definition: '患者の病気や今後の生活の変化により、家族が心配や負担を抱えている状態',
        patho: '介護や通院の付き添いなど、家族の役割や生活が変わる見通しがあると、家族自身の不安や負担が大きくなり、患者の療養を支える力にも影響する',
        triggers: [{ label: '家族の心配の言葉', re: /(?:妻|夫|娘|息子|長女|長男|家族)[^。]{0,20}(?:心配|不安|大変|どうしたら)/ }],
        findings: [{ label: '家族の生活の変化', re: /介護|付き添い|仕事を辞め|通院/ }],
        causes: [{ label: '介護の見通し', re: /介護|退院後/ }, { label: '家族も高齢であること', re: /妻[^。]{0,6}(?:[7-9]\d)\s*歳|老老/ }],
        counter: [{ label: '家族の協力の言葉', re: /協力|手伝|支える/, bearing: '家族の支える意思があると考えられる' }],
        info: [{ label: '家族の健康や生活の状況', re: /家族[^。]{0,8}(?:仕事|健康|生活)|同居/, why: '家族がどこまで支えられるか', lv: '高' }] },
    ];

    function crCards(cp) { return (cp.items || []).filter(i => i && !i.deleted && !i.aiSuggested && i.type !== 'unnecessary' && !i.diseaseGeneral && i.text); }
    function crScan(cards, list, mode) {
      const out = [];
      list.forEach(def => {
        const ids = [];
        cards.forEach(c => String(c.text).normalize('NFKC').split(/[。\n]/).forEach(cl => {
          if (!def.re.test(cl)) return;
          // v.306: 既往・〜歴（「白内障の手術歴がある」）は今の原因・所見として数えない
          if (mode !== 'info' && mode !== 'risk' && !def.absence && (new RegExp(`(?:${def.re.source})[^。、]{0,4}(?:歴|の既往)`).test(cl) || /^\s*(?:既往|既往歴)[:：]/.test(cl))) return;
          let aff = def.absence || mode === 'info' ? true : (typeof cvAffirmed === 'function' ? !!cvAffirmed(def.re, cl) : true);
          // v.290: 注意機構の否定の読み（「痛みの訴えはなし(NRS 0)」「痛くないから」）でも確かめる。その語の概念が否定されていれば、ある所見として数えない
          if (aff && mode !== 'info' && !def.absence && typeof ctxFact === 'function') {
            const m = cl.match(def.re); const k = m ? [...ctxFact(m[0]).concepts] : [];
            const f = k.length ? ctxFact(cl) : null;
            if (f && k.every(x => !f.abnormal.has(x) && (f.negated.has(x) || /NRS\s*[:：]?\s*0(?![.\d])/.test(cl)))) aff = false;
          }
          if (mode === 'contra') { if (aff) ids.push(c.id); }
          else if (mode === 'neg') { if (!aff) ids.push(c.id); }
          else if (aff) ids.push(c.id);
        }));
        if (ids.length) out.push({ label: def.label, bearing: def.bearing, ids: [...new Set(ids)].slice(0, 3) });
      });
      return out;
    }
    // 1つのテーマについて、記録に基づく推論の結果を返す（創作はしない）
    function crAnalyzeTopic(cp, topic0) {
      // Pre-admission records are the baseline: they inform what is missing, but are not signs of the present problem.
      const all = crCards(cp);
      const ctxText = all.map(c => String(c.text || '')).join('\n').normalize('NFKC');
      // v.307: 記録にドレーンがないときは「ラインやドレーン」を「点滴などのライン」と呼ぶ（記録にない器具の名前を出さない）
      const noDrain = !/ドレーン/.test(ctxText);
      const fit = list => (list || []).filter(x => !x.ctx || x.ctx.test(ctxText)).map(x => (noDrain && /ドレーン/.test(x.label) ? { ...x, label: x.label.replace(/ラインやドレーン|ライン・ドレーン/, '点滴などのライン').replace(/(?:・|や)?ドレーン/, '') } : x));
      const topic = { ...topic0, triggers: fit(topic0.triggers), findings: fit(topic0.findings), causes: fit(topic0.causes), counter: fit(topic0.counter), info: fit(topic0.info) }; const cur = all.filter(c => String(c.timestamp || '').trim() && !/^入院前/.test(String(c.timestamp))); const cards = cur.length ? cur : all.filter(c => !/^入院前/.test(String(c.timestamp || '')));
      const trig = crScan(cards, topic.triggers, 'pos');
      const finds = crScan(cards, topic.findings, 'pos');
      // v.311: リスク状態の危険因子は、入院前の記録や「〜歴」（喫煙歴・転倒歴）も含めて数える
      const supported = topic0.risk ? crScan(all, topic.causes, 'risk') : crScan(cards, topic.causes, 'pos');
      const contradictedCause = crScan(cards, topic.causes, 'neg');
      const counter = crScan(cards, topic.counter, 'contra');
      const infoHave = crScan(all, topic.info, 'info').map(x => x.label);
      const missing = topic.info.map(x => x.label).filter(l => !infoHave.includes(l));
      // v.311: 不足情報は重要度（高→中）の順に、その情報で何を判断できるか（why）と一緒に持つ
      const missingInfo = topic.info.filter(x => !infoHave.includes(x.label)).sort((a, b) => (a.lv === '高' ? 0 : a.lv === '中' ? 1 : 2) - (b.lv === '高' ? 0 : b.lv === '中' ? 1 : 2));
      const have = new Set(supported.map(x => x.label));
      const contradicted = contradictedCause.filter(x => !have.has(x.label));
      const possible = topic.causes.map(x => x.label).filter(l => !have.has(l) && !contradicted.some(x => x.label === l));
      const dx = all.some(c => new RegExp(topic.label + '(?:と診断|あり|症|が続|傾向)').test(String(c.text).normalize('NFKC')) && !/疑い|可能性|なし/.test(String(c.text)));
      let status = 'none';
      // Resolved: a counter-finding recorded on the latest day that any trigger appears (e.g. 「眠れた」 the day after 「眠れなかった」).
      const dayOf = id => { const c = all.find(x => x.id === id); return c && typeof suffDayOf === 'function' ? suffDayOf(c) : null; };
      const trigDays = trig.flatMap(x => x.ids.map(dayOf)), ctrDays = counter.flatMap(x => x.ids.map(dayOf));
      const resolved = trig.length && ctrDays.length && ctrDays.every(d => d !== null) && trigDays.every(d => d !== null) && Math.max(...ctrDays) > Math.max(...trigDays);
      if (trig.length) status = (dx || (trig.length && finds.length >= 1 && supported.length >= 1)) ? 'supported' : (finds.length || supported.length ? 'suspected' : 'insufficient');
      if (dx) status = 'confirmed';
      if (resolved && status !== 'confirmed') status = 'resolved';
      // v.311: リスク状態は、危険因子が2つ以上そろえば強い推論、1つなら弱い推論、なければ情報不足
      // v.315: 計画にある問題の主な症状を、本人が自分の言葉で述べている（「不安」「痛い」「気持ち悪い」）ときは、その訴え自体が症状の記録なので、推論として言い切る
      if (topic0.needsPlan && !topic0.risk && ['suspected', 'insufficient'].includes(status) && trig.some(x => x.ids.some(id => { const c = all.find(y => y.id === id); return c && (c.type === 's' || /「[^」]+」/.test(String(c.text))); }))) status = 'supported';
      if (topic0.risk) status = supported.length >= 2 ? 'supported' : supported.length ? 'suspected' : 'insufficient';
      return { topic, status, triggers: trig, findings: finds, supported, contradicted, counter, possible, missing, missingInfo };
    }
    function crTopicsForNeed(cp, needId) {
      // v.311: 看護計画に挙がった問題の推論は、その問題の主な欲求（関係する欲求の1つ目）で行う。計画にある問題の推論を先に並べる
      const plans = typeof carePlanList === 'function' ? carePlanList(cp) : [];
      const homeOf = p => (typeof focusHomeNeed === 'function' ? focusHomeNeed(p, cp) : ((p.relatedNeeds || [])[0] ?? null));
      const planned = t => plans.some(p => t.plan.test(String(p.problem || '')));
      return CR_TOPICS.filter(t => {
        if (!t.needsPlan) return t.needs.includes(needId);
        const ps = plans.filter(p => t.plan.test(String(p.problem || '')));
        return ps.some(p => { const h = homeOf(p); return h === needId || (h === null && t.needs.includes(needId)); });
      }).map(t => crAnalyzeTopic(cp, t)).filter(r => r.status !== 'none' && r.status !== 'resolved')
        // v.336: when this patient's plan already states the topic as a present (actual) problem, its own triggering records are
        // the problem's evidence; the reasoning says so instead of 「判断できる情報が足りない」 next to 「（実際の問題）」.
        .map(r => (!r.topic.risk && ['suspected', 'insufficient'].includes(r.status) && r.triggers.length && plans.some(p => (p.relatedNeeds || [])[0] === needId && r.topic.plan.test(String(p.problem || '')) && !/リスク|危険|おそれ|可能性|疑い/.test(String(p.problem || ''))) ? { ...r, status: 'supported' } : r))
        .sort((a, b) => (planned(b.topic) ? 1 : 0) - (planned(a.topic) ? 1 : 0));
    }
    // A finding label used as a noun in a sentence: 「食事量が少ない」→「食事量が少ないこと」, 「介助が必要」→「介助が必要なこと」.
    function crNoun(label) {
      const l = String(label || '');
      if (/(?:必要|可能|困難|不十分|不安定|不良)$/.test(l)) return l + 'なこと';
      if (/[いるたずう]$|ない$/.test(l)) return l + 'こと';
      return l;
    }
    // 文章にする。labels は 記録のカードIDからS-1/O-2を引く辞書。
    // v.297: 「〜が関係している」の前に置く要因は名詞の形にする（「食欲が出ない」→「食欲が出ないこと」）
    function crNoun(t) { const x = String(t || '').trim(); return /(?:ない|る|た|い|だ)$/.test(x) && !/(?:状態|低下|不足|障害|可能性|こと|もの|せい)$/.test(x) ? x + 'こと' : x; }
    function crNarrative(r, labels, opts = {}) {
      const L = ids => { const o = [...new Set((ids || []).map(id => labels && labels[id]).filter(Boolean))].sort((x, y) => x.localeCompare(y, 'ja', { numeric: true })); return o.length ? `（${o.join('・')}）` : ''; };
      const t = r.topic, out = [];
      const fact = [...r.triggers, ...r.findings].map(x => `${crNoun(x.label)}${L(x.ids)}`);
      const lead = fact.length > 1 ? `${fact.slice(0, -1).join('、')}、${fact[fact.length - 1]}` : fact[0];
      if (t.risk) {
        // v.311: リスク状態：危険因子（記録）から「おそれ」を推論する。根拠の数で言い方を変える
        const rf = r.supported.slice(0, 4).map(x => `${crNoun(x.label)}${L(x.ids)}`);
        const rl = rf.length > 1 ? `${rf.slice(0, -1).join('、')}、${rf[rf.length - 1]}` : rf[0];
        out.push(r.status === 'supported' ? `${rl}から、${t.label}を起こすおそれがあると考える。` : r.status === 'suspected' ? `${rl}があり、${t.label}を起こす可能性がある。` : `${t.label}を起こす危険について、判断できる記録が足りない。`);
      }
      const w = { confirmed: `${t.label}が認められる。`, supported: `${t.label}があると考える。`, suspected: `${t.label}の可能性を考える。ただし、これだけで${t.label}とは言えない。`, insufficient: `${t.label}の可能性はあるが、判断できる情報が足りない。` }[r.status];
      if (!t.risk) out.push(`${lead}から、${w}`);
      // The general explanation is kept to the definition and its first mechanism sentence; the patient's own record carries the rest.
      // v.300: 定義が名詞で終わるときは「である」で言い切る。手術をしていない患者には、手術を前提にした仕組みの説明を書かない
      const def = String(t.definition).replace(/。$/, '');
      const patho = String(t.patho || '').split('。')[0];
      const noSurg = opts.surgical === false;
      out.push(`一般に、${t.label}とは${/(?:る|た|い|だ|す|ない)$/.test(def) ? def : `${def}である`}。${patho && !(noSurg && /手術|術後|創/.test(patho)) ? `${patho}。` : ''}`);
      const parts = [];
      if (r.supported.length && !t.risk) parts.push(`この患者では、${r.supported.map(x => `${crNoun(x.label)}${L(x.ids)}`).join('、')}が関係していると考えられる`);
      // 手術をした患者で「手術による〜は記録上みられない」とは書かない（術式の書き方で手術と読み取れなかっただけのことがある）
      // リスク状態では、危険因子が記録にないことを「みられない」とは書かない（予防の記録の語を拾うため）
      const contra = t.risk ? [] : r.contradicted.filter(x => !(opts.surgical && /手術|術/.test(x.label)));
      if (contra.length) parts.push(`${contra.map(x => `${x.label}${L(x.ids)}`).join('、')}は記録上みられない`);
      if (r.counter.length) parts.push(`一方で、${r.counter.map(x => `${crNoun(x.label)}${L(x.ids)}`).join('、')}から、${r.counter[0].bearing || '判断の材料になる'}`);
      if (parts.length) out.push(parts.join('。') + '。');
      // v.307: 手術をしていない患者には、手術の場面の要因（ドレーン・脱臼・創）を「わからない」として並べない
      const nonDoc = r.possible.filter(l => !r.supported.some(x => x.label === l) && !(opts.surgical === false && /手術|術後|創|ドレーン|脱臼/.test(l)));
      const ask = [];
      if (nonDoc.length && r.status !== 'none' && !t.risk) ask.push(`${nonDoc.slice(0, 3).map(crNoun).join('・')}が関わっているかは記録からはわからない`);
      // v.311: 不足情報は、重要度の高いものから、その情報で何を判断できるかまで書く
      const withWhy = (r.missingInfo || []).filter(x => x.why && x.lv !== '低').slice(0, 2);
      if (withWhy.length) ask.push(`記録にない情報として、${withWhy.map(x => `${x.label}を確認し、${x.why}を判断する`).join('。また、')}`);
      else if (r.missing.length) ask.push(`${r.missing.slice(0, 4).join('・')}の記録がないため、確認して判断を確かにする`);
      if (ask.length) out.push(ask.join('。') + '。');
      // The topic note is a reasoning rule for the program, not a sentence for the patient's assessment.
      return out;
    }
    function crProblemLine(r) {
      const t = r.topic;
      const fac = r.supported.slice(0, 2).map(x => crNoun(x.label));
      const base = fac.length ? `${fac.join('、')}に関連した${t.label}` : `${t.label}`;
      return r.status === 'confirmed' || r.status === 'supported' ? base : `（候補）${base}の疑い：追加のアセスメントで確かめる`;
    }
if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, { crNoun, CR_TOPICS, crAnalyzeTopic, crTopicsForNeed, crNarrative, crProblemLine });
