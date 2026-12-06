// アセスメントの定型文（v.288）
// よく使うアセスメントの言い回しを「語の組み合わせ」で作る。文は次の部品の組み合わせでできている。
//   事実（記録の一文と番号） ＋ つなぎ（より／から） ＋ 解釈（概念ごとの定型文） ＋ 結び（と考えられる／と判断できる…）
//   原因の文：背景の概念 ＋ 記録の事実 ＋ 因果の定型文（「手術による組織の損傷が痛みを生じさせている」）
//   予測の文：概念ごとの「このままでは〜おそれがある」／強みの文：正常・保たれている事実 ＋ 概念ごとの強みの定型文
// 事実は注意機構（js/21）が記録から選ぶ。記録にない事実は書かない。定型文は修正提案の「定型文：」行で足せる。
    (window.APP_FILE_VERSIONS = window.APP_FILE_VERSIONS || {})['22'] = 'v.288'; // Version stamp (scripts/stamp-version.js)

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
        interp: ['ふらつきや動作の不安定さがあり、転倒しやすい状態にある'],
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
        interp: [['痰の喀出が十分にできず、気道の分泌物がたまりやすい', /痰|喀出|喀痰|湿性|ゴロ/], ['呼吸が浅く、肺が十分に広がっていない', /浅い|浅く|深呼吸|呼吸音.*減弱|無気肺/], ['息切れがあり、少しの活動でも呼吸の負担が大きい', /息切れ|息苦し|呼吸困難|労作時/], '換気や酸素化が十分でなく、呼吸の状態が不安定である'],
        strength: ['酸素化が保たれており、呼吸の状態は安定している', '自分で痰を出すことができ、気道の清浄化が保たれている'],
        risk: ['このままでは無気肺や肺炎を起こし、酸素化がさらに悪化するおそれがある', '呼吸の状態が悪化すると、活動の制限や回復の遅れにつながるおそれがある'],
        care: ['呼吸の状態を観察し、深呼吸や咳、体位の工夫で痰を出しやすくし、肺を広げる援助が必要である']
      },
      infection: {
        interp: ['炎症の所見があり、感染を起こしている、または起こしかけている可能性がある', '体温や炎症の値が高く、身体が炎症に反応している'],
        strength: ['発熱や炎症の所見がなく、感染の徴候はみられない', '創部の治癒が順調に進んでいる'],
        risk: ['感染が進むと、全身の状態が悪化し、創の治癒や回復が遅れるおそれがある'],
        care: ['体温や創部・刺入部の状態を継続して観察し、清潔を保って感染を防ぐ援助が必要である']
      },
      nutrition: {
        interp: [['栄養の状態を示す値が低く、体の蓄えが少ない状態にある', /Alb|アルブミン|TP|総蛋白|BMI|体重/], ['食欲が低下し、食事を摂る意欲が落ちている', /食欲/], '食事の摂取量が少なく、必要な栄養が満たされていない'],
        strength: ['食事を十分に摂取できており、回復に必要な栄養が保たれている', '食欲があり、自分で食事を摂れる力がある'],
        risk: ['栄養の不足が続くと、創の治癒の遅れや感染しやすさ、筋力の低下につながるおそれがある'],
        care: ['食べられない原因を確かめ、食事の形態や時間、補食の工夫で摂取量を増やす援助が必要である']
      },
      bowel: {
        interp: ['排便がなく、腸の動きが低下している', '便秘の状態にあり、腹部の不快感につながっている'],
        strength: ['排便があり、腸の動きは保たれている'],
        risk: ['便秘が続くと、腹部膨満や食欲の低下、腸閉塞につながるおそれがある'],
        care: ['排便の状況と腹部の状態を観察し、水分・活動・腹部のマッサージや緩下剤の使用で排便を整える援助が必要である']
      },
      urine: {
        interp: ['排尿のコントロールが十分でなく、排尿に援助が必要な状態にある', 'カテーテルの留置などにより、排尿の機能や感染に注意が必要な状態にある'],
        strength: ['自分で排尿でき、排尿の機能は保たれている'],
        risk: ['排尿の問題が続くと、尿路感染や皮膚のトラブル、夜間の転倒につながるおそれがある'],
        care: ['排尿の状況を観察し、排尿の自立と尿路感染の予防に向けた援助が必要である']
      },
      skin: {
        interp: ['皮膚が傷つきやすく、圧迫やずれによる損傷を起こしやすい状態にある', '皮膚に発赤や損傷があり、皮膚の統合性が損なわれている'],
        strength: ['皮膚の状態は保たれており、損傷はみられない'],
        risk: ['このままでは褥瘡や皮膚の損傷が起こり、治癒に長い時間がかかるおそれがある'],
        care: ['体位変換や体圧の分散、皮膚の清潔と保湿で、皮膚の損傷を防ぐ援助が必要である']
      },
      anxiety: {
        interp: [['退院後の生活や家族への負担を気にかけ、不安を抱いている', /家|退院|迷惑|生活|仕事/], ['治療や回復の見通しが持てないことが不安につながっている', /なるのか|どうなる|治る|出るように|ちゃんと/], '病気や治療、今後の生活に対して不安を抱いている'],
        strength: ['自分の気持ちを言葉にして表出できている', '不安を周囲に伝えることができ、援助を受け入れられる'],
        risk: ['不安が強いままだと、睡眠や食欲、治療やリハビリへの意欲に影響するおそれがある'],
        care: ['不安の内容を本人の言葉で聴き、見通しが持てる説明を行って、気持ちを表出できる関わりが必要である']
      },
      knowledge: {
        interp: ['病気や治療、退院後の生活について知りたいことがあり、知識が十分ではない', '自分の状態についての理解がまだ十分でない'],
        strength: ['病気や治療について理解しようとする意欲があり、学ぶ姿勢がある', '説明を理解し、自分の言葉で表現できている'],
        risk: ['理解が不十分なまま退院すると、自己管理が難しく、再入院や合併症につながるおそれがある'],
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
        interp: [['貧血や出血の所見があり、酸素を運ぶ力が低下している', /貧血|Hb|ヘモグロビン|出血|下血|吐血/], ['起立時に血圧が下がりやすく、立ち上がるときにふらつきやすい', /起立|立位|立ち上が|蒼白|ふらつ/], '循環の状態が不安定で、血圧や脈拍の変動に注意が必要である'],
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
        interp: ['体の水分の出入りのバランスが崩れている', '水分が体にたまり、むくみや体重の増加がみられる'],
        strength: ['水分の出入りのバランスが保たれている'],
        risk: ['このままでは脱水や心臓・腎臓への負担の増大につながるおそれがある'],
        care: ['水分の出入りと体重、むくみの変化を観察し、水分や塩分の管理を支える援助が必要である']
      },
      nausea: {
        interp: ['吐き気があり、食事を摂ることが難しくなっている'],
        strength: ['吐き気がなく、食事を摂れる状態にある'],
        risk: ['吐き気が続くと、食事や水分の摂取量が減り、脱水や低栄養につながるおそれがある'],
        care: ['吐き気の誘因を避け、制吐薬の使い方や食事の工夫で、摂取量を保つ援助が必要である']
      },
      glucose: {
        interp: ['血糖値が不安定で、血糖のコントロールが十分でない'],
        strength: ['血糖値が安定しており、血糖のコントロールは保たれている'],
        risk: ['血糖のコントロールが悪いと、感染しやすさや創の治癒の遅れ、低血糖の危険につながるおそれがある'],
        care: ['血糖値と低血糖・高血糖の症状を観察し、食事や薬の調整に合わせた援助と自己管理の指導が必要である']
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
      'pain>resp': '創の痛みのために深い呼吸や咳を控え、痰を出しにくくなっている',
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
      'nutrition>fluid': '食事や水分の摂取量の低下が、体の水分の不足につながっている',
      'infection>fluid': '発熱による発汗で、体の水分が失われている',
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
      return extra ? extra.text : AP_EDGE[`${a}>${b}`] || '';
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
      if (!c) return t;
      const re = c.bad || c.re;
      const sents = t.split(/(?<=。)/).map(x => x.trim()).filter(Boolean);
      let sent = sents.find(x => re.test(x)) || sents.find(x => c.re.test(x)) || t;
      sent = sent.replace(/。$/, '');
      if (sent.length > 30) {
        const segs = sent.split('、');
        // その概念の異常を最も強く示す区切りを選ぶ（数値の大きさ・「痛い」「できない」などの言い方）
        const sc = x => (re.test(x) ? 2 : c.re.test(x) ? 1 : -9) + (/(?:^|[^\d.])(?:[4-9]|10)(?:[^\d.]|$)/.test(x) ? 1 : 0) + (/痛い|強い|つらい|辛い|眠れな|できな|ない$|困難/.test(x) ? 1 : 0);
        let i = 0; segs.forEach((x, k) => { if (sc(x) > sc(segs[i])) i = k; });
        let out = segs[i];
        if (out.length < 10 && segs[i + 1]) out += '、' + segs[i + 1];
        if (out.length < 10 && i > 0) out = segs[i - 1] + '、' + out;
        sent = out;
      }
      return sent.replace(/[「」]/g, '').replace(/と(?:話す|話した|言う|訴える|発言)$/, '').trim();
    }
    // 改善の言い方。「減少・少量」は症状（咳・痰・痛み・浮腫・吐き気・排液）に付いたときだけ改善とみなす（「活動量の減少」は改善ではない）
    const AP_IMPROVING = /改善|軽快|軽減|落ち着いて|和らい|楽になっ|軽くなっ|消失|回復して|(?:咳|痰|浮腫|むくみ|嘔気|吐き気|痛み|疼痛|排液)[^、。]{0,4}?(?:は|も)?(?:減少|少量|減っ)/;
    const AP_WORSE = /低下|悪化|増強|増加|出現|続いて|続く/;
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
      let endIdx = apHash(seed) % AP_ENDS.length;
      const end = () => AP_ENDS[(endIdx++) % AP_ENDS.length];
      // 1. 解釈と原因：異常のある概念ごとに、最も新しく、その概念を主に述べた記録を一つ選ぶ
      const abnormalKeys = keys.filter(k => facts.some(f => f.abnormal.has(k)));
      abnormalKeys.slice(0, 3).forEach((k, n) => {
        const P = apPhrasesOf(k);
        if (!P || !P.interp.length || (opts.done && opts.done.has(k))) return;
        const cand = facts.filter(f => f.abnormal.has(k) && !used.has(f.id)).sort((a, b) => (recent(b) + 3 * focusOf(b, k)) - (recent(a) + 3 * focusOf(a, k)) || a.concepts.size - b.concepts.size);
        const f = cand[0];
        if (!f) return;
        used.add(f.id);
        const part = apClause(f.text, k);
        // 最新の記録が改善を示しているときは、改善の向きとして書く
        if (AP_IMPROVING.test(part) && !AP_WORSE.test(part)) { out.push(`${clip(part, f)}${cite(f.id)}より、${(CTX_CONCEPTS.find(c => c.key === k) || {}).label || k}の状態は改善に向かっている${end()}。`); return; }
        let s = `${clip(part, f)}${cite(f.id)}より、${apPickFor(P.interp, part, seed + k)}${end()}。`;
        // 原因：この概念を起こす側の記録（注意機構で選ぶ）と、その因果の定型文
        if (typeof ctxFactorsFor === 'function') {
          const label = (CTX_CONCEPTS.find(c => c.key === k) || {}).label || k;
          const fx = ctxFactorsFor(label, items, 3, [k]).filter(x => !used.has(x.id) || x.id === undefined);
          const withPhrase = fx.map(x => ({ x, keyA: (CTX_CONCEPTS.find(c => x.label.split('・').includes(c.label) || c.label === x.label) || {}).key })).map(o => ({ ...o, ph: o.keyA ? apEdge(o.keyA, k) : '' })).filter(o => o.ph);
          if (withPhrase.length) {
            const o = withPhrase[0];
            s += `${AP_CAUSE_HEADS[n % AP_CAUSE_HEADS.length]}、${o.x.label}（${clip0(apClause(o.x.fact, o.keyA))}${cite(o.x.id)}）があり、${o.ph}${end()}。`;
          }
        }
        out.push(s);
      });
      // 2. 強み：保たれている記録（正常・自立・できている）
      const strengths = [];
      keys.forEach(k => {
        if (abnormalKeys.includes(k) || strengths.length >= 2) return;
        const P = apPhrasesOf(k);
        if (!P || !P.strength.length) return;
        const f = facts.filter(x => x.concepts.has(k) && !x.abnormal.size && AP_NORMAL_CUE.test(x.text) && !used.has(x.id)).sort((a, b) => (recent(b) + 3 * focusOf(b, k)) - (recent(a) + 3 * focusOf(a, k)))[0];
        if (!f || (latest > -999 && f.day !== null && f.day < latest - 3)) return;
        used.add(f.id);
        strengths.push(`${clip(apClause(f.text, k), f)}${cite(f.id)}より、${apPick(P.strength, seed + 's' + k)}。これは強みである`);
      });
      if (strengths.length) out.push(strengths.join('。') + '。');
      // 3. 予測：異常のある概念の「このままでは」
      const risks = abnormalKeys.slice(0, 2).map(k => apPhrasesOf(k)).filter(P => P && P.risk.length).map((P, n) => apPick(P.risk, seed + 'r' + n).replace(/^このままでは、?/, '').replace(/^[^、。]{0,16}が(?:続く|長引く|進む|悪化する|強いまま)(?:と|だと)、?/, ''));
      // 4. 援助の方向性：異常のある概念の中で最も優先するもの（最初の概念）の「援助が必要である」
      const careK = abnormalKeys.find(k => { const P = apPhrasesOf(k); return P && P.care && P.care.length; });
      const careS = careK ? apPick(apPhrasesOf(careK).care, seed + 'c') : '';
      if (risks.length) out.push(`この状態が続くと、${[...new Set(risks)].map(r => r.replace(/おそれがある$/, 'おそれがあり')).join('、').replace(/おそれがあり$/, 'おそれがある')}。`);
      if (careS) out.push(`そのため、${careS}。`);
      return out;
    }
if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, { AP_PHRASES, AP_EDGE, AP_NEED_CONCEPTS, apComposeNeed, apPhrasesOf, apEdge });
