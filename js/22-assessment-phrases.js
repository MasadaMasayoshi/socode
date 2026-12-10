// アセスメントの定型文（v.288）
// よく使うアセスメントの言い回しを「語の組み合わせ」で作る。文は次の部品の組み合わせでできている。
//   事実（記録の一文と番号） ＋ つなぎ（より／から） ＋ 解釈（概念ごとの定型文） ＋ 結び（と考えられる／と判断できる…）
//   原因の文：背景の概念 ＋ 記録の事実 ＋ 因果の定型文（「手術による組織の損傷が痛みを生じさせている」）
//   予測の文：概念ごとの「このままでは〜おそれがある」／強みの文：正常・保たれている事実 ＋ 概念ごとの強みの定型文
// 事実は注意機構（js/21）が記録から選ぶ。記録にない事実は書かない。定型文は修正提案の「定型文：」行で足せる。
    (window.APP_FILE_VERSIONS = window.APP_FILE_VERSIONS || {})['22'] = 'v.335'; // Version stamp (scripts/stamp-version.js)

    // 概念ごとの定型文。interp：異常があるときの解釈（2つ以上の言い方）、strength：保たれているときの意味、risk：続いたときの予測。
    // 文は「と考えられる」などの結びの前に置ける形（言い切りの手前）で書く。
    const AP_PHRASES = {
      pain: {
        interp: [['痛みが睡眠を妨げ、十分な休息がとれていない', /眠|夜|起き/], ['痛みのために体を動かすことをためらっている', /動|寝返|体位|歩|離床|立/], '痛みが十分に緩和されておらず、苦痛が続いている'],
        strength: ['痛みが緩和されており、離床や日常の動作に取り組みやすい状態にある', '痛みの自己管理ができており、動作の拡大につなげやすい'],
        risk: ['痛みによって活動量が低下し、離床の遅れから呼吸器合併症や深部静脈血栓症、筋力の低下につながるおそれがある', '痛みが続くと睡眠や食欲が妨げられ、回復が遅れるおそれがある'],
        care: ['痛みの程度と出方を継続して評価し、鎮痛薬の使い方を調整して、痛みの少ない時間に動作や休息がとれるよう援助する必要がある']
      },
      sleep: {
        interp: [['睡眠のリズムが乱れ、日中の活動にも影響している', /昼夜|日中|傾眠|昼間/], ['眠りが浅く、心身の疲労が回復しにくい状態にある', /浅|何度も|覚醒|目が覚め/], '夜間に十分な睡眠がとれておらず、休息が不足している'],
        strength: ['夜間の睡眠がとれており、心身の休息が保たれている', '睡眠のリズムが保たれており、日中の活動に取り組む力がある'],
        risk: ['睡眠不足が続くと、疲労の蓄積や痛みの感じ方の増強、せん妄の誘因となるおそれがある', '昼夜のリズムが崩れると、日中の活動量がさらに減り、回復が遅れるおそれがある'],
        care: ['眠れない原因（痛み・不安・環境・排泄など）を確かめて取り除き、日中の活動と夜間の休息のリズムを整える援助が必要である']
      },
      delirium: {
        interp: ['意識や見当識に変化があり、せん妄の状態にある可能性が高い', '夜間を中心に言動の混乱があり、状況を正しく理解できていない'],
        strength: ['見当識が保たれており、状況を理解して治療や援助に参加できる'],
        risk: ['混乱から点滴やドレーンの自己抜去、転倒・転落などの事故につながるおそれがある', 'せん妄が長引くと、離床や食事が進まず、回復と退院が遅れるおそれがある'],
        care: ['意識・見当識の変化を早く捉え、昼夜のリズムづくりや安心できる声かけ、ライン類の整理で、事故を防ぐ援助が必要である']
      },
      age: {
        interp: ['高齢であり、身体の予備力や回復力が低下しやすい'],
        strength: [],
        risk: ['高齢のため、合併症が起こると重症化しやすく、回復に時間がかかるおそれがある']
      },
      surgery: {
        interp: ['手術による侵襲を受け、身体の回復の途中にある'],
        strength: ['術後の経過が順調で、回復の段階に応じて活動を広げられる'],
        risk: ['手術による侵襲から、術後合併症（感染・呼吸器合併症・深部静脈血栓症・腸の動きの低下など）を起こすおそれがある']
      },
      immobility: {
        interp: ['安静や治療上の制限のために、体を動かす機会が限られている', '臥床の時間が長く、活動量が少ない状態にある'],
        strength: [],
        risk: ['安静が続くと、筋力の低下や関節の拘縮、深部静脈血栓症、褥瘡、便秘などの廃用による変化を起こすおそれがある']
      },
      mobility: {
        interp: ['移動や体位の保持に援助が必要で、自力で動ける範囲が限られている', '筋力やバランスが低下し、安全に移動できる範囲が狭くなっている'],
        strength: ['自力で移動できる範囲が保たれており、日常生活の自立に向けた力がある', '歩行や移乗の能力が回復してきており、活動の範囲を広げられる段階にある'],
        risk: ['活動量の低下が続くと、筋力や体力がさらに低下し、入院前の生活に戻ることが難しくなるおそれがある'],
        care: ['できる動作は本人に任せ、安全に配慮しながら段階的に活動の範囲を広げる援助が必要である']
      },
      fall: {
        // v.331: one past fall is a risk factor, not proof of unsteadiness now
        interp: [['転倒した経験があり、転倒の危険因子の一つとして今の動作の安定性を確かめる必要がある', /転倒し|転んだ|転んで|転倒歴/], ['一人で起き上がったり動き出したりする行動があり、転倒の危険が高い', /センサー|ナースコールを押さず|一人で(?:立|歩|動)/], ['ふらつきや動作の不安定さがあり、転倒しやすい状態にある', /./]],
        strength: ['動作が安定しており、転倒の危険は比較的小さい'],
        risk: ['転倒すると骨折や頭部の外傷を起こし、入院の長期化や日常生活動作の低下につながるおそれがある'],
        care: ['環境の整備と移動時の見守り、ナースコールの使い方の確認で、転倒を防ぐ援助が必要である']
      },
      vte: {
        interp: ['下肢の静脈の血流が滞りやすく、深部静脈血栓症を起こしやすい状態にある'],
        strength: ['下肢の腫脹や痛みがなく、現時点で血栓を疑う所見はない'],
        risk: ['深部静脈血栓症が起こると、血栓が肺に流れて肺塞栓症という命にかかわる状態になるおそれがある'],
        care: ['下肢の観察を続け、弾性ストッキングや足関節の運動、早めの離床で血流を保つ援助が必要である']
      },
      resp: {
        interp: [['酸素投与下で酸素化は保たれており、投与量の調整に伴う変化を確認する必要がある', /酸素\s*\d|(?<![Ss][Pp])O2\s*\d|酸素(?:投与|吸入)|L\/分/], ['痰の喀出が十分にできず、気道内に分泌物が貯留しやすい', /喀出(?:が|でき)?(?:て)?(?:いな|な|不十分|困難)|出せない|出せていな|排痰困難|出しにく/], ['気道内に分泌物が存在している可能性があり、喀痰の量・性状と自力での喀出の可否を確認する必要がある', /痰|湿性|ゴロ|咳/], ['呼吸が浅く、肺が十分に広がっていない', /浅い|浅く|深呼吸|呼吸音.*減弱|無気肺/], ['息切れがあり、少しの活動でも呼吸の負担が大きい', /息切れ|息苦し|呼吸困難|労作時/], '換気や酸素化が十分でなく、呼吸の状態が不安定である'],
        strength: ['酸素化が保たれており、呼吸の状態は安定している', '自分で痰を出すことができ、気道の清浄化が保たれている'],
        risk: ['このままでは無気肺や肺炎を起こし、酸素化がさらに悪化するおそれがある', '呼吸の状態が悪化すると、活動の制限や回復の遅れにつながるおそれがある'],
        care: ['呼吸の状態を観察し、深呼吸や咳、体位の工夫で痰を出しやすくし、肺を広げる援助が必要である']
      },
      infection: {
        interp: [['炎症所見があり、感染が生じている可能性がある', /CRP|WBC|白血球|発赤|熱感|膿|滲出/], '体温や炎症の値が高く、身体が炎症に反応している'],
        strength: ['発熱や炎症の所見がなく、感染の徴候はみられない', '創部の治癒が順調に進んでいる'],
        risk: ['感染が進むと、全身の状態が悪化し、創の治癒や回復が遅れるおそれがある'],
        care: ['体温や創部・刺入部の状態を継続して観察し、清潔を保って感染を防ぐ援助が必要である']
      },
      nutrition: {
        interp: [['好きな物を制限されることへのつらさがあり、食事制限を続ける負担が大きい', /(?:好きな|制限|控え|禁止|だめ|ダメ)[^。]{0,14}(?:食べられない|食べてはいけない|食べちゃいけない)|食べられないのは(?:辛い|つらい)/], ['栄養状態を示す値が基準値を下回っており、栄養状態の低下が懸念される', /Alb|アルブミン|TP|総蛋白|BMI|体重/], ['食欲が低下し、食事を摂る意欲が落ちている', /食欲/], '食事の摂取量が少なく、必要な栄養が満たされていない'],
        strength: ['食事を十分に摂取できており、回復に必要な栄養が保たれている', '食欲があり、自分で食事を摂れる力がある'],
        risk: ['栄養の不足が続くと、創の治癒の遅れや感染しやすさ、筋力の低下につながるおそれがある'],
        care: [['栄養状態を示す値の推移を、食事摂取量や体重と合わせて評価する必要がある', /Alb|アルブミン|TP|総蛋白/], '食事の摂取量が減っている原因を確かめ、食事の形態や時間、補食の工夫で摂取量を増やす援助が必要である']
      },
      bowel: {
        interp: [['便秘の状態にあり、腹部の不快感につながっている', /便秘|硬便|腹部膨満|お腹が張|残便/], ['排便がみられておらず、腸蠕動の状態や腹部症状と合わせて評価する必要がある', /排便(?:なし|がない|がみられ)|\d日(?:間)?(?:ない|なし)/], '排便がなく、腸蠕動が低下している可能性がある'],
        strength: ['排便があり、腸の動きは保たれている'],
        risk: ['便秘が続くと、腹部膨満や食欲の低下、腸閉塞につながるおそれがある'],
        care: ['排便の状況と腹部の状態を観察し、水分・活動・腹部のマッサージや緩下剤の使用で排便を整える援助が必要である']
      },
      urine: {
        interp: [['夜間に排尿のために起きており、排尿の回数が増えている', /夜間|夜中|トイレに/], ['カテーテルの留置などにより、排尿の機能や感染に注意が必要な状態にある', /バルーン|カテーテル|留置|導尿/], '排尿のコントロールが十分でなく、排尿に援助が必要な状態にある'],
        strength: ['自分で排尿でき、排尿の機能は保たれている'],
        risk: ['排尿の問題が続くと、尿路感染や皮膚のトラブル、夜間の転倒につながるおそれがある'],
        care: ['排尿の状況を観察し、排尿の自立と尿路感染の予防に向けた援助が必要である']
      },
      skin: {
        interp: [['皮膚に潰瘍などの損傷が生じており、皮膚組織の連続性が障害されている', /潰瘍|びらん|褥瘡|損傷|創|傷|表皮剥離|水疱/], ['皮膚が傷つきやすく、圧迫やずれによる損傷を起こしやすい状態にある', /発赤|圧迫|骨突出|湿潤/], '皮膚に発赤や損傷があり、皮膚の統合性が損なわれている'],
        strength: ['皮膚の状態は保たれており、損傷はみられない'],
        risk: ['このままでは褥瘡や皮膚の損傷が起こり、治癒に長い時間がかかるおそれがある'],
        care: [['創部の観察と処置を継続し、患部への負荷を避けて創傷治癒を促すとともに、悪化や再発を防ぐセルフケアを指導する必要がある', /潰瘍|創|傷|びらん|褥瘡/], '体位変換や体圧の分散、皮膚の清潔と保湿で、皮膚の損傷を防ぐ援助が必要である']
      },
      anxiety: {
        interp: [['退院後の生活や家族への負担を気にかけ、不安を抱いている', /家|退院|迷惑|生活|仕事/], ['治療や回復の見通しが持てないことが不安につながっている', /なるのか|どうなる|治る|出るように|ちゃんと/], '病気や治療、今後の生活に対して不安を抱いている'],
        strength: ['自分の気持ちを言葉にして表出できている', '不安を周囲に伝えることができ、援助を受け入れられる'],
        risk: ['不安が強いままだと、睡眠や食欲、治療やリハビリへの意欲に影響するおそれがある'],
        care: ['不安の内容を本人の言葉で聴き、見通しが持てる説明を行って、気持ちを表出できる関わりが必要である']
      },
      knowledge: {
        interp: [['必要な手技をまだ十分に習得できていない', /間違え|手技|注射|単位|うまくでき/], ['覚えることの多さに負担を感じ、学習が進みにくい状態にある', /頭に入らない|覚えられな|覚えきれ|覚えることが多/], '病気や治療、退院後の生活について知りたいことがあり、知識が十分ではない', '自分の状態についての理解がまだ十分でない'],
        strength: ['病気や治療について理解しようとする意欲があり、学ぶ姿勢がある', '説明を理解し、自分の言葉で表現できている'],
        risk: ['退院後の自己管理が難しくなり、再入院や合併症につながるおそれがある'],
        care: ['理解の程度と生活に合わせて、退院後に必要な知識や技術を段階的に指導する必要がある']
      },
      family: {
        interp: ['家族の支援の体制や退院後の生活に課題がある', '家族も患者の状態や今後の生活に不安を抱いている'],
        strength: ['家族の支援が得られており、退院後の生活を支える力がある', '家族が面会に来ており、本人の心の支えになっている'],
        risk: ['支援の体制が整わないまま退院すると、在宅での生活の継続が難しくなるおそれがある'],
        care: ['家族の思いや介護の力を確かめ、社会資源の活用も含めて退院後の生活を一緒に考える援助が必要である']
      },
      selfcare: {
        interp: ['身の回りの動作に援助が必要で、セルフケアが十分にできていない'],
        strength: ['身の回りのことを自分で行う力が保たれている', 'できる動作を自分で行おうとする意欲がある'],
        risk: ['援助に頼る状態が続くと、自分でできる動作がさらに減るおそれがある'],
        care: ['できる部分は本人が行えるよう時間と方法を工夫し、できない部分を補う援助が必要である']
      },
      circulation: {
        interp: [['出血の所見があり、出血量や貧血の進み具合を確認する必要がある', /(?<![止無・／/]|少量の)出血(?![・(（]|なし|なく|はない|は認め)|下血|吐血/], ['貧血の所見があり、動いたときの息切れや疲れやすさにつながりやすい', /貧血|Hb|ヘモグロビン/], ['起立時に血圧が下がりやすく、立ち上がるときにふらつきやすい', /起立性|立位で|立ち上が[^。]{0,6}ふらつ|起立時/], ['顔色が蒼白であり、循環動態や血液検査値の推移を確認する必要がある', /蒼白/], '循環の状態が不安定で、血圧や脈拍の変動に注意が必要である'],
        strength: ['血圧・脈拍が安定しており、循環の状態は保たれている'],
        risk: ['循環の状態が悪化すると、起立時のふらつきや転倒、臓器の血流の不足につながるおそれがある'],
        care: ['血圧・脈拍と起立時の症状を観察し、ゆっくりと体位を変えるなど、急な変化を防ぐ援助が必要である']
      },
      drain: {
        interp: ['点滴やドレーンなどのライン類が入っており、動きが制限されている'],
        strength: [],
        risk: ['ライン類が入っていることで、刺入部からの感染や事故抜去、動きの制限につながるおそれがある'],
        care: ['ライン類の固定と刺入部の観察を行い、動きやすさと安全を両立させる援助が必要である']
      },
      swallow: {
        interp: ['飲み込む機能が低下しており、むせや誤嚥を起こしやすい'],
        strength: ['むせなく飲み込むことができ、口から食べる力が保たれている'],
        risk: ['このままでは誤嚥性肺炎や、食事の摂取量の低下による低栄養につながるおそれがある'],
        care: ['食事の姿勢や形態、とろみの調整と、食事中の観察で、誤嚥を防ぐ援助が必要である']
      },
      fluid: {
        interp: [['口渇や多尿があり、体液量が減少していた可能性がある', /多尿|口渇|脱水|尿量が多/], ['水分が体にたまり、浮腫や体重の増加がみられる', /浮腫|むくみ|体重(?:が)?増/], '水分出納のバランスが崩れている'],
        strength: ['水分の出入りのバランスが保たれている'],
        risk: ['このままでは脱水や心臓・腎臓への負担の増大につながるおそれがある'],
        care: ['水分出納と体重、浮腫の変化を観察し、水分や塩分の管理を支える援助が必要である']
      },
      nausea: {
        interp: [['悪心は軽度で食事は摂れているが、悪心の変化と摂取量を続けて確認する必要がある', /(?:悪心|嘔気|吐き気)は?軽度|軽い(?:悪心|吐き気)|[6-9]割摂取|全量摂取/], ['悪心（胃のむかつき）があり、食事摂取への影響を確認する必要がある', /むかつ|むかむか|ムカムカ|気持ち悪|不快感/], ['嘔吐があり、食事や水分の摂取が難しくなっている', /嘔吐(?!なし)|吐いた|もどし/], '悪心があり、食事を摂ることが難しくなっている'],
        strength: ['吐き気がなく、食事を摂れる状態にある'],
        risk: ['吐き気が続くと、食事や水分の摂取量が減り、脱水や低栄養につながるおそれがある'],
        care: ['吐き気の誘因を避け、制吐薬の使い方や食事の工夫で、摂取量を保つ援助が必要である']
      },
      glucose: {
        interp: [['低血糖の症状が出現しており、血糖値が大きく変動している', /低血糖|ふらふら|ふらつ|震え|冷汗|62|5\d\s*mg/], ['長期間にわたって高血糖の状態が続いていたと考えられ、血糖のコントロールが十分でない', /HbA1c/], '血糖値が変動しやすく、血糖のコントロールが十分でない'],
        strength: ['血糖値が安定しており、血糖のコントロールは保たれている'],
        risk: ['血糖のコントロールが悪いと、感染しやすさや創の治癒の遅れ、低血糖の危険につながるおそれがある'],
        care: ['血糖値と低血糖・高血糖の症状を観察し、低血糖の予防と対処の方法を本人と家族が身につけられるよう支援する必要がある']
      },
      joint: {
        interp: ['人工関節や骨頭の脱臼を起こしやすい姿勢や動作の制限がある'],
        strength: ['脱臼を防ぐための姿勢を理解し、守ることができている'],
        risk: ['禁忌の姿勢をとると脱臼を起こし、再手術や安静の延長につながるおそれがある'],
        care: ['脱臼を起こしやすい姿勢を避けた動作の方法を、本人が実際にできるよう繰り返し指導する必要がある']
      },
      leak: {
        interp: ['吻合部の治癒の途中にあり、縫合不全に注意が必要である'],
        strength: ['排液の性状に異常がなく、縫合不全を疑う所見はない'],
        risk: ['縫合不全が起こると、腹膜炎などの重い合併症となり、再手術が必要になるおそれがある']
      },
      neuro: {
        interp: ['神経の障害により、運動や感覚、言語などの機能が低下している'],
        strength: ['残っている機能を活かして、日常の動作を行う力がある'],
        risk: ['神経の障害により、転倒や誤嚥、日常生活動作の低下につながるおそれがある']
      },
      chemo: {
        interp: ['化学療法・放射線療法の影響を受け、副作用が出やすい時期にある'],
        strength: [],
        risk: ['治療の副作用として、骨髄抑制による感染や出血、吐き気による食事量の低下が起こるおそれがある']
      }
    };
    Object.assign(AP_PHRASES, {
      'u:役割・仕事': {
        interp: ['入院により、仕事や家庭での役割を果たせないことが気がかりになっている'],
        strength: ['仕事や家庭での役割を持っており、回復への意欲の支えになっている'],
        risk: ['役割を果たせない状態が続くと、自尊感情の低下や意欲の低下につながるおそれがある'],
        care: ['本人の役割や大切にしていることを確かめ、退院後に役割を取り戻せるよう目標を一緒に考える必要がある']
      },
      'u:楽しみ・気分転換': {
        interp: ['入院生活の中で、楽しみや気分転換の機会が少なくなっている'],
        strength: ['趣味や楽しみがあり、気分転換を図る力がある'],
        risk: ['気分転換ができない状態が続くと、ストレスがたまり、意欲や睡眠に影響するおそれがある'],
        care: ['本人の趣味や好きなことを確かめ、入院中でもできる気分転換の方法を一緒に探す必要がある']
      },
      'u:信仰・価値観': {
        interp: ['本人の信仰や価値観が、治療やケアの受け止め方に関わっている'],
        strength: ['大切にしている信仰や価値観があり、心の支えになっている'],
        risk: ['価値観に合わないケアが続くと、治療への信頼や意欲に影響するおそれがある'],
        care: ['本人の信仰や価値観を尊重し、治療やケアの方法をそれに合わせて調整する必要がある']
      }
    });
    // 因果の定型文（原因の概念 > 結果の概念）。「〜と考えられる」の前に置ける形。
    const AP_EDGE = {
      'surgery>pain': '手術による組織の損傷が痛みを生じさせている',
      'surgery>infection': '手術の創や体内に入っている管が、細菌の入り口になりうる',
      'surgery>vte': '手術中と術後の安静により、下肢の静脈の血流が滞りやすくなっている',
      'surgery>delirium': '手術や麻酔による身体への負担が、せん妄の誘因となっている',
      'surgery>resp': '全身麻酔と創の痛みにより、深い呼吸や咳がしにくくなっている',
      'surgery>bowel': '手術や麻酔の影響で、腸の動きが一時的に低下している',
      'surgery>immobility': '術後の安静の指示により、体を動かす機会が限られている',
      'surgery>nutrition': '手術の侵襲により、回復のための栄養の必要量が増えている',
      'surgery>nausea': '麻酔や手術の影響で、吐き気が起こりやすくなっている',
      'surgery>joint': '人工骨頭・人工関節の手術後で、関節が安定するまで脱臼を起こしやすい',
      'surgery>leak': '消化管をつないだ部分が、治癒の途中にある',
      'age>delirium': '高齢であることが、せん妄を起こしやすくしている',
      'age>fall': '加齢による筋力やバランスの低下が、転倒の起こりやすさにつながっている',
      'age>skin': '加齢により皮膚が薄く乾燥し、傷つきやすくなっている',
      'age>swallow': '加齢により飲み込む力が低下している',
      'age>nutrition': '加齢による食欲や消化の機能の低下が、食事の摂取量に影響している',
      'age>bowel': '加齢による腸の動きの低下が、便秘を起こしやすくしている',
      'pain>sleep': '痛みが入眠や睡眠の維持を妨げている',
      'pain>mobility': '痛みのために体を動かすことを控え、活動量が減っている',
      'pain>anxiety': '痛みが続くことが、回復への不安につながっている',
      'pain>delirium': '痛みによる苦痛が、せん妄の誘因となっている',
      'pain>resp': '痛みのために深い呼吸や咳を控え、痰を出しにくくなっている',
      'pain>nutrition': '痛みのために食事に集中できず、摂取量が減っている',
      'pain>selfcare': '痛みのために身の回りの動作が行いにくくなっている',
      'sleep>delirium': '睡眠の不足やリズムの乱れが、せん妄の誘因となっている',
      'anxiety>sleep': '不安や心配ごとが、寝つきや眠りの深さに影響している',
      'anxiety>mobility': '動くことへの不安や恐怖が、離床や活動を控えさせている',
      'knowledge>anxiety': '先の見通しや必要な知識が不足していることが、不安を強めている',
      'immobility>vte': '安静が続き、下肢の筋肉による静脈の血流の後押しが弱まっている',
      'immobility>bowel': '活動量の低下が、腸の動きを弱めている',
      'immobility>skin': '同じ姿勢が続き、骨の突出した部分に圧迫がかかっている',
      'immobility>mobility': '安静が続くことで、筋力や関節の動きが低下している',
      'immobility>resp': '臥床が続き、肺の下の部分が広がりにくくなっている',
      'immobility>pain': '同じ姿勢が続くことが、痛みや不快感を強めている',
      'nutrition>skin': '栄養の不足が、皮膚の弱さや創の治りにくさにつながっている',
      'nutrition>infection': '栄養の不足により、体の抵抗力が低下している',
      'nutrition>mobility': '栄養の不足が、筋力や体力の低下につながっている',
      'med>fall': '内服している薬の作用（ふらつき・眠気・血圧の低下）が、転倒の起こりやすさにつながっている',
      'med>bowel': '内服している薬の作用が、腸の動きに影響している',
      'delirium>fall': '混乱した状態での行動が、転倒の危険を高めている',
      'mobility>fall': '筋力やバランスの低下が、転倒の起こりやすさにつながっている',
      'mobility>selfcare': '移動の制限が、身の回りの動作の自立を妨げている',
      'drain>infection': 'ライン類の刺入部が、細菌の入り口になりうる',
      'drain>delirium': 'ライン類による拘束感や違和感が、混乱を強めている',
      'urine>infection': '尿道カテーテルの留置が、尿路感染の入り口になりうる',
      'circulation>fall': '血圧の変動や貧血が、立ち上がるときのふらつきにつながっている',
      'swallow>nutrition': '飲み込む力の低下が、食事の摂取量を減らしている',
      'swallow>resp': '飲み込む力の低下が、誤嚥による肺炎の危険を高めている',
      'nausea>nutrition': '吐き気のために、食事を摂ることが難しくなっている',
      'nausea>fluid': '吐き気や嘔吐のために、水分の摂取が減り、失われる水分が増えている',
      'nutrition>fluid': '食事や水分の摂取量の低下が、体液量の不足につながっている',
      // [文, 条件]：原因の記録が条件に合うときだけ、その因果の文を使う（発熱の記録がないのに「発汗で水分が失われる」と書かない）
      'infection>fluid': ['発熱による発汗で、体液量が減少している可能性がある', /発熱|発汗|3[89]\.\d|熱が/],
      'glucose>fluid': ['高血糖による浸透圧利尿で尿量が増え、体液量が減少していた可能性がある', /血糖|HbA1c|口渇|多尿/],
      'glucose>urine': ['高血糖による浸透圧利尿で、尿量や排尿の回数が増えている', /血糖|HbA1c/],
      'urine>sleep': ['夜間の排尿のために、睡眠が中断されている可能性がある', /夜|トイレ|頻尿/],
      'chemo>nausea': '抗がん剤の作用が、吐き気を起こしている',
      'chemo>infection': '抗がん剤による骨髄抑制で、白血球が減り、感染しやすくなっている',
      'chemo>nutrition': '治療の副作用（吐き気・口内炎・味覚の変化）が、食事の摂取量を減らしている',
      'chemo>circulation': '骨髄抑制により、血小板や赤血球が減っている',
      'neuro>swallow': '神経の障害が、飲み込む機能を低下させている',
      'neuro>mobility': '麻痺などの神経の障害が、移動や体位の保持を難しくしている',
      'neuro>selfcare': '神経の障害が、身の回りの動作を難しくしている',
      'neuro>fall': '麻痺やバランスの障害が、転倒の起こりやすさにつながっている',
      'neuro>anxiety': '機能の障害や生活の変化が、今後への不安につながっている',
      'glucose>infection': '血糖のコントロールの悪さが、感染しやすさにつながっている',
      'glucose>leak': '血糖のコントロールの悪さが、吻合部の治癒を遅らせうる',
      'u:オピオイド>bowel': '医療用麻薬（オピオイド）の作用で、腸の動きが抑えられている',
      'u:オピオイド>nausea': '医療用麻薬（オピオイド）の作用で、吐き気が起こりやすくなっている',
      'u:オピオイド>delirium': '医療用麻薬（オピオイド）の作用が、意識や判断に影響しうる',
      'u:オピオイド>fall': '医療用麻薬（オピオイド）による眠気やふらつきが、転倒の危険を高めている',
      'u:睡眠薬・抗不安薬>fall': '睡眠薬・抗不安薬の作用で、夜間や朝方にふらつきやすい',
      'u:睡眠薬・抗不安薬>delirium': '睡眠薬・抗不安薬の作用が、せん妄の誘因となりうる',
      'u:降圧薬・利尿薬>fall': '降圧薬・利尿薬による血圧の低下や夜間の尿意が、転倒の危険を高めている',
      'u:抗凝固薬・抗血小板薬>circulation': '抗凝固薬・抗血小板薬の作用で、出血しやすくなっている',
      'u:ステロイド・免疫抑制薬>infection': 'ステロイド・免疫抑制薬の作用で、感染への抵抗力が低下している',
      'u:ステロイド・免疫抑制薬>glucose': 'ステロイドの作用で、血糖値が上がりやすくなっている',
      'u:心不全>fluid': '心臓のポンプの働きが低下し、体に水分がたまりやすくなっている',
      'u:心不全>resp': '心臓の働きの低下により肺に水分がたまり、息切れが起こりやすい',
      'u:心不全>mobility': '心臓の働きの低下により、少しの活動でも息切れや疲れが出やすい',
      'u:慢性呼吸器疾患>resp': '慢性の肺の病気により、もともと呼吸の予備力が少ない',
      'u:慢性呼吸器疾患>mobility': '息切れのために、活動の範囲が狭くなっている',
      'u:糖尿病>infection': '糖尿病により、感染への抵抗力や創の治る力が低下している',
      'u:糖尿病>glucose': '糖尿病があり、治療や食事の変化で血糖値が変動しやすい',
      'u:糖尿病>skin': '糖尿病による血流や感覚の低下が、皮膚の損傷を起こしやすくしている',
      'u:認知症>delirium': '認知症があり、環境の変化でせん妄を起こしやすい',
      'u:認知症>fall': '認知症により危険の判断が難しく、転倒の危険が高い',
      'u:認知症>knowledge': '認知症により、説明を覚えておくことが難しい',
      'u:認知症>selfcare': '認知症により、身の回りの動作の手順がわかりにくくなっている',
      'u:骨折>pain': '骨折による組織の損傷が痛みを生じさせている',
      'u:骨折>mobility': '骨折と治療上の制限により、移動の能力が低下している',
      'u:骨折>vte': '骨折と安静により、下肢の静脈の血流が滞りやすくなっている',
      'u:がん>nutrition': 'がんとその治療により、体の消耗が進み、食事の摂取量が減っている',
      'u:がん>anxiety': 'がんという病気や今後の治療が、不安の大きな要因となっている',
      'u:がん>pain': 'がんの進行が痛みの原因となっている',
      'u:腎機能障害>fluid': '腎臓の働きの低下により、水分や電解質のバランスが崩れやすい'
    };
    // 結び・つなぎの言い方（同じ言い回しが続かないよう、順に使い分ける）
    const AP_ENDS = ['と考えられる', 'と判断できる', 'とアセスメントできる', 'と推察される'];
    const AP_CAUSE_HEADS = ['その背景には', 'この要因として', 'これには'];

    // 定型文の追加（修正提案の「定型文：」行）。js/21 が取り込んだものをここで使う。
    function apPhrasesOf(key) {
      const base = AP_PHRASES[key] || null;
      const extra = (typeof CTX_PHRASE_EXTRA !== 'undefined' ? CTX_PHRASE_EXTRA : []).filter(p => p.key === key);
      if (!base && !extra.length) return null;
      const out = { interp: [...((base && base.interp) || [])], strength: [...((base && base.strength) || [])], risk: [...((base && base.risk) || [])], care: [...((base && base.care) || [])] };
      extra.forEach(p => { if (out[p.type]) out[p.type].push(p.text); });
      return out;
    }
    function apEdge(a, b) {
      const extra = (typeof CTX_PHRASE_EXTRA !== 'undefined' ? CTX_PHRASE_EXTRA : []).find(p => p.type === 'edge' && p.key === `${a}>${b}`);
      if (extra) return extra.text;
      const v = AP_EDGE[`${a}>${b}`];
      return Array.isArray(v) ? v[0] : v || '';
    }
    // 因果の文の条件（原因の記録がその条件に合うときだけ使う）
    function apEdgeFits(a, b, factText) {
      const v = AP_EDGE[`${a}>${b}`];
      return !Array.isArray(v) || v[1].test(String(factText || '').normalize('NFKC'));
    }
    // 欲求ごとに見る概念（ヘンダーソンの14の基本的欲求）
    const AP_NEED_CONCEPTS = {
      1: ['resp', 'circulation'], 2: ['nutrition', 'swallow', 'nausea', 'glucose', 'fluid'], 3: ['bowel', 'urine', 'fluid'],
      4: ['mobility', 'pain', 'fall', 'joint', 'immobility', 'vte'], 5: ['sleep', 'delirium'], 6: ['selfcare'], 7: ['infection'],
      8: ['skin', 'selfcare'], 9: ['fall', 'infection', 'delirium', 'vte', 'drain'], 10: ['anxiety', 'family', 'neuro'],
      11: ['u:信仰・価値観'], 12: ['u:役割・仕事', 'family'], 13: ['u:楽しみ・気分転換'], 14: ['knowledge']
    };
    const AP_NORMAL_CUE = /なし|無し|良好|問題な|自立|できる|できた|できて|可能|保たれ|安定|正常|基準値内|眠れた|眠れまし|熟睡|全量|10割|排便あり|排ガスあり|清明|消失|改善|自分で/;
    // 解釈の言い方の選び方：記録の言葉に合う言い方（[文, 条件]）を優先し、なければ条件のない言い方から選ぶ
    function apPickFor(list, text, seed) {
      const hit = (list || []).find(v => Array.isArray(v) && v[1].test(text));
      if (hit) return hit[0];
      const plain = (list || []).filter(v => !Array.isArray(v));
      return plain.length ? plain[apHash(seed) % plain.length] : (list && list.length ? (Array.isArray(list[0]) ? list[0][0] : list[0]) : '');
    }
    // 記録の一文から、その概念を述べている部分（文・読点の区切り）だけを取り出す
    function apClause(text, key) {
      const c = (typeof CTX_CONCEPTS !== 'undefined' ? CTX_CONCEPTS : []).find(x => x.key === key);
      let t = String(text || '').normalize('NFKC').replace(/^\s*[\[［【][^\]］】]{1,10}[\]］】]\s*/, '').replace(/^[^:：「」、。]{1,10}[:：]\s*/, '').trim();
      // 【項目】で区切られた記録は、項目ごとの区切りとして扱う（「…【症状】胃のむかつき感あり」→「胃のむかつき感あり」）
      t = t.replace(/\s*【([^】]{1,8})】\s*/g, '。$1は').replace(/^。+/, '');
      if (!c) return t;
      const re = c.bad || c.re;
      const sents0 = t.split(/(?<=。)/).map(x => x.trim()).filter(Boolean);
      // v.300: 予防の処置・薬だけを述べた文（「制吐薬の前投薬を実施」）より、症状そのものを述べた文を先に選ぶ
      const prevOnly = x => /前投薬|予防(?:的|のため|投与)/.test(x) && !/悪心|嘔気|吐き気|嘔吐|むかつ|気持ち悪|痛|発熱|息苦/.test(x);
      const sents = [...sents0.filter(x => !prevOnly(x)), ...sents0.filter(prevOnly)];
      let sent = (typeof ctxFact === 'function' && sents.find(x => ctxFact(x).abnormal.has(key))) || sents.find(x => re.test(x)) || sents.find(x => c.re.test(x)) || t;
      sent = sent.replace(/。$/, '');
      if (sent.length > 30) {
        const segs = sent.split('、');
        // その概念の異常を最も強く示す区切りを選ぶ（数値の大きさ・「痛い」「できない」などの言い方）
        const sc = x => (typeof ctxFact === 'function' ? (ctxFact(x).abnormal.has(key) ? 3 : -3) : 0) + (re.test(x) ? 2 : c.re.test(x) ? 1 : -9) + (/(?:^|[^\d.])(?:[4-9]|10)(?:[^\d.]|$)/.test(x) ? 1 : 0) + (/痛い|強い|つらい|辛い|眠れな|できな|ない$|困難/.test(x) ? 1 : 0);
        let i = 0; segs.forEach((x, k) => { if (sc(x) > sc(segs[i])) i = k; });
        let out = segs[i];
        if (out.length < 10 && segs[i + 1]) out += '、' + segs[i + 1];
        if (out.length < 10 && i > 0) out = segs[i - 1] + '、' + out;
        sent = out;
      }
      let res = sent.replace(/[「」]/g, '').replace(/と(?:話す|話した|言う|訴える|発言)$/, '').trim();
      // 切り出しで閉じなくなった括弧を閉じる
      const op = (res.match(/[（(]/g) || []).length - (res.match(/[）)]/g) || []).length;
      if (op > 0) res += '）'.repeat(op);
      return res;
    }
    // 改善の言い方。「減少・少量」は症状（咳・痰・痛み・浮腫・吐き気・排液）に付いたときだけ改善とみなす（「活動量の減少」は改善ではない）
    const AP_IMPROVING = /できるようになっ|正しくでき|改善|軽快|軽減|軽度と(?:なっ|な|して)|軽度に(?:なっ|改善)|治まっ|おさまっ|落ち着いて|和らい|楽になっ|軽くなっ|消失|回復して|(?:咳|痰|浮腫|むくみ|嘔気|吐き気|痛み|疼痛|排液|ふらつき)[^、。]{0,4}?(?:は|も)?(?:減少|少量|減っ|少ない|わずか|ほとんどない|ほぼない)|安定/;
    // 値がこの範囲なら、その概念の状態は「保たれている（軽度）」とみなす（NRS 1〜2 の痛みを「動くことをためらう」と読まない）
    const AP_OK_VALUE = [
      { key: 'pain', re: /NRS\s*[:：]?\s*(\d{1,2})/, ok: v => v <= 2 },
      { key: 'resp', re: /SpO2\s*[:：]?\s*(\d{2,3})/, ok: v => v >= 95 },
      { key: 'infection', re: /(?:BT|体温|KT)\s*[:：]?\s*(3\d\.\d)/, ok: v => v < 37.5 },
      { key: 'nutrition', re: /(\d{1,2})\s*割/, ok: v => v >= 8 }
    ];
    function apValueOk(part, key) {
      const r = AP_OK_VALUE.find(x => x.key === key);
      if (!r) return false;
      const all = [...String(part).matchAll(new RegExp(r.re.source, 'g'))].map(m => Number(m[1]));
      return all.length > 0 && all.every(r.ok);
    }
    const AP_WORSE = /悪化|増強|増加|出現|続いて|続く|不安定/;
    // 難しさ・つまずきを示す言い方（これを含む記録は強みの根拠にしない）
    const AP_DIFFICULT = /頭に入らない|覚えられな|間違え|できな|難し|わから|面倒|自信がない|不安|怖/;
    // 心理・理解・家族・痛み・睡眠に関わる概念（本人の言葉が原因や結果の根拠になってよいもの）
    const AP_PSY = new Set(['anxiety', 'knowledge', 'family', 'pain', 'sleep', 'u:役割・仕事', 'u:楽しみ・気分転換', 'u:信仰・価値観']);
    // 時系列の位置：入院前 < 入院N日目（手術のある記録では術前） < 術後N日目
    function apTime(f, pool) {
      if (!f || f.day === null || f.day === undefined) return -5000;
      if (f.day <= -50) return f.day - 1000;
      const t = String((f.item && f.item.timestamp) || '');
      if (/術前|手術前/.test(t)) return f.day - 1000;
      const post = /術後|手術当日|POD/.test(t);
      const surgical = (pool || []).some(g => /術後|手術当日|POD/.test(String((g.item && g.item.timestamp) || '')));
      return post ? f.day : surgical ? f.day - 1000 : f.day;
    }
    function apHash(s) { let h = 0; String(s).split('').forEach(c => { h = (h * 31 + c.charCodeAt(0)) >>> 0; }); return h; }
    function apPick(list, seed) { return list && list.length ? list[apHash(seed) % list.length] : ''; }

    // 欲求の記録から、解釈・原因・強み・予測の文を組み立てる。cite(id) は記録の番号（O-3 など）を返す関数。
    // done は、ほかの段落ですでに述べた概念（同じことを二度書かない）。
    function apComposeNeed(items, needId, cite = () => '', opts = {}) {
      const keys = AP_NEED_CONCEPTS[needId] || [];
      if (!keys.length || typeof ctxFact !== 'function') return [];
      const facts = (items || []).filter(i => i && !i.deleted && (i.type === 's' || i.type === 'o')).map(i => ctxFact(i));
      const latest = facts.reduce((m, f) => (f.day !== null && f.day > m ? f.day : m), -999);
      const recent = f => (f.day === null ? -500 : f.day);
      const clip0 = t => (typeof focusClip === 'function' ? focusClip(t, 20) : String(t).slice(0, 36));
      // 患者の言葉は「」で囲む（記録の言葉をそのまま引用していることがわかるように）
      const clip = (t, f) => (f && f.type === 's' && !/^[「『]/.test(String(t).trim()) ? `「${clip0(t)}」` : clip0(t));
      // その概念を主に述べている記録か（概念の語が文に占める割合）
      const focusOf = (f, k) => { const c = CTX_CONCEPTS.find(x => x.key === k); if (!c) return 0; const m = f.text.match(new RegExp(c.re.source, 'g')) || []; return m.join('').length / Math.max(8, f.text.length); };
      const out = [], used = new Set(), seed = `${needId}:${facts.length}:${opts.seed || ''}`;
      const meta = []; // 文ごとの部品（○×の評価に使う）
      const allPool = (Array.isArray(opts.allItems) && opts.allItems.length ? opts.allItems : items || []).filter(i => i && !i.deleted).map(i => ctxFact(i));
      const interpParts = {}; // 解釈に使った記録の部分（援助の言い方を選ぶのに使う）
      const emit = (text, keys) => { out.push(text); meta.push({ text, keys }); };
      let endIdx = apHash(seed) % AP_ENDS.length;
      const end = () => AP_ENDS[(endIdx++) % AP_ENDS.length];
      const label = k => (CTX_CONCEPTS.find(c => c.key === k) || {}).label || k;
      // ×が付いた言い方は使わない（すべてに×が付いたときは、その種類の文を出さない）
      const ok = key => !(typeof ctxFeedbackOf === 'function' && ctxFeedbackOf(key) < 0);
      const apProf = typeof kwProfileFromText === 'function' ? kwProfileFromText((items || []).filter(i => i && !i.deleted).map(i => String(i.text || '')).join('\n')) : null;
      const nonSurg = !!apProf && !apProf.surgical;
      const pickOk = (list, type, k, text, sd) => {
        const usable = (list || []).filter(v => ok(`p:${type}:${k}:${Array.isArray(v) ? v[0] : v}`));
        const v = text !== undefined ? apPickFor(usable, text, sd) : apPick(usable, sd);
        // v.310: 手術をしていない患者には、創の語を外す（「創の治癒や回復が遅れる」→「回復が遅れる」）
        if (typeof v === 'string' && nonSurg) return v.replace(/創の治癒や回復/g, '回復').replace(/創の治癒の遅れや感染しやすさ、/g, '感染しやすさや').replace(/創の治癒の遅れや/g, '').replace(/創部・刺入部/g, '刺入部など').replace(/創部や/g, '');
        return v;
      };
      // 1. 解釈と原因：異常のある概念ごとに、最も新しく、その概念を主に述べた記録を一つ選ぶ
      const abnormalKeys = keys.filter(k => facts.some(f => f.abnormal.has(k)));
      abnormalKeys.slice(0, 3).forEach((k, n) => {
        const P = apPhrasesOf(k);
        if (!P || !P.interp.length || (opts.done && opts.done.has(k))) return;
        // v.300: 予防のために行った処置・薬（「制吐薬の前投薬」）だけの記録は、その症状がある根拠にしない
        const AP_PREVENT = /前投薬|予防(?:的|のため|投与)|予防として/;
        const AP_SYMPTOM = /悪心|嘔気|吐き気|嘔吐|むかつ|気持ち悪|痛|発熱|息苦|しびれ|かゆ|眠れ/;
        // 「〜のリスクがある」「〜が課題である」など、記録に書かれた見立て（評価の文）は、今の状態の根拠にしない
        const AP_OPINION = /リスク(?:が|も)?(?:ある|高い)|おそれがある|可能性がある|予測され|課題(?:である|がある)?$|と考え(?:る|られる)|と思われる|関与し|が関係し|が影響し|が原因/; // v.326: the writer's inference (「〜も関与している」) is not a finding
        const cand = facts.filter(f => f.abnormal.has(k) && !used.has(f.id) && !(AP_PREVENT.test(apClause(f.text, k)) && !AP_SYMPTOM.test(apClause(f.text, k))) && !AP_OPINION.test(apClause(f.text, k))).sort((a, b) => (2 * recent(b) + 3 * focusOf(b, k)) - (2 * recent(a) + 3 * focusOf(a, k)) || a.concepts.size - b.concepts.size);
        const f = cand[0];
        if (!f) return;
        // 同じ概念で、別の言い方（解釈）に当たる記録がもう一つあれば、それも述べる（HbA1c の高値と低血糖の出現は別のこと）
        const v1 = apPickFor(P.interp, apClause(f.text, k), seed + k);
        // 2つ目の記録は、その概念を主に述べている記録に限る（「咳すると痛い」は痛みの記録であって、痰の記録ではない）
        const mainK = g => [...g.abnormal].every(x => focusOf(g, k) >= focusOf(g, x));
        const f2 = cand.slice(1).filter(mainK).find(g => { const v = apPickFor(P.interp, apClause(g.text, k), seed + k); return Array.isArray(P.interp.find(x => Array.isArray(x) && x[0] === (Array.isArray(v) ? v[0] : v))) && (Array.isArray(v) ? v[0] : v) !== (Array.isArray(v1) ? v1[0] : v1); });
        if (f2 && n < 2) { used.add(f2.id); const p2 = apClause(f2.text, k); const v2 = apPickFor(P.interp, p2, seed + k); if (!(AP_IMPROVING.test(p2) && !AP_WORSE.test(p2))) emit(`${clip(p2, f2)}${cite(f2.id)}より、${Array.isArray(v2) ? v2[0] : v2}${end()}。`, [`p:interp:${k}:${Array.isArray(v2) ? v2[0] : v2}`]); }
        used.add(f.id);
        const part = apClause(f.text, k);
        // 最新の記録が改善を示しているとき（値が保たれている範囲のときも）は、改善の向きとして書く
        if (k !== 'drain' && ((AP_IMPROVING.test(part) && !AP_WORSE.test(part)) || apValueOk(part, k))) {
          // 値が保たれている範囲にあるだけ（比べる値がない）ときは「改善」とは書かず、現時点の程度として書く
          const improving = AP_IMPROVING.test(part) && !AP_WORSE.test(part);
          const okText = { pain: '疼痛は軽度にとどまっているが、体動時の変化や鎮痛の効果を継続して評価する必要がある', resp: '酸素化は保たれている', infection: '発熱は認められていない', nutrition: '食事は概ね摂取できている' }[k] || `${label(k)}に関する状態は現時点では保たれている`;
          if (ok(`p:improving:${k}`)) emit(`${clip(part, f)}${cite(f.id)}より、${improving ? `${label(k)}に関する状態は改善に向かっている${end()}` : okText}。`, [`p:improving:${k}`]);
          return;
        }
        // 室内気で測った値には、酸素投与下の言い方を当てない
        let ip = pickOk(P.interp, 'interp', k, k === 'resp' && /室内気|ルームエア|room\s*air|\bRA\b/i.test(part) ? part.replace(/(?:酸素|O2)[^、。]*/g, '') : part, seed + k);
        // 術後早期（術後3日目まで）の WBC・CRP の上昇は、手術侵襲による炎症反応として読み、感染とは決めない
        if (k === 'infection' && /CRP|WBC|白血球/.test(part) && f.day !== null && f.day >= 0 && f.day <= 3 && /術後|手術当日|帰室/.test(String((f.item && f.item.timestamp) || '') + f.text)) ip = '手術侵襲による炎症反応が考えられるが、創部や腹腔内の感染との区別のため推移を観察する必要がある';
        if (!ip) return;
        const ipText = Array.isArray(ip) ? ip[0] : ip;
        interpParts[k] = part;
        emit(`${clip(part, f)}${cite(f.id)}より、${ipText}${end()}。`, [`p:interp:${k}:${ipText}`]);
        // その後の記録で改善が見られれば、学習・回復の成果として続けて述べる（悪いことだけを書かない）
        const cRe = (CTX_CONCEPTS.find(c => c.key === k) || {}).re;
        const pool = Array.isArray(opts.allItems) && opts.allItems.length ? opts.allItems.filter(i => i && !i.deleted && (i.type === 's' || i.type === 'o')).map(i => ctxFact(i)) : facts;
        // 改善の記録は、解釈に使った言い方の手がかり語（例：手技・単位）を含むものに限る（別の事柄の改善を結び付けない）
        const hint = (P.interp.find(x => Array.isArray(x) && x[0] === ipText) || [])[1];
        const later = hint && pool.filter(g => g.day !== null && f.day !== null && g.day > f.day && hint.test(g.text) && !g.abnormal.has(k) && AP_IMPROVING.test(g.text)).sort((a, b) => recent(b) - recent(a))[0];
        if (later) { used.add(later.id); const lt = (String(later.text).normalize('NFKC').split('。').find(x => hint.test(x)) || later.text).trim(); const ltc = clip(lt, later); const ltv = /た$/.test(ltc) ? ltc.replace(/った$/, 'っており').replace(/([^っ])た$/, '$1ており') : `${ltc}と`; out[out.length - 1] += `一方、${ltv}${cite(later.id)}、その後は改善がみられている。`; }
        // 原因：この概念を起こす側の記録（注意機構で選ぶ）と、その因果の定型文
        if (typeof ctxFactorsFor === 'function') {
          const fx = ctxFactorsFor(label(k), Array.isArray(opts.allItems) && opts.allItems.length ? opts.allItems : items, 3, [k]).filter(x => !used.has(x.id) || x.id === undefined);
          const withPhrase = fx.map(x => ({ x, keyA: (CTX_CONCEPTS.find(c => x.label.split('・').includes(c.label) || c.label === x.label) || {}).key }))
            .map(o => ({ ...o, ph: o.keyA ? apEdge(o.keyA, k) : '' })).filter(o => o.ph && ok(`e:${o.keyA}>${k}`) && apEdgeFits(o.keyA, k, o.x.fact) && !((AP_IMPROVING.test(o.x.fact) && !AP_WORSE.test(o.x.fact))))
            // 原因は結果より後の記録にしない（術前の「怖いね」の原因に術後の痛みを置かない）。体の変化の原因は、本人の言葉ではなく観察の記録から選ぶ
            // v.300: 原因の記録が「軽度」「8割摂取」など、強く影響していないことを示すときは、原因として述べない
            .filter(o => !/軽度|軽い|[6-9]割摂取|全量摂取|良好|問題な/.test(apClause(o.x.fact, o.keyA)))
            .filter(o => { const src = (allPool.find(g => g.id === o.x.id) || null); if (!src) return true; if (apTime(src, allPool) > apTime(f, allPool)) return false; return src.type !== 's' || AP_PSY.has(o.keyA) || AP_PSY.has(k); });
          if (withPhrase.length) {
            const o = withPhrase[0];
            // v.311: 原因のつながりは推論。病気・薬など背景から一般的な作用を当てはめるだけのとき（u:）は「可能性がある」にとどめる
            const t = `${AP_CAUSE_HEADS[n % AP_CAUSE_HEADS.length]}、${o.x.label}（${clip0(apClause(o.x.fact, o.keyA))}${cite(o.x.id)}）があり、${o.ph}${/^u:/.test(o.keyA) ? '可能性がある' : 'と考える'}。`;
            out[out.length - 1] += t; meta.push({ text: t, keys: [`e:${o.keyA}>${k}`, `f:${k}<${o.keyA}`] });
          }
        }
      });
      // 1b. ほかの欲求の記録：この欲求の概念に因果でつながる記録（排泄の「夜間トイレに2回」→ 睡眠）。この欲求に異常の記録がないときだけ、一文で示す
      if (!out.length && Array.isArray(opts.allItems)) {
        const own = new Set((items || []).map(i => i && i.id));
        const others = opts.allItems.filter(i => i && !i.deleted && !own.has(i.id) && (i.type === 's' || i.type === 'o')).map(i => ctxFact(i));
        const hit = keys.map(k => {
          const spec = f => [...f.abnormal].some(a => Array.isArray(AP_EDGE[`${a}>${k}`]) && apEdgeFits(a, k, f.text)) ? 1 : 0;
          // ほかの欲求の記録は、条件付きの（記録の言葉で確かめられる）因果だけでつなぐ（広い因果で結ぶと無関係な記録を拾う）
          const cand = others.filter(f => [...f.abnormal].some(a => Array.isArray(AP_EDGE[`${a}>${k}`]) && apEdgeFits(a, k, f.text) && ok(`e:${a}>${k}`) && (f.type !== 's' || AP_PSY.has(a)))).sort((a, b) => recent(b) - recent(a))[0];
          if (!cand) return null;
          const a = [...cand.abnormal].find(x => Array.isArray(AP_EDGE[`${x}>${k}`]) && apEdgeFits(x, k, cand.text));
          return { k, f: cand, a };
        }).find(Boolean);
        if (hit) emit(`${clip(apClause(hit.f.text, hit.a), hit.f)}${cite(hit.f.id)}より、${apEdge(hit.a, hit.k).replace(/(?:可能性がある|ている|ていた)$/, m => m === '可能性がある' ? '' : m)}可能性がある。`, [`e:${hit.a}>${hit.k}`]);
      }
      // 2. 強み：保たれている記録（正常・自立・できている）
      const strengths = [];
      keys.forEach(k => {
        if (abnormalKeys.includes(k) || strengths.length >= 2) return;
        const P = apPhrasesOf(k);
        if (!P || !P.strength.length) return;
        const f = facts.filter(x => x.concepts.has(k) && !x.abnormal.size && !x.negated.has(k) && AP_NORMAL_CUE.test(apClause(x.text, k)) && !AP_DIFFICULT.test(x.text) && !used.has(x.id)).sort((a, b) => (recent(b) + 3 * focusOf(b, k)) - (recent(a) + 3 * focusOf(a, k)))[0];
        if (!f || (latest > -999 && f.day !== null && f.day < latest - 3)) return;
        if (facts.some(x => apTime(x, allPool) >= 0) && apTime(f, allPool) < -500) return; // 術後の記録があるのに、術前の記録を今の強みにしない
        // 「特になし」だけの記録は強みの根拠にしない（何もないことは、大切にしているものがある証拠ではない）
        if (/^(?:[^：:]{0,8}[：:])?\s*(?:特に)?(?:なし|ない|無し)$/.test(apClause(f.text, k).trim()) || apClause(f.text, k).trim().length < 5) return;
        // 信仰・楽しみ・役割・家族・理解のように「あること」が強みになる概念では、「〜はなし」は強みではない
        if (/^(?:u:|family|knowledge|selfcare)/.test(k) && /(?:は|が|も)?(?:なし|ない|無し|いない)$/.test(apClause(f.text, k).trim())) return;
        const st = pickOk(P.strength, 'strength', k, undefined, seed + 's' + k);
        if (!st) return;
        used.add(f.id);
        strengths.push({ t: `${clip(apClause(f.text, k), f)}${cite(f.id)}より、${st}。これは強みである`, key: `p:strength:${k}:${st}` });
      });
      if (strengths.length) emit(strengths.map(x => x.t).join('。') + '。', strengths.map(x => x.key));
      // 3. 予測：異常のある概念の「この状態が続くと」
      const riskParts = abnormalKeys.slice(0, 2).map(k => ({ k, P: apPhrasesOf(k) })).filter(o => o.P && o.P.risk.length)
        .map((o, n) => { const r = pickOk(o.P.risk, 'risk', o.k, undefined, seed + 'r' + n); return r ? { key: `p:risk:${o.k}:${r}`, r: r.replace(/^このままでは、?/, '').replace(/^[^、。]{0,16}が(?:続く|長引く|進む|悪化する|強いまま)(?:と|だと)、?/, '').replace(/^[^、。]{0,20}(?:すると|ままだと|だと)、/, '') } : null; }).filter(Boolean);
      const risks = riskParts.filter((x, i, a) => a.findIndex(y => y.r === x.r) === i);
      if (risks.length) emit(`この状態が続くと、${risks.map(x => x.r.replace(/おそれがある$/, 'おそれがあり')).join('、').replace(/おそれがあり$/, 'おそれがある')}。`, risks.map(x => x.key));
      // 4. 援助の方向性：異常のある概念の中で最も優先するもの（最初の概念）
      const careK = abnormalKeys.find(k => { const P = apPhrasesOf(k); return P && P.care && P.care.length && interpParts[k]; });
      const careV = careK ? pickOk(apPhrasesOf(careK).care, 'care', careK, interpParts[careK], seed + 'c') : '';
      const careS = Array.isArray(careV) ? careV[0] : careV;
      if (careS) emit(`${careS}。`, [`p:care:${careK}:${careS}`]);
      // 5. 病気ごとの見るべき観点のうち、記録にないもの
      if (opts.record !== undefined) apMissingViews(opts.record, needId).forEach(v => emit(v.text, v.keys));
      out.meta = meta;
      return out;
    }
    // ==========================================================================
    // 病気ごとの「見るべき観点の型」（v.289）。記録に病名があり、その欲求で見るべき観点の記録がないとき、
    // 「〜の記録がないため、確認して判断を確かにする」と示す。観点は修正提案の「観点：」行で足せる。
    // 各観点：[欲求の番号, 確認する内容, 記録にあればよい語（正規表現）, 理由（「〜が」の前に置ける言い切り）]
    // ==========================================================================
    const AP_DISEASE_VIEWS = [
      // v.303: 転子部骨折の骨接合術（γネイルなど）の患者に、頸部骨折・人工骨頭の名前と脱臼の観点を出さない（names：記録に合う呼び名、5番目：その観点が当てはまる記録）
      { name: '大腿骨頸部骨折・人工骨頭置換術', re: /大腿骨(?:頸部|頚部|転子部)?骨折|人工骨頭|人工股関節|THA|BHA/, names: [[/頸部|頚部|人工骨頭|人工股関節|THA|BHA/, '大腿骨頸部骨折・人工骨頭置換術'], [/転子部/, '大腿骨転子部骨折'], [/./, '大腿骨骨折']], views: [
        [4, '脱臼を防ぐ肢位の理解と実施', /脱臼|肢位|外転枕|内旋|内転/, '股関節を深く曲げる・内側にひねる姿勢で人工骨頭が脱臼しやすい', /人工骨頭|人工股関節|THA|BHA/],
        [4, '荷重の指示と守れているか', /荷重|免荷/, '骨折や手術の部位に応じて荷重の制限が指示される'],
        [9, '下肢の腫脹・痛み・左右差（深部静脈血栓症の徴候）', /腫脹|ホーマンズ|ダイマー|弾性|左右差/, '下肢の手術後と安静は、深部静脈血栓症を起こしやすい'],
        [9, '転倒歴と転倒の危険の評価', /転倒/, '受傷の原因が転倒であることが多く、再転倒で再び骨折するおそれがある'],
        [5, '夜間の睡眠と見当識', /眠|せん妄|見当識/, '高齢者の骨折・手術後はせん妄を起こしやすい'],
        [3, '排便の状況', /排便|便秘/, '安静と鎮痛薬の使用で便秘になりやすい']] },
      { name: '胃がんの術後（胃切除）', re: /胃(?:全摘|切除|がん|癌)|幽門側胃|噴門側胃/, views: [
        [2, 'ダンピング症状（食後の冷汗・動悸・めまい・腹痛）', /ダンピング|冷汗|動悸|めまい/, '胃の切除後は、食べたものが急に腸に流れてダンピング症状が起こりやすい'],
        [2, '食事の摂取量・回数と食べ方', /摂取|分割|割|食事/, '胃の容量が減り、一度に食べられる量が少なくなる'],
        [9, 'ドレーン排液の量と性状', /排液|ドレーン/, '吻合部の縫合不全や出血は、排液の変化で早く見つけられる'],
        [14, '退院後の食事の工夫（少量ずつ・ゆっくり・よく噛む）の理解', /少量|分割|ゆっくり|よく噛|食事指導|栄養指導/, '退院後も食事の工夫を自分で続ける必要がある']] },
      { name: '大腸がんの術後', re: /大腸(?:がん|癌)|結腸(?:がん|癌|切除)|直腸(?:がん|癌|切除)|S状結腸/, views: [
        [3, '排ガス・排便と腹部の状態', /排ガス|排便|腸蠕動|腸音|腹部膨満/, '腸の手術後は腸の動きが一時的に低下し、腸閉塞を起こすことがある'],
        [9, '縫合不全の徴候（発熱・腹痛・排液の性状）', /排液|ドレーン|腹痛|発熱/, '腸をつないだ部分の縫合不全は、術後数日たってから起こることがある'],
        [2, '食事開始後の腹部症状（張り・吐き気・腹痛）', /腹部膨満|腹痛|嘔気|吐き気|食事/, '食事の再開で腹部症状が出ることがある']] },
      { name: '心不全', re: /心不全/, views: [
        [2, '体重の変化と水分の出入り（IN/OUT）・浮腫', /体重|IN|OUT|浮腫|尿量/, '心不全では体に水分がたまりやすく、体重の増加が悪化の早いサインになる'],
        [1, '呼吸困難・起座呼吸・SpO2', /呼吸困難|起座|息切れ|SpO2/, '肺に水分がたまると、横になると息苦しくなる'],
        [4, '活動したときの症状（息切れ・脈拍の変化）', /労作|歩行|活動|リハビリ/, '心臓の予備力に合わせて、活動の量を決める必要がある'],
        [14, '塩分・水分の制限と内服の理解', /塩分|水分制限|飲水制限|内服|服薬/, '退院後の自己管理が、再入院を防ぐ鍵になる']] },
      { name: '肺炎', re: /肺炎/, views: [
        [1, 'SpO2・呼吸数・痰の量と性状', /SpO2|呼吸数|痰/, '肺炎では酸素化の低下と痰の増加が起こる'],
        [7, '体温と炎症の値（WBC・CRP）の推移', /体温|BT|CRP|WBC/, '治療の効果は、熱と炎症の値の推移で確かめる'],
        [2, '飲み込みの状態（むせ・誤嚥）', /むせ|嚥下|誤嚥/, '高齢者の肺炎は、誤嚥が原因のことが多い'],
        [2, '水分の摂取と脱水の徴候', /水分|脱水|口渇|尿量/, '発熱と呼吸の増加で水分が失われやすい']] },
      { name: '脳梗塞・脳出血', re: /脳梗塞|脳出血|くも膜下出血|脳卒中/, views: [
        [4, '麻痺の部位と程度（MMTなど）', /麻痺|MMT/, '麻痺の程度で、できる動作と必要な援助が決まる'],
        [2, '飲み込みの機能（むせ・嚥下評価）', /嚥下|むせ|誤嚥/, '脳の障害で飲み込む機能が低下していることがある'],
        [10, '言葉の障害とコミュニケーションの方法', /構音|失語|会話|言語/, '言葉の障害があると、気持ちや要求を伝えにくい'],
        [1, '血圧の推移', /血圧|BP/, '急性期は血圧の管理が再発や悪化の予防に重要である']] },
      { name: 'COPD・慢性呼吸器疾患', re: /COPD|慢性閉塞性肺疾患|肺気腫|間質性肺炎/, views: [
        [1, '呼吸困難の程度・SpO2・酸素の量', /呼吸困難|息切れ|SpO2|酸素/, '慢性の呼吸器疾患では、もともと呼吸の予備力が少ない'],
        [2, '栄養状態（体重・食事量）', /体重|BMI|Alb|食事/, '呼吸に多くのエネルギーを使い、痩せやすい'],
        [14, '呼吸法・在宅酸素・吸入の理解', /口すぼめ|呼吸法|在宅酸素|HOT|吸入/, '退院後の呼吸の自己管理が、増悪を防ぐ']] },
      { name: '糖尿病', re: /糖尿病|DM(?![A-Za-z])/, views: [
        [2, '血糖値と食事の摂取量', /血糖|BS|HbA1c/, '食事量と治療の変化で血糖値が変動しやすい'],
        [8, '足の観察（傷・感覚・血流）', /足|フットケア|しびれ|感覚/, '神経障害と血流の低下で、足の傷に気づきにくく治りにくい'],
        [14, '低血糖の症状と対処の理解', /低血糖/, '治療中は低血糖を起こすことがあり、自分で気づいて対処する必要がある']] },
      { name: '化学療法', re: /化学療法|抗がん剤|抗癌剤|寛解導入|シスプラチン|シタラビン/, views: [
        [7, '白血球・好中球の値と発熱', /WBC|好中球|白血球|発熱|体温/, '骨髄抑制の時期は感染を起こしやすい'],
        [9, '血小板の値と出血の徴候', /血小板|Plt|PLT|出血/, '血小板が減ると出血しやすくなる'],
        [2, '吐き気・口内炎と食事の摂取量', /嘔気|吐き気|口内炎|口腔|摂取/, '副作用で食事が摂りにくくなる'],
        [10, '治療や外見の変化（脱毛など）への思い', /不安|脱毛|怖|気持ち/, '治療の副作用や外見の変化は、心理的な負担になる']] },
      { name: 'パーキンソン病', re: /パーキンソン/, views: [
        [4, '歩行の様子（すくみ足・小刻み歩行）と転倒', /すくみ|小刻み|突進|歩行|転倒/, '歩行の障害で転倒しやすい'],
        [2, '飲み込みの状態', /嚥下|むせ|誤嚥/, '病気の進行で飲み込む機能が低下しやすい'],
        [3, '排便の状況', /排便|便秘/, '自律神経の障害と薬の影響で便秘になりやすい'],
        [14, '薬を飲む時間と効き方（薬の効果が切れる時間）', /内服|服薬|レボドパ|オフ/, '薬の飲み方で、動ける時間が大きく変わる']] },
      { name: '認知症', re: /認知症|アルツハイマー|HDS-R|MMSE/, views: [
        [10, '理解の程度と伝わりやすい伝え方', /理解|会話|HDS|MMSE|伝わ/, '説明の伝え方を本人に合わせる必要がある'],
        [9, '夜間の言動・見当識（せん妄の重なり）', /せん妄|見当識|夜間|不穏/, '入院による環境の変化で、せん妄が重なりやすい'],
        [12, '家族の介護の状況と退院後の生活の場', /家族|介護|施設|同居/, '退院後の生活を支える体制を早くから考える必要がある']] },
      { name: '産褥', re: /産褥|分娩|出産|帝王切開|褥婦/, views: [
        [3, '悪露の量・性状と子宮の戻り（子宮底）', /悪露|子宮底|子宮復古/, '産後は子宮の戻りと悪露で回復を確かめる'],
        [2, '授乳の様子と乳房の状態', /授乳|乳房|母乳|乳頭/, '授乳がうまくいくかは、母子双方の状態に関わる'],
        [10, '育児への思いと気分の変化', /育児|不安|涙|気分|マタニティ/, '産後は気分が落ち込みやすい時期である']] },
      { name: '小児の喘息', re: /喘息/, views: [
        [1, '喘鳴・呼吸数・SpO2・陥没呼吸', /喘鳴|呼吸数|SpO2|陥没/, '発作の程度は、呼吸の様子と酸素化で判断する'],
        [14, '吸入の方法と発作時の対応（家族も含めて）', /吸入|発作時|ピークフロー/, '退院後の発作の予防と対応は、本人と家族が担う']] },
      { name: '腎不全・透析', re: /腎不全|透析|CKD/, views: [
        [2, '水分・塩分・カリウムの制限と守れているか', /水分|塩分|カリウム|飲水/, '腎臓の働きが落ちると、水分や電解質がたまりやすい'],
        [3, '尿量と体重の変化', /尿量|体重/, '水分のたまり具合は、尿量と体重で確かめる'],
        [9, 'シャントの状態（スリル・音）', /シャント|スリル/, 'シャントは透析を続けるために守る必要がある']] }
    ];
    function apMissingViews(recordText, needId) {
      const text = String(recordText || '').normalize('NFKC');
      const extra = typeof CTX_VIEW_EXTRA !== 'undefined' ? CTX_VIEW_EXTRA : [];
      const out = [];
      // v.306: 疾患の観点にも適用条件（名前の「産褥」「小児」など）を当てる（出産歴のある骨折の患者に産褥の観点を出さない）
      const prof = typeof kwProfileFromText === 'function' ? kwProfileFromText(text) : null;
      [...AP_DISEASE_VIEWS, ...extra].forEach(d => {
        if (!d.re.test(text)) return;
        if (prof && !kwApplies({ label: d.name, when: d.when }, prof)) return;
        const miss = d.views.filter(v => v[0] === needId && !v[2].test(text) && (!v[4] || v[4].test(text))).filter(v => !(typeof ctxFeedbackOf === 'function' && ctxFeedbackOf(`v:${d.name}:${v[1]}`) < 0));
        if (!miss.length) return;
        const shown = ((d.names || []).find(([re]) => re.test(text)) || [null, d.name])[1];
        out.push({ text: `${shown}では${miss[0][3]}が、${miss.map(v => v[1]).join('、')}の記録がないため、確認して判断を確かにする。`, keys: miss.map(v => `v:${d.name}:${v[1]}`) });
      });
      return out.slice(0, 2);
    }
if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, { apEdgeFits, AP_PHRASES, AP_EDGE, AP_NEED_CONCEPTS, AP_DISEASE_VIEWS, apComposeNeed, apPhrasesOf, apEdge, apMissingViews });
