// SVG nursing relation maps with source/evidence ownership and revision-protected synchronization.
// Distinguish observed/reported/assessed/inferred/predicted/planned; drug names alone imply unknown status.
// Cause points to effect; treatment points to disease/target. Chronology/association is not causation.
// Preserve relative time and manual layout; do not infer absolute dates or regenerate on open.
// Evidence traversal terminates cycles and excludes other-patient/deleted cards.

    (window.APP_FILE_VERSIONS = window.APP_FILE_VERSIONS || {})['15'] = 'v.296'; // Version stamp (scripts/stamp-version.js)

    const RM_TYPES = [

      { key: 'patient_fact', label: '患者情報・背景', shape: 'rect', fill: '#EEF4EC', stroke: '#5E7458' },
      { key: 'disease', label: '疾患', shape: 'rect', fill: '#FCE4E4', stroke: '#B5452F', bold: true },
      { key: 'pathophysiology', label: '病態生理', shape: 'rect', fill: '#FFFFFF', stroke: '#6B665C' },
      { key: 'symptom', label: '症状・徴候', shape: 'rect', fill: '#FFF7EC', stroke: '#B7791F' },
      { key: 'lab', label: '検査データ', shape: 'rect', fill: '#F3F7FD', stroke: '#3A6EA5', paren: true },
      { key: 'vital', label: 'バイタルサイン', shape: 'rect', fill: '#F3F7FD', stroke: '#3A6EA5', paren: true },
      { key: 'medication', label: '薬剤', shape: 'ellipse', fill: '#EEF3FF', stroke: '#1E3A8A' },
      { key: 'assessment', label: 'アセスメント', shape: 'rect', fill: '#F5F3FF', stroke: '#7C3AED' },
      { key: 'treatment', label: '治療・処置', shape: 'ellipse', fill: '#EEF3FF', stroke: '#1E3A8A' },
      { key: 'future_risk', label: '今後のリスク', shape: 'rect', fill: '#FFFFFF', stroke: '#7A7266' },
      { key: 'nursing_problem', label: '看護問題', shape: 'rect', fill: '#FBDDE3', stroke: '#B03A55', bold: true }
    ];
    const RM_TYPE_BY_KEY = new Map(RM_TYPES.map(t => [t.key, t]));

    const RM_ADDED = { fill: '#F5F3FF', stroke: '#7C3AED' };

    const RM_BRIDGE_RULES = [
      { s: /全身麻酔|気管内挿管/, t: /咳嗽反射|気道クリアランス/, step: '麻酔薬・筋弛緩薬の残存、挿管による気道粘膜の刺激', why: '術後もしばらく反射が鈍り、分泌物も増える' },
      { s: /手術侵襲|組織の損傷/, t: /創部痛|疼痛|痛み/, step: '組織の損傷による発痛物質（プロスタグランジン等）の放出', why: '発痛物質が痛覚の神経を刺激する' },
      { s: /創部痛|腹部.*痛/, t: /深呼吸・咳嗽の抑制|呼吸の抑制/, ctx: /胃|腹|腸|肝|胆|膵|食道|胸|肺|心臓/, step: '腹部・胸部に力を入れると創部が引っ張られて痛む', why: '痛みを避けて呼吸・咳を浅くする' },
      { s: /創部痛|疼痛|痛み/, t: /深呼吸・咳嗽の抑制|呼吸の抑制/, step: '痛みで体に力を入れられない', why: '痛みを避けて呼吸・咳を浅くする' },
      { s: /深呼吸・咳嗽の抑制/, t: /排痰困難|痰/, step: '1回換気量と咳の力の低下', why: '痰を押し出す空気の流れが弱くなる' },
      { s: /咳嗽反射の低下|気道クリアランスの低下/, t: /排痰困難/, step: '気道の線毛運動・咳による痰の押し出しの低下', why: '' },
      { s: /分泌物の貯留|痰の貯留/, t: /無気肺|肺炎/, step: '末梢の気道が痰でふさがり肺胞がしぼむ（虚脱）・細菌が増える', why: 'ふさがった先に空気が入らず、痰の中で細菌が増える' },
      { s: /手術侵襲/, t: /炎症反応/, step: '侵襲に反応したサイトカイン（IL-6等）の放出', why: 'WBC・CRP・体温が上がる' },
      { s: /ドレーン|カテーテル|留置/, t: /バリア機能/, step: '体の外と中をつなぐ管（細菌の侵入経路）', why: '' },
      { s: /バリア機能の低下/, t: /感染/, step: '細菌が体内に入り込み増えやすい', why: '' },
      { s: /1回に食べられる量|摂取量の低下|食事量の低下|食欲の?低下|食事摂取/, t: /体重.*減|低栄養|栄養摂取量不足|栄養が足り|Alb/, step: 'エネルギー・たんぱく質の摂取不足', why: '必要量より少ない状態が続くと体の蓄えを使う' },
      { s: /創部痛|疼痛|痛み/, t: /体動の制限|活動耐性|離床/, step: '動くと痛みが強まるため動くことを控える', why: '痛みの強さ・動作時の増強・動かない理由が記録で確認できたときに確定する（痛みの記載だけでは可能性にとどめる）', soft: true },
      { s: /ドレーン|カテーテル|点滴|ルート/, t: /体動の制限|活動耐性/, step: '管があり、動作が制約される', why: '管が入っていると、寝返り・起き上がりなどの動作がしにくくなる（「抜けるのが心配」と本人が言っていなくても言える範囲にとどめる）' },
      { s: /体動の制限|活動耐性の低下|臥床|安静/, t: /セルフケア不足|身の回りのこと/, step: '筋力・体力の低下で身の回りの動作に介助が必要', why: '' },
      { s: /抗凝固|ワルファリン|ワーファリン|エドキサバン|リクシアナ|アピキサバン|エリキュース|リバーロキサバン|イグザレルト|ヘパリン/, t: /出血/, step: '血液が固まりにくくなる（凝固能の低下）', why: '' },
      { s: /高血糖/, t: /感染/, step: '白血球（好中球）の働きの低下・血流の悪化', why: '細菌を退治する力と傷を治す力が落ちる' },
      { s: /麻痺/, t: /転倒|転落/, step: 'バランスを保つ力・踏ん張る力の低下', why: '' },
      { s: /脳の血流の途絶|神経細胞の障害|脳の出血/, t: /嚥下反射|嚥下障害|飲み込/, step: '飲み込みにかかわる脳の神経（延髄・大脳）の働きの低下', why: '' },
      { s: /嚥下反射|嚥下障害|むせ/, t: /誤嚥/, step: '食べ物・唾液が気管に入りやすい（喉頭の閉鎖が遅れる）', why: '' },
      { s: /利尿薬|フロセミド|ラシックス/, t: /脱水|電解質|体液量/, step: '尿量の増加（水分とカリウムが尿に出る）', why: '' },
      { s: /利尿薬|フロセミド|ラシックス/, t: /ふらつ|トイレ|眠れ|睡眠|夜間/, step: '夜間頻尿（夜中に何度もトイレに起きる）', why: '' },
      { s: /心拍出量の低下|肺うっ血/, t: /呼吸困難|息切れ|酸素化|SpO2/, step: '肺に水分がたまり酸素の取り込みが妨げられる', why: '' },
      { s: /貧血|出血による/, t: /活動耐性|ふらつ|転倒|体動の制限/, step: '全身へ運ぶ酸素が減る（疲れやすさ・ふらつきが出やすい）', why: 'ヘモグロビンが少ないと、体へ運ぶ酸素が減る。疲れ・ふらつきが記録にないときは「出やすい」にとどめる' },
      { s: /認知症|せん妄|脳機能の一時的な低下/, t: /転倒|転落|自己抜去/, step: '危険の判断やナースコールで人を呼ぶことが難しい', why: '' },
      { s: /\d+歳|高齢|加齢/, t: /転倒|転落/, step: '加齢による筋力・バランス・視力の低下の可能性（確認された所見ではなく、高齢者に起こりやすい変化）', why: '' },
      { s: /手術|入院|診断|生活の変化/, t: /家族の不安/, step: '家族が介護や今後の生活の見通しを持てない', why: '' },
      { s: /手術|入院|診断|生活の変化/, t: /不安/, step: '先の見通しが立たない・これまでの生活や役割を続けられるかの心配', why: '' },
      { s: /ステロイド|プレドニゾロン|免疫抑制/, t: /感染/, step: '免疫を担う細胞の働きが薬で抑えられる', why: '病原体を排除する力が落ち、感染しやすく治りにくい' },
      { s: /白血球.*(?:減少|低下)|WBC.*減|好中球.*減/, t: /感染/, step: '病原体を処理する白血球が少ない', why: '' },
      { s: /自己免疫|エリテマトーデス|膠原病|再燃|増悪/, t: /疲労|倦怠|だる/, step: '免疫の過剰な働きによる全身の炎症（サイトカインの放出）', why: '炎症が続くと体力が消耗しやすい' },
      { s: /ストレス|過労|無理|忙し/, t: /再燃|増悪|疲労|倦怠/, step: '心身の負担が続き、睡眠・休養と免疫のバランスが乱れる', why: '' },
      { s: /疲労|倦怠|だる/, t: /活動耐性|体動の制限|休養|寝て過ご/, step: '体力の消耗で動くことを控え、休息が増える', why: '' },
      { s: /紫外線|日光|日焼け/, t: /紅斑|皮疹|皮膚|光線過敏/, step: '紫外線で皮膚に炎症が起きやすい（光線過敏）', why: '' },
      { s: /ステロイド|プレドニゾロン/, t: /不眠|睡眠|眠れ/, step: '薬の作用で神経が興奮し寝つきにくくなる', why: '' },
      { s: /ステロイド|プレドニゾロン/, t: /高血糖|血糖/, step: '肝臓での糖の産生が増え、インスリンが効きにくくなる', why: '' },
      { s: /蛋白尿|尿蛋白|ネフローゼ|腎炎/, t: /むくみ|浮腫/, step: 'たんぱくが尿に漏れて血液中のたんぱくが減り、水分が血管の外へ出る', why: '' },
      { s: /再燃|増悪|入院|診断/, t: /仕事|役割|復職|社会/, step: '療養のため仕事や役割を続けられない', why: '' },
      { s: /人工骨頭|人工股関節/, t: /脱臼/, step: '術後は関節を包む組織（関節包）が弱く、特定の姿勢で外れやすい', why: '' },
      { s: /圧迫|ずれ|皮膚の血流低下/, t: /発赤|褥瘡|皮膚/, step: '皮膚・皮下組織への酸素と栄養の不足（虚血）', why: '' },
      { s: /疼痛|痛み/, t: /睡眠|不眠|眠れ/, step: '痛みで寝つけない・目が覚める', why: '' },
      { s: /体動の制限|臥床|安静/, t: /便秘|腸蠕動|排便/, step: '腸の動き（蠕動運動）の低下', why: '' },
      { s: /オピオイド|モルヒネ|フェンタニル|麻酔/, t: /便秘|腸蠕動|排便/, step: '薬による腸の動き（蠕動運動）の抑制', why: '' },
      { s: /静脈血のうっ滞|凝固能の亢進/, t: /深部静脈血栓|肺塞栓/, step: 'ふくらはぎ・骨盤の深い静脈に血の塊（血栓）ができる', why: '血栓がはがれて肺に流れると肺塞栓になる' },
      { s: /腸の動き|蠕動運動の低下/, t: /排ガス|膨満|嘔吐|便/, step: '腸の内容物やガスが先へ進まずたまる', why: '' },
      { s: /呼吸に使うエネルギーの増加/, t: /食事|摂取|体重/, step: '食事中の息切れで食べ続けられない・消費エネルギーの増加', why: '' },
      { s: /塩分制限/, t: /味がしない|味が薄|食事|摂取/, step: '味が薄く感じて食欲がわかない', why: '' },
      { s: /心不全/, t: /食事|摂取/, step: '消化管のうっ血（むくみ）・息切れで食欲が落ちる', why: '' },
      { s: /塩分・水分の過剰|内服の中断/, t: /心不全/, step: '体に水分がたまり心臓の負担（前負荷）が増える', why: '' },

      { s: /心拍出量の低下|左心機能の低下/, t: /腎血流|体液の貯留/, step: '腎臓がナトリウムと水をためこむ（レニン・アンジオテンシン・アルドステロン系）', why: '腎血流が減ると体は血液量を増やそうとする' },
      { s: /心拍出量の低下|左心機能の低下|心筋の障害/, t: /活動耐性|体動の制限|息切れ/, step: '動いたときに全身へ送る血液を増やせない', why: '筋肉への酸素が足りず、すぐ疲れ息切れする' },
      { s: /起座呼吸|横になれない|横になると息/, t: /眠れ|睡眠|不眠/, ctx: /心不全|心拍出量|肺うっ血/, step: '横になると心臓に戻る血液が増え、肺のうっ血が強まる', why: '息苦しさで寝つけない・目が覚める' },
      { s: /心房細動/, t: /血栓/, step: '心房が細かくふるえて血液がよどむ', why: '' },

      { s: /気道・肺胞への慢性的な刺激|喫煙/, t: /COPD|慢性閉塞性肺疾患|肺気腫/, step: '気道の慢性的な炎症と肺胞の壁の壊れ（肺気腫）', why: '息を吐き出す力が戻らなくなる' },
      { s: /CO2の貯留|二酸化炭素の貯留/, t: /意識|傾眠|頭痛|ナルコーシス/, step: '血液中のCO2が増え、脳の働きが落ちる', why: '酸素の投与が多すぎると換気がさらに減ることがある（目標SpO2 88〜92%）' },
      { s: /肺胞でのガス交換の低下|酸素化の低下/, t: /活動耐性|体動の制限/, step: '動くと酸素の需要が増え、取り込みが追いつかない', why: '歩行・入浴などでSpO2が下がる' },
      { s: /誤嚥(?!リスク)/, t: /肺炎/, step: '口の中の細菌が唾液・食べ物と一緒に肺に入り増える', why: '口腔ケアで細菌を減らすと予防になる' },
      { s: /\d+歳|高齢|加齢/, t: /嚥下反射|咳反射/, step: '飲み込む筋力と、のどの感覚の低下', why: '気づかないうちに誤嚥する（不顕性誤嚥）' },
      { s: /誤嚥性肺炎|肺炎|感染/, t: /栄養状態の低下|低栄養|体重.*減/, step: '炎症で消費エネルギーが増え、食事量が減る', why: '炎症は低栄養の原因の1つ（GLIM）' },

      { s: /手術侵襲/, t: /腸の動き|蠕動運動の低下/, step: '手術操作・痛みによる交感神経の緊張と腸の炎症', why: '医療用麻薬（オピオイド）も腸の動きを抑える' },
      { s: /手術侵襲/, t: /静脈血のうっ滞|凝固能/, step: '血管の内側の傷・血流の停滞・固まりやすさ（ウィルヒョウの3つの要因）', why: '' },
      { s: /手術侵襲/, t: /高血糖|インスリン/, step: 'ストレスで血糖を上げるホルモンが増え、インスリンが効きにくくなる', why: '' },
      { s: /手術侵襲|感染|肺炎|発熱|疼痛|痛み/, t: /せん妄|脳機能の一時的な低下/, step: '炎症・痛み・低酸素・睡眠の乱れが脳の働きを乱す（直接因子・誘発因子）', why: '' },
      { s: /\d+歳|高齢|加齢|認知症|アルツハイマー/, t: /せん妄|脳機能の一時的な低下/, step: '脳の予備力の低下（せん妄を起こしやすい準備因子）', why: '' },

      { s: /腸の動き|蠕動運動の低下/, t: /栄養状態の低下|摂取量|低栄養/, step: '腸が動き出すまで食事を始められない・食べる量が少ない', why: '' },

      { s: /睡眠薬|睡眠導入|ベンゾジアゼピン|抗不安薬|抗コリン|多剤|ポリファーマシー/, t: /転倒|ふらつ|せん妄/, step: '薬による眠気・ふらつき・注意力の低下', why: '5剤以上の服用で転倒が増える' },
      { s: /降圧薬|アムロジピン|エナラプリル|利尿薬|フロセミド|ラシックス/, t: /転倒|ふらつ|めまい/, step: '血圧が下がりすぎ、立ち上がったときにふらつく（起立性低血圧）', why: '' },
      { s: /体動の制限|臥床|安静|活動耐性の低下/, t: /筋力|廃用|ADL|サルコペニア/, step: '使わない筋肉がやせて筋力が落ちる（廃用・サルコペニア）', why: '' },
      { s: /体動の制限|臥床|安静|麻痺/, t: /圧迫|ずれ|皮膚の血流低下/, step: '自分で体の向きを変えられず、同じ部位に体重がかかり続ける', why: '' },
      { s: /\d+歳|高齢|加齢/, t: /脱水|体液量不足|水分摂取の不足/, step: 'のどの渇きを感じにくく、体の水分の割合も少ない', why: '' },
      // v.71 SLE and related mechanisms (general knowledge; sources in docs/knowledge-guideline.md ledger)
      { s: /紫外線|日光|光線過敏/, t: /紅斑|皮疹|皮膚(?:炎|病変)|蝶形/, step: '紫外線が皮膚の炎症・免疫反応を引き起こす・悪化させる', why: 'SLEでは紫外線が皮膚症状や再燃のきっかけになる' },
      { s: /免疫抑制|ステロイド|グルココルチコイド|免疫抑制薬/, t: /感染/, step: '体の防御力（免疫）が下がり、病原体が増えやすい', why: '日和見感染も起こりやすい' },
      { s: /SLE|ループス|自己抗体|免疫複合体/, t: /腎炎|蛋白尿|腎機能/, step: '免疫複合体が糸球体に沈着し、補体が活性化して炎症が起こる', why: '蛋白尿・血尿・GFR低下につながる' },
      { s: /蛋白尿|腎炎|腎機能(?:の)?低下/, t: /浮腫|むくみ|高血圧/, step: 'アルブミン低下・水とナトリウムの排泄低下', why: '体にたまった水分が組織にしみ出し、血圧も上がりやすい' },
      { s: /胸膜炎|胸水/, t: /息切れ|呼吸困難|浅い呼吸/, step: '胸膜の痛みと胸水で肺が十分に広がれない', why: '息を深く吸えず、ガス交換も制限される' },
      { s: /心外膜炎|心膜炎/, t: /心膜液|タンポナーデ/, step: '心膜の炎症で心膜液がたまり、心膜内の圧が上がる', why: '多量・急速だと心臓が広がれず拍出量が低下する' },
      { s: /心膜液|心外膜炎/, t: /息切れ|呼吸困難|低血圧|失神/, step: '心室に血液が十分入らず、心拍出量が低下する', why: '' },
      { s: /貧血|ヘモグロビン|Hb/, t: /息切れ|倦怠|動悸|めまい|易疲労/, step: '血液の酸素運搬能力が下がり、組織が酸素不足になる', why: '心臓は拍数を増やして補おうとする' },
      { s: /出血|血小板減少|出血傾向/, t: /貧血/, step: '血液（赤血球・鉄）が失われる、または作られにくくなる', why: '原因（出血・溶血・慢性炎症・腎機能低下など）により経過が異なる' },
      { s: /血小板減少|止血.*障害|出血傾向/, t: /紫斑|皮下出血|粘膜出血|出血/, step: '血小板や凝固因子が足りず、血管の傷が血栓でふさがらない', why: '' },
      { s: /寒冷|ストレス/, t: /レイノー|指趾の色調変化/, step: '指趾の血管が過度に縮み、血流が一時的に減る', why: '白→青→再加温時に赤へ変わる' },
      { s: /抗リン脂質|APS/, t: /血栓|脳梗塞|肺血栓塞栓/, step: '抗体が血液を固まりやすくし、血栓ができる', why: '' },
      // v.78 site research (conditional wording; none is a verdict)
      { s: /手術|術後/, t: /深呼吸.{0,4}(?:低下|抑制)|咳嗽.{0,4}低下|呼吸.{0,3}抑制/, ctx: /疼痛|痛/, step: '痛みで深呼吸・咳が浅くなりやすい', why: '分泌物が出しにくくなると無気肺・肺炎につながることがある' },
      { s: /深呼吸.{0,4}(?:低下|抑制)|咳嗽.{0,4}低下/, t: /無気肺|肺炎/, step: '痰が出にくく、肺の一部に空気が入りにくくなる', why: '無気肺から肺炎に進むことがある' },
      { s: /不動|離床(?:低下|困難)|臥床/, t: /深部静脈血栓|DVT|下肢.{0,4}腫脹|肺塞栓/, step: '下肢の静脈の血流が滞る（静脈うっ滞）', why: '血栓ができると、まれに肺に飛んで肺塞栓になる（下肢の腫脹・突然の呼吸困難に注意）' },
      { s: /全身麻酔|麻酔/, t: /イレウス|腸閉塞|腸管麻痺|排ガス.{0,3}(?:なし|遅延)/, step: '麻酔・手術で消化管の動きが低下する', why: '動きが戻らないと、イレウスになることがある' },
      { s: /オピオイド|オキシコドン|モルヒネ|フェンタニル/, t: /便秘|傾眠|呼吸抑制|転倒/, step: '腸の動きの低下、中枢の抑制（眠気・呼吸数の低下）', why: '便秘・傾眠・呼吸抑制は、転倒や呼吸の安全に影響しうる' },
      { s: /手術創|創部/, t: /発赤|熱感|排液|SSI|創感染/, step: '創部の炎症反応や細菌の侵入', why: '発赤は感染以外（圧迫・薬疹・静脈炎など）でも起こるため、熱感・膿性排液・発熱とあわせて感染を評価する' },
      { s: /膵頭部(?:がん|癌)/, t: /胆道閉塞|胆汁うっ滞|黄疸/, step: '腫瘍が胆管を圧迫して胆汁の流れが妨げられる', why: '黄疸・掻痒・濃い尿・灰白色の便が出ることがある' },
      { s: /胆道閉塞|胆汁うっ滞/, t: /黄疸|掻痒|濃色尿|灰白色便/, step: '胆汁の成分（ビリルビン・胆汁酸）が血中にたまる', why: '' },
      { s: /腹膜播種/, t: /腹水|通過障害|腹満|悪心|摂取低下/, step: '腹膜への広がりで水分がたまる、または腸の通りが妨げられることがある', why: '必ず起こるとは限らないため、腹囲・排ガス・嘔吐を観察する' },
      { s: /疼痛|痛み/, t: /睡眠|活動.{0,3}低下|食欲.{0,3}低下|不眠/, step: '痛みで眠れない・動けない・食べる気になれない', why: '' },
      { s: /進行がん|担がん|がん/, t: /倦怠感|悪液質|体重減少|食欲不振/, step: '炎症や代謝の変化でエネルギーや筋肉が消耗する', why: '悪液質は、がんの種類・病期により起こり方が異なる' },
      // v.79 (research note 2026-10-15; provenance 深層調査・出典未確認; all conditional)
      { s: /肝転移/, t: /黄疸|腹水|倦怠|食欲|凝固|出血傾向/, step: '肝臓の働き（胆汁の排泄・たんぱくや凝固因子の合成）が落ちることがある', why: '原発性肝癌の知識は流用せず、肝転移として確認する' },
      { s: /陳旧性心筋梗塞/, t: /心不全|息切れ|浮腫|活動耐性/, step: '心筋の傷あとがあり、ポンプ機能が保たれていない場合がある', why: '急性の心筋梗塞とは区別し、新規の胸痛・呼吸困難は別に評価する' },
      { s: /心不全|心拍出量の低下/, t: /浮腫|体重増加|体液量/, step: '腎臓での水・塩分の排泄が減り、体液がたまる', why: '体重・浮腫・尿量を一緒に見る' },
      { s: /息切れ|呼吸困難/, t: /活動(?:量)?(?:の)?(?:制限|低下)|廃用/, step: '息切れを避けて動かなくなる', why: '' },
      { s: /廃用|活動量(?:の)?低下/, t: /耐容能|活動耐性/, step: '筋力・心肺の持久力が落ちる', why: '息切れ→活動制限→廃用→さらに耐容能が下がる循環になりうる' },
      { s: /腎機能(?:の)?低下|CKD|慢性腎臓病/, t: /貧血|電解質|浮腫|薬(?:剤)?(?:の)?(?:蓄積|排泄)/, step: '腎臓での排泄・ホルモン産生・体液調節が落ちる', why: '腎排泄の薬は蓄積しやすい。eGFRと薬剤を合わせて見る' },
      { s: /脳梗塞|脳出血|脳卒中/, t: /構音障害|嚥下障害|麻痺|認知/, step: '障害された脳の部位の機能が落ちる', why: '部位により症状は異なる' },
      { s: /パーキンソン/, t: /便秘|起立性低血圧|嚥下|睡眠|転倒/, step: '運動の障害に加え、自律神経などの非運動症状が出ることがある', why: '' },
      { s: /睡眠薬|眠剤|鎮静薬|ベンゾジアゼピン|降圧薬|多剤併用/, t: /転倒|ふらつき|せん妄/, step: 'ふらつき・眠気・判断力の低下（高齢者で出やすい）', why: '薬剤の見直しは医師・薬剤師に相談する' },
      { s: /心肺機能(?:の)?低下|貧血|疼痛/, t: /労作時(?:の)?症状|息切れ|活動耐性/, step: '酸素の供給または動作の効率が下がる', why: '安静時だけでなく労作時のデータで判断する' },
      { s: /局所感染|感染/, t: /全身感染|敗血症/, step: '局所の細菌が血流に広がることがある', why: '' },
      { s: /筋力低下|視力低下|鎮静薬|起立性低血圧/, t: /ふらつき|バランス|転倒/, step: 'バランスや判断力が落ちる', why: '薬剤と起立性低血圧を見落とさない' },
      { s: /不動|圧迫|ずれ|湿潤|低栄養|栄養不良/, t: /褥瘡|皮膚損傷|組織障害/, step: '同じ場所に力や湿り気がかかり続け、皮膚と皮下の血流が落ちる', why: '栄養状態も合わせて見る' },
      { s: /エネルギー.{0,4}不足|たんぱく.{0,4}不足|栄養摂取量不足/, t: /筋量(?:の)?低下|回復遅延|創傷治癒/, step: '体の蓄え（筋肉）が使われ、回復に必要な材料が足りなくなる', why: 'Alb単独では判断しない' },
      { s: /神経障害|閉塞|不動|薬剤性/, t: /残尿|尿閉|排尿障害/, step: '膀胱から尿を出す力・通り道に問題が起こる', why: '尿量だけでなく残尿感・膀胱症状も見る' },
      { s: /残尿|尿閉/, t: /尿路感染|失禁|不快/, step: '膀胱に尿が残り、細菌が増えたり、あふれたりする', why: '' },
      { s: /炎症|神経障害|組織損傷/, t: /疼痛/, step: '痛みを感じる神経（侵害受容器）が刺激される', why: '' },
      { s: /疼痛|痛み/, t: /QOL|生活の質/, step: '睡眠・活動・気分に影響する', why: '' },
      { s: /予測不能|情報不足|説明不足/, t: /不安/, step: '先の見通しが立たず、脅威に感じる', why: '' },
      { s: /不安/, t: /睡眠|集中|意思決定|セルフケア/, step: '緊張が続き、眠れない・考えがまとまらない', why: '「不安あり」で終わらせず、内容と程度を確認する' },
      // v.100 (2026-10-16d, 出典未確認): conditional chains only; 診断名・在宅療法 have no causal chain in the source.
      { s: /上気道感染|感冒|風邪/, t: /中耳炎/, step: '耳管を通って中耳に病原体が及ぶことがある', why: '' },
      { s: /中耳炎/, t: /耳痛|耳閉塞感|鼓膜の膨隆/, step: '中耳に滲出液がたまり、鼓膜が内側から押されることがある', why: '' },
      { s: /注射針の使い回し|単位(?:の)?(?:誤り|間違)/, t: /低血糖|高血糖/, step: 'インスリンの効き方が過不足になることがある', why: '' },
      { s: /(?:指導|支援|説明)(?:の)?不足/, t: /セルフケア行動の停滞|血糖コントロール不良/, step: '自己管理の行動が進まず、血糖の管理が乱れることがある', ctx: /糖尿病|インスリン|血糖/, why: '' },
      { s: /嘔吐|水様(?:性)?下痢/, t: /脱水|電解質異常/, step: '水分と電解質が失われる', ctx: /胃腸炎|嘔吐下痢|ロタ|ノロ/, why: '' },
      // v.290: ケトン体の産生と高血糖は、インスリン作用の不足から分かれる別の経路（ケトン体が高血糖を起こすのではない）
      { s: /インスリン(?:の)?(?:投与不足|中断|不足|欠乏)/, t: /ケトン|アシドーシス/, step: '糖を利用できず脂肪の分解が進み、ケトン体の産生が増加する可能性がある', why: '' },
      { s: /インスリン(?:の)?(?:投与不足|中断|不足|欠乏)/, t: /高血糖/, step: 'インスリンの作用が不足し、血液中の糖を細胞に取り込めない', why: '' },
      { s: /インスリン(?:の)?過剰|過量投与/, t: /低血糖/, step: 'インスリンに対して糖が足りなくなることがある', why: '' },
      { s: /ケトン体(?:の)?(?:蓄積|増加)|ケトアシドーシス/, t: /脱水|電解質異常|意識障害/, step: '浸透圧利尿で水分と電解質が失われることがある', why: '' },
    ];
    const RM_RELATIONS = [
      { key: 'causes', label: '原因 → 結果' },
      { key: 'contributes_to', label: '要因になる（寄与）' },
      { key: 'results_in', label: '結果として起こる' },
      { key: 'treats', label: '治療 → 治療の対象' },
      { key: 'predicts', label: '今後起こりうる（予測）' },
      { key: 'supports', label: 'データが示す（根拠）' },
      { key: 'manifests_as', label: '症状・徴候として現れる' },
      { key: 'contradicts', label: '一致しない' },
      { key: 'interpreted_as', label: '〜と評価する' },
      { key: 'increases_risk_of', label: 'リスクを高める' },
      { key: 'may_contribute_to', label: '影響する可能性' },
      { key: 'improves', label: '改善に働く' },
      { key: 'worsens', label: '悪化に働く' },
      { key: 'managed_by', label: '治療・ケアする' },
      { key: 'addresses', label: '対応する' },
      { key: 'preceded_by', label: '時間的に先行する' },
      { key: 'related_to', label: '関連する' }
    ];
    const RM_RELATION_KEYS = new Set(RM_RELATIONS.map(r => r.key));
    // v.265: risk-state problems carry the risk factors found in the record and the condition that refutes them.
    function rmRiskEvidence(factors, refutation) { return `危険因子：${(factors && factors.length ? factors : ['記録上の危険因子は未確認']).join('・')}／反証条件：${refutation}`; }
    function abdOpBleed(surgery, dxLabel) { return !!surgery && /胃|腸|腹腔|肝|胆|膵|脾|虫垂|ヘルニア/.test(`${surgery.label}${dxLabel || ''}`); }
    const RM_NON_CAUSAL_RELATIONS = new Set(['treats', 'managed_by', 'addresses', 'improves', 'contradicts']);

    const RM_V1_KIND = { patient: 'patient_fact', psychosocial: 'patient_fact', disease: 'disease', treatment: 'treatment', pathology: 'pathophysiology', symptom: 'symptom', problem: 'nursing_problem', risk: 'nursing_problem' };

    const RM_RECT_W = 196, RM_ELLIPSE_W = 214;
    const RM_FONT = 14, RM_LINE_H = 19, RM_PAD = 10, RM_HEAD_H = 0;

    const RM_NOTE_FONT = 11.5, RM_NOTE_LINE_H = 15, RM_NOTE_GAP = 7, RM_NOTE_MAX = 60;

    const RM_BUILD_VERSION = 8;
    const RM_LAYOUT_STYLE = 7;
    const RM_COL_GAP = 80, RM_ROW_GAP = 36;

    const RM_COL_GAP_MIN = 70, RM_COL_GAP_MAX = 110, RM_COL_GAP_PER_LINE = 5, RM_COL_GAP_BASE = 50;
    const RM_MAX_NODES = 70, RM_MAX_EDGES = 160, RM_TEXT_MAX = 120, RM_UNDO_MAX = 40;
    const RM_BRIDGE_R = 6;

    const RM_PAPER = '#F5F3EE';

    const RM_PRED_LINE = '#716B62', RM_PRED_TEXT = '#6B655C';

    function rmCharWidth(ch) { return /[\u0000-\u00ff\uff61-\uff9f]/.test(ch) ? 0.56 : 1; }
    function rmWrapText(text, maxEm = 13, maxLines = 6) {
      const lines = [];
      String(text || '').split(/\n/).forEach(para => {
        let cur = '', w = 0;
        for (const ch of Array.from(para)) {
          const cw = rmCharWidth(ch);

          if (w + cw > maxEm && cur && (!/[)）」』、。，．・ー↑↓]/.test(ch) || w + cw > maxEm + 1.5)) {

            const open = /[(（「『]$/.test(cur) && cur.length > 1 ? cur.slice(-1) : '';
            lines.push(open ? cur.slice(0, -1) : cur); cur = open; w = open ? rmCharWidth(open) : 0;
          }
          cur += ch; w += cw;
        }
        lines.push(cur);
      });
      if (lines.length > maxLines) {
        const kept = lines.slice(0, maxLines);
        kept[maxLines - 1] = kept[maxLines - 1].replace(/.$/, '') + '…';
        return kept;
      }
      return lines.length ? lines : [''];
    }
    function rmShorten(text, max = 46) {
      let t = String(text || '').replace(/\s+/g, ' ').trim();
      if (t.length <= max) return t;

      for (let k = 0; k < 6 && t.length > max; k++) {
        const m = [...t.matchAll(/[(（][^()（）]{1,40}[)）]/g)].pop();
        if (!m) break;
        t = (t.slice(0, m.index) + t.slice(m.index + m[0].length)).replace(/\s{2,}/g, ' ').trim();
      }
      if (t.length <= max) return t;

      return clauseClip(t, max);
    }
    function rmNewId(prefix) { return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`; }
    function rmSafeId(id) { return /^[\w.:-]{1,80}$/.test(String(id || '')) ? String(id) : null; }
    function rmType(n) { return RM_TYPE_BY_KEY.get(n && (n.displayType || n.type)) || RM_TYPE_BY_KEY.get('pathophysiology'); }

    function rmDisplayLabel(n) {
      const t = rmType(n);
      let s = String(n.label || '');
      if (t.paren && !/^[（(]/.test(s)) s = `（${s}）`;
      if (n.type === 'nursing_problem') s = `#${n.priority || '?'} ${s}`;
      return s;
    }
    function rmNodeSize(n) {
      const t = rmType(n);
      const ell = t.shape === 'ellipse';
      const lines = rmWrapText(rmDisplayLabel(n), ell ? 11 : 12.5);
      const w = ell ? RM_ELLIPSE_W : RM_RECT_W;

      const noteLines = n.type === 'nursing_problem' && n.note ? rmWrapText(n.note, 15, 4) : [];
      const h = RM_PAD * 2 + RM_HEAD_H + lines.length * RM_LINE_H + (ell ? 16 : 0) + (noteLines.length ? RM_NOTE_GAP + noteLines.length * RM_NOTE_LINE_H : 0);
      return { w, h, lines, noteLines };
    }

    const RM_STATUSES = { observed: '記録された事実', reported: '患者さんから得た情報', assessed: 'アセスメント', inferred: '推論・補足', predicted: '今後の予測', planned: '予定' };
    const RM_CERTAINTIES = { confirmed: '確認済み', probable: '可能性が高い', possible: '可能性がある', uncertain: '未確認' };
    function rmEpistemicStatus(n) {
      if (n.type === 'future_risk') return 'predicted';
      if (n.source === 'knowledge' || n.added) return 'inferred';
      if (Object.hasOwn(RM_STATUSES, n.epistemicStatus)) return n.epistemicStatus;
      if (n.observed === false) return 'predicted';
      return n.type === 'assessment' ? 'assessed' : 'observed';
    }
    function rmClinicalFields(n) {
      const epistemicStatus = rmEpistemicStatus(n);
      const fields = { epistemicStatus, certainty: Object.hasOwn(RM_CERTAINTIES, n.certainty) ? n.certainty : 'uncertain', origin: ['manual', 'rule', 'import', 'ai', 'migration'].includes(n.origin) ? n.origin : n.source === 'user' ? 'manual' : n.source === 'ai' ? 'ai' : n.source === 'knowledge' ? 'rule' : 'import' };
      if (typeof n.effectiveTime === 'string') fields.effectiveTime = n.effectiveTime.slice(0, 80);
      if (typeof n.ruleVersion === 'string') fields.ruleVersion = n.ruleVersion.slice(0, 40);
      if (Array.isArray(n.sourceRefs)) fields.sourceRefs = n.sourceRefs.filter(r => r && ['card', 'assessment'].includes(r.sourceType) && rmSafeId(r.sourceId) && typeof r.patientId === 'string').slice(0, 40).map(r => ({ sourceType: r.sourceType, sourceId: r.sourceId, patientId: r.patientId.slice(0, 120) }));
      if (n.observation && typeof n.observation === 'object') {
        const o = n.observation;
        fields.observation = { name: String(o.name || '').slice(0, 80), value: typeof o.value === 'number' && Number.isFinite(o.value) ? o.value : String(o.value == null ? '' : o.value).slice(0, 80), unit: String(o.unit || '').slice(0, 40) };
      }
      if (n.type === 'medication') fields.medication = { name: String(n.medication?.name || n.label || '').slice(0, 120), eventType: ['order', 'administered', 'reported', 'stopped', 'unknown'].includes(n.medication?.eventType) ? n.medication.eventType : 'unknown' };
      return fields;
    }
    function rmPrepareClinicalMap(map, cp) {
      if (!map) return map;
      map.schemaVersion = '1.0.0';
      if (cp && cp.id) map.patientId = cp.id;
      map.nodes.forEach(n => {
        if (!n.origin && map.source === 'rules') { n.origin = 'rule'; n.ruleVersion = String(map.buildVersion || RM_BUILD_VERSION); }
        Object.assign(n, rmClinicalFields(n));
        if (!n.sourceRefs && map.patientId) n.sourceRefs = (n.itemIds || []).map(id => ({ sourceType: 'card', sourceId: id, patientId: map.patientId }));
      });
      return map;
    }

    function findRelationEvidence(map, problemId, cp) {
      const byId = new Map((map?.nodes || []).map(n => [n.id, n]));
      const seen = new Set(), stack = [problemId], refs = new Map();
      const relations = new Set(['supports', 'causes', 'contributes_to', 'results_in', 'manifests_as', 'interpreted_as', 'predicts', 'increases_risk_of', 'may_contribute_to', 'improves', 'worsens']);
      const cards = cp ? new Set((cp.items || []).map(i => i.id)) : null;
      while (stack.length) {
        const id = stack.pop();
        if (seen.has(id)) continue;
        seen.add(id);
        const n = byId.get(id);
        if (!n) continue;
        if (id !== problemId && !['inferred', 'predicted', 'planned'].includes(rmEpistemicStatus(n))) {
          const sources = n.sourceRefs || (n.itemIds || []).map(sourceId => ({ sourceType: 'card', sourceId, patientId: map.patientId || cp?.id || '' }));
          sources.forEach(r => {
            if ((cp && r.patientId !== cp.id) || (map.patientId && r.patientId !== map.patientId) || (r.sourceType === 'card' && cards && !cards.has(r.sourceId))) return;
            refs.set(`${r.sourceType}:${r.sourceId}`, { ...r });
          });
        }
        (map.edges || []).forEach(e => { if (e.target === id && relations.has(e.relation)) stack.push(e.source); });
      }
      return { nodeIds: [...seen].filter(id => byId.has(id)), sourceRefs: [...refs.values()] };
    }

    // v.294: 線のない四角（取り込んだ薬など）は左端に縦一列に積まず、図の下に横に並べる
    //（図が縦に伸びて全体表示の文字が小さくならないように）
    function rmPlaceBelow(map, list) {
      const base = map.nodes.filter(n => !list.includes(n) && Number.isFinite(n.x) && Number.isFinite(n.y));
      if (!list.length) return;
      const x1 = base.length ? Math.min(...base.map(n => n.x)) : 0;
      const x2 = base.length ? Math.max(...base.map(n => n.x + rmNodeSize(n).w)) : 0;
      let x = x1, y = base.length ? Math.max(...base.map(n => n.y + rmNodeSize(n).h)) + 60 : 0, rowH = 0;
      list.forEach(n => {
        const sz = rmNodeSize(n);
        if (x > x1 && x + sz.w > Math.max(x2, x1 + 4 * (RM_RECT_W + 24))) { x = x1; y += rowH + 24; rowH = 0; }
        n.x = Math.round(x); n.y = Math.round(y);
        x += sz.w + 24; rowH = Math.max(rowH, sz.h);
      });
    }
    function rmImportClinicalEntities(map, cp, { includeUnlinked = true, looseDrugs = true } = {}) {
      const items = (cp.items || []).filter(i => i && i.id && i.text && !i.aiSuggested && i.type !== 'unnecessary');
      const added = [];
      const add = n => {
        if (map.nodes.length >= RM_MAX_NODES) return null;
        n.x = 30; n.y = 30 + map.nodes.length * 100;
        map.nodes.push(n);
        added.push(n);
        return n;
      };
      const placeAdded = () => rmPlaceBelow(map, added);
      map.nodes.forEach(n => {
        if (!n.effectiveTime) { const i = items.find(i => (n.itemIds || []).includes(i.id)); if (i?.timestamp) n.effectiveTime = String(i.timestamp).slice(0, 80); }
        if (n.type === 'treatment' && typeof findDrugsInText === 'function') {
          const drugs = findDrugsInText(n.label);
          if (drugs.length && !/手術|カテーテル|ドレーン|酸素投与|挿管/.test(n.label)) {
            n.type = 'medication';
            n.medication = { name: drugs.map(d => d.term).join('・'), eventType: 'unknown' };
          }
        }
      });
      items.forEach(i => {
        // v.296: 自動で作る関連図には、どこにもつながらない薬の四角を足さない（「取り込む」操作のときだけ足す）
        if (!includeUnlinked || !looseDrugs) return;
        if (typeof findDrugsInText !== 'function') return;
        findDrugsInText(i.text).forEach(({ drug, term }) => {

          const text = String(i.text).normalize('NFKC'), at = text.indexOf(term);
          const local = at < 0 ? '' : text.slice(at, at + term.length + 24).split(/[。\n、]/)[0];
          const eventType = /中止/.test(local) ? 'stopped' : /予定|処方|指示/.test(local) ? 'order' : /投与済|投与した|内服した|服用した/.test(local) ? 'administered' : i.type === 's' ? 'reported' : 'unknown';
          if (map.nodes.some(n => n.type === 'medication' && (n.itemIds || []).includes(i.id) && (n.medication?.name || n.label).includes(term))) return;
          // v.294: 同じ薬の同じ使い方（処方／投与など）が別のカードにも書かれているときは、四角を増やさず同じ四角に根拠のカードを足す
          const same = added.find(n => n.label === term && n.medication && n.medication.eventType === eventType);
          if (same) { if (!same.itemIds.includes(i.id)) same.itemIds.push(i.id); return; }
          add({ id: rmNewId('n'), type: 'medication', label: term, evidence: String(i.text).slice(0, 200), source: 'record', observed: eventType !== 'order', epistemicStatus: eventType === 'order' ? 'planned' : i.type === 's' ? 'reported' : 'observed', origin: 'import', priority: 0, itemIds: [i.id], ...(i.timestamp ? { effectiveTime: String(i.timestamp) } : {}), medication: { name: drug.name, eventType } });
        });
      });
      Object.entries(cp.myAssessments || {}).forEach(([needId, a]) => {
        if (!includeUnlinked || !a || !a.interpretation || map.nodes.some(n => (n.sourceRefs || []).some(r => r.sourceType === 'assessment' && r.sourceId === needId && r.patientId === cp.id))) return;
        const ids = (a.evidenceIds || []).filter(id => items.some(i => i.id === id));
        const n = add({ id: rmNewId('n'), type: 'assessment', label: String(a.interpretation).slice(0, RM_TEXT_MAX * 2), evidence: String(a.cause || '').slice(0, 200), source: 'user', observed: true, epistemicStatus: 'assessed', origin: 'import', priority: 0, itemIds: ids, sourceRefs: [{ sourceType: 'assessment', sourceId: needId, patientId: cp.id }, ...ids.map(sourceId => ({ sourceType: 'card', sourceId, patientId: cp.id }))] });
        if (!n) return;
        map.nodes.filter(x => x.id !== n.id && (x.itemIds || []).some(id => ids.includes(id)) && !['inferred', 'predicted', 'planned'].includes(rmEpistemicStatus(x))).forEach(x => {
          if (map.edges.length < RM_MAX_EDGES) map.edges.push({ id: rmNewId('e'), source: x.id, target: n.id, relation: 'supports', predicted: false, origin: 'import', evidence: '選択された根拠カード' });
        });
      });
      placeAdded();
      return rmPrepareClinicalMap(map, cp);
    }
    // Chain-length report: flags nursing problems whose reasoning chain is too short (no recorded mechanism) or too long to follow, and names the information that would complete it.
    const RM_CHAIN_SHORT = 1, RM_CHAIN_LONG = 7;
    function rmChainReport(map) {
      const nodes = (map && map.nodes) || [];
      const up = new Map();
      rmFlowEdges(map || { edges: [] }).forEach(e => { if (!up.has(e.to)) up.set(e.to, []); up.get(e.to).push(e.from); });
      const memo = new Map();
      const depth = (id, path = new Set()) => {
        if (memo.has(id)) return memo.get(id);
        if (path.has(id)) return 0;
        const next = new Set(path).add(id);
        const d = (up.get(id) || []).reduce((m, f) => Math.max(m, 1 + depth(f, next)), 0);
        if (path.size === 0) memo.set(id, d);
        return d;
      };
      const out = [];
      nodes.filter(n => n.type === 'nursing_problem').forEach(n => {
        const d = depth(n.id);
        const label = rmDisplayLabel(n);
        const cat = n.cat || rmProblemCategory(label).key;
        if (d <= RM_CHAIN_SHORT) out.push({ id: n.id, label, depth: d, kind: 'short', need: RM_PROBLEM_MECHANISM[cat] ? `「${RM_PROBLEM_MECHANISM[cat]}」ことを示す記録（いつから・どの程度・何がきっかけか）` : 'この問題につながる原因・きっかけと、その程度を示す記録' });
        else if (d >= RM_CHAIN_LONG) out.push({ id: n.id, label, depth: d, kind: 'long', need: '途中の段階のうち、看護で確認・介入できる要所を絞って読む（全体は下の一覧で確認）' });
      });
      return out;
    }
    function rmChainReportHtml(map) {
      const r = rmChainReport(map);
      if (!r.length) return '';
      return `<section aria-label="推論の連鎖の確認"><h4>推論の連鎖の確認</h4><ul>${r.map(x => `<li>${escapeHtml(x.label)}：${x.kind === 'short' ? '根拠から問題までの連鎖が短い（仕組みの記録が少ない）' : `連鎖が長い（${x.depth}段）`}。確認したい情報：${escapeHtml(x.need)}</li>`).join('')}</ul></section>`;
    }
    // v.126: per-problem cause chains (nearest cause first, "↑ 原因" between steps)
    function rmCauseChains(map, pid) {
      const into = new Map();
      // v.265: treatment/management links are not causes of the finding they treat (e.g. an analgesic does not cause the wound pain).
      const byId = new Map(map.nodes.map(n => [n.id, n]));
      // 年齢・性別（「A氏 58歳男性」）は必ず関連図に入れる。流れの起点として残し、線は「背景」として書く（原因とは書かない）。
      map.edges.forEach(e => { if (RM_NON_CAUSAL_RELATIONS.has(e.relation)) return; if (!into.has(e.target)) into.set(e.target, []); into.get(e.target).push(e.source); });
      const out = [];
      const walk = (id, path) => {
        if (out.length >= 24) return;
        const ups = (into.get(id) || []).filter(x => byId.has(x) && !path.includes(x));
        if (!ups.length || path.length >= 8) { if (path.length) out.push(path.slice()); return; }
        ups.forEach(u => { path.push(u); walk(u, path); path.pop(); });
      };
      walk(pid, []);
      // v.272: a path that only skips steps of a longer path (same start, same end, steps in the same order) is the same route — keep the one with the steps.
      const isSub = (a, b) => a.length < b.length && a[a.length - 1] === b[b.length - 1] && (() => { let k = 0; for (const x of b) if (x === a[k]) k++; return k === a.length; })();
      return out.filter((ids, i) => !out.some((o, j) => j !== i && isSub(ids, o))).slice(0, 8).map(ids => ids.map(i => byId.get(i)));
    }
    function rmChainListHtml(map) {
      const esc = escapeHtml;
      const probs = map.nodes.filter(n => n.type === 'nursing_problem').sort((a, b) => (a.priority || 999) - (b.priority || 999));
      if (!probs.length) return '';
      const cards = probs.map((p, i) => {
        const chains = rmCauseChains(map, p.id);
        const head = `<span class="rm-cl-prob">${esc(rmDisplayLabel(p))}</span>`;
        if (!chains.length) return `<section class="rm-cl-card">${head}</section>`;
        // v.274: 線の種類を画面の一覧でも区別する（原因／可能性／根拠として参照）。
        const linkWord = (a, b) => { const c = rmChainConnector(map, a, b); return /根拠として参照/.test(c) ? '根拠として参照' : /背景/.test(c) ? '背景' : /可能性/.test(c) ? '可能性' : ''; };
        const body = chains.map(ch => `<ol class="rm-cl-chain"><li class="rm-cl-cause">↑ ${linkWord(ch[0], p) || '原因'}</li>${ch.map((n, k) => { const t = rmType(n); return `${k ? `<li class="rm-cl-arrow" aria-hidden="true">↑${linkWord(ch[k], ch[k - 1]) ? ' ' + linkWord(ch[k], ch[k - 1]) : ''}</li>` : ''}<li><span class="rm-cl-node${t.shape === 'ellipse' ? ' is-ellipse' : ''}" style="border-color:${t.stroke};background:${t.fill}">${esc(rmDisplayLabel(n))}</span></li>`; }).join('')}</ol>`).join('');
        return i === 0
          ? `<section class="rm-cl-card">${head}${body}</section>`
          : `<details class="rm-cl-card"><summary>${head}<span class="rm-cl-count">原因 ${chains.length} ›</span></summary>${body}</details>`;
      }).join('');
      return `<div class="rm-cl">${cards}</div>`;
    }
    function relationMapTextHtml(map, cp) {
      const byId = new Map(map.nodes.map(n => [n.id, n]));
      const esc = escapeHtml;
      const events = { order: '処方・指示', administered: '投与済み', reported: '申告', stopped: '中止', unknown: '状態未確認' };
      return `${rmChainListHtml(map)}<details class="rm-cl-detail"><summary>項目と矢印の意味・根拠（詳細）</summary><p>矢印の意味と根拠を一覧で確認できます。項目を選ぶと上の操作ボタンで編集できます。</p>${rmChainReportHtml(map)}<ol>${map.nodes.map(n => `<li><button type="button" class="btn btn-outline" data-rm-action="select-node" data-node-id="${esc(n.id)}">${esc(rmType(n).label)}：${esc(rmDisplayLabel(n))}</button><p>${esc(RM_STATUSES[rmEpistemicStatus(n)])}／${esc(RM_CERTAINTIES[n.certainty] || '未確認')}${n.effectiveTime ? `／${esc(n.effectiveTime)}` : ''}${n.medication ? `／${esc(events[n.medication.eventType] || events.unknown)}` : ''}</p>${n.evidence ? `<p>根拠：${esc(n.evidence)}</p>` : ''}${(n.sourceRefs || []).length ? `<p>参照：${(n.sourceRefs || []).map(r => esc(`${r.sourceType}:${r.sourceId}`)).join('、')}</p>` : ''}${n.type === 'nursing_problem' ? `<p>根拠カード：${findRelationEvidence(map, n.id, cp).sourceRefs.map(r => esc(`${r.sourceType}:${r.sourceId}`)).join('、') || '根拠がありません'}</p>` : ''}${n.type === 'nursing_problem' ? rmSufficiencyLineHtml(map, n, cp) : ''}</li>`).join('')}</ol><h3>矢印の意味</h3><ul>${map.edges.map(e => `<li><button type="button" class="btn btn-outline" data-rm-action="select-edge" data-edge-id="${esc(e.id)}">${esc(byId.get(e.source)?.label || '不明')} → ${esc(byId.get(e.target)?.label || '不明')}</button>：${esc(RM_RELATIONS.find(r => r.key === e.relation)?.label || '関連する')}${e.predicted ? '（予測）' : ''}${e.evidence ? `／${esc(e.evidence)}` : ''}</li>`).join('')}</ul></details>`;
    }

    function normalizeRelationMap(raw) {
      if (!raw || typeof raw !== 'object' || !Array.isArray(raw.nodes)) return null;
      if (raw.schemaVersion && raw.schemaVersion !== '1.0.0') return null;
      const v1 = raw.version !== 2;
      const nodes = [];
      const seen = new Set();
      raw.nodes.slice(0, RM_MAX_NODES).forEach(n => {
        if (!n || typeof n !== 'object') return;
        let id = rmSafeId(n.id);
        if (!id || seen.has(id)) id = rmNewId('n');
        seen.add(id);
        let type = v1 ? (RM_V1_KIND[n.kind] || 'pathophysiology') : (RM_TYPE_BY_KEY.has(n.type) ? n.type : 'pathophysiology');
        let label = String((v1 ? n.text : n.label) == null ? '' : (v1 ? n.text : n.label)).slice(0, RM_TEXT_MAX * 2);
        let priority = Number.isFinite(Number(n.priority)) ? Number(n.priority) : 0;
        if (v1 && type === 'symptom' && /^(?:検査|バイタル)[:：]/.test(label)) { type = 'lab'; label = label.replace(/^(?:検査|バイタル)[:：]\s*/, ''); }
        if (type === 'nursing_problem') {
          const m = label.match(/^#\s*(\d+)\s*/);
          if (m) { if (!priority) priority = Number(m[1]); label = label.slice(m[0].length); }
        }
        nodes.push({
          id, type, label,
          ...rmClinicalFields({ ...n, type, label }),
          evidence: String(n.evidence || ''),
          observed: v1 ? true : n.observed !== false,
          source: ['record', 'knowledge', 'user', 'plan', 'ai'].includes(n.source) ? n.source : (v1 ? 'user' : 'record'),
          added: !v1 && n.added === true,
          ...(typeof n.attachTo === 'string' && rmSafeId(n.attachTo) ? { attachTo: n.attachTo } : {}),
          ...(n.detached === true ? { detached: true } : {}),
          ...(n.basic === true ? { basic: true } : {}),
          ...(type === 'nursing_problem' && typeof n.note === 'string' && n.note.trim() ? { note: n.note.trim().slice(0, RM_NOTE_MAX) } : {}),
          priority: type === 'nursing_problem' ? priority : 0,
          x: Number.isFinite(Number(n.x)) ? Number(n.x) : 0,
          y: Number.isFinite(Number(n.y)) ? Number(n.y) : 0,
          itemIds: Array.isArray(n.itemIds) ? n.itemIds.filter(x => rmSafeId(x)).slice(0, 20) : [],
          ...([0, 1, 2].includes(n.phase) ? { phase: n.phase } : {})
        });
      });
      const byId = new Map(nodes.map(n => [n.id, n]));
      nodes.forEach(n => { if (n.attachTo && !byId.has(n.attachTo)) delete n.attachTo; });
      const edges = [];
      const pairs = new Set();
      const rawEdges = v1 ? (Array.isArray(raw.links) ? raw.links.map(l => l && ({ source: l.from, target: l.to, predicted: !!l.dashed, relation: 'causes', evidence: l.label || '' })) : [])
        : (Array.isArray(raw.edges) ? raw.edges : []);
      rawEdges.slice(0, RM_MAX_EDGES * 2).forEach(e => {
        if (!e || !byId.has(e.source) || !byId.has(e.target) || e.source === e.target) return;
        let source = e.source, target = e.target, relation = RM_RELATION_KEYS.has(e.relation) ? e.relation : 'related_to';

        if (v1) {
          const a = byId.get(source), b = byId.get(target);
          if (['treatment', 'medication'].includes(b.type) && !['treatment', 'medication'].includes(a.type)) { source = b.id; target = a.id; relation = 'treats'; }
          else if (['treatment', 'medication'].includes(a.type) && b.type === 'disease') relation = 'treats';
        }
        const pk = `${source}>${target}:${relation}`;
        if (pairs.has(pk)) return;
        pairs.add(pk);
        const edgeId = rmSafeId(e.id);
        edges.push({ id: edgeId && !edges.some(x => x.id === edgeId) ? edgeId : rmNewId('e'), source, target, relation, predicted: !!e.predicted, certainty: Object.hasOwn(RM_CERTAINTIES, e.certainty) ? e.certainty : 'uncertain', origin: ['manual', 'rule', 'import', 'ai', 'migration'].includes(e.origin) ? e.origin : 'migration', evidence: String(e.evidence || '') });
      });
      const map = { version: 2, nodes, edges: edges.slice(0, RM_MAX_EDGES), bands: Array.isArray(raw.bands) && !v1 ? raw.bands.filter(b => b && Number.isFinite(b.y1) && Number.isFinite(b.y2)).slice(0, 12).map(b => ({ y1: b.y1, y2: b.y2, p: Number(b.p) || 0 })) : [], headers: Array.isArray(raw.headers) && !v1 ? raw.headers.filter(h => h && Number.isFinite(h.x1) && Number.isFinite(h.x2)).slice(0, 8).map(h => ({ x1: h.x1, x2: h.x2, label: String(h.label || '').slice(0, 30) })) : [],
        source: String(raw.source || 'manual'), layoutStyle: Number(raw.layoutStyle) || 1, buildVersion: Number(raw.buildVersion) || 0,
        ...(raw.addedStash && Array.isArray(raw.addedStash.nodes) && Array.isArray(raw.addedStash.edges) ? { addedStash: { nodes: raw.addedStash.nodes.slice(0, RM_MAX_NODES), edges: raw.addedStash.edges.slice(0, RM_MAX_EDGES), created: Array.isArray(raw.addedStash.created) ? raw.addedStash.created.slice(0, RM_MAX_EDGES) : [], positions: raw.addedStash.positions && typeof raw.addedStash.positions === 'object' ? raw.addedStash.positions : {}, bands: Array.isArray(raw.addedStash.bands) ? raw.addedStash.bands : [], headers: Array.isArray(raw.addedStash.headers) ? raw.addedStash.headers : [] } } : {}), createdAt: raw.createdAt || null, updatedAt: raw.updatedAt || null };
      rmRenumberProblems(map, { keepOrder: true });
      if (typeof raw.patientId === 'string') map.patientId = raw.patientId;
      rmPrepareClinicalMap(map);
      if (v1 && nodes.length) layoutRelationMap(map);
      return map;
    }

    function rmRenumberProblems(map, { keepOrder = true } = {}) {
      const probs = map.nodes.filter(n => n.type === 'nursing_problem');
      probs.sort((a, b) => (keepOrder ? ((a.priority || 999) - (b.priority || 999)) : 0) || map.nodes.indexOf(a) - map.nodes.indexOf(b));
      probs.forEach((p, i) => { p.priority = i + 1; });
      return map;
    }

    const RM_PROBLEM_NOTES = {
      'ボディイメージ混乱': '体の変化を、まだ受け止めきれずにいる',
      '非効果的気道浄化': '痰をうまく出せず、気道に分泌物がたまっている',
      '術後呼吸器合併症リスク状態': '術後に無気肺・肺炎を起こすおそれがある',
      '非効果的呼吸パターン': '呼吸が浅く、十分に換気できていない',
      'ガス交換障害': '酸素を十分に取り込めず、息苦しさがある',
      '体液量過剰': '体に水分がたまり、むくみがある',
      '非効果的健康自主管理（塩分制限・内服の継続）': '塩分制限や内服を続けることが難しい',
      '血糖不安定リスク状態': '血糖値が変動するおそれがある',
      '不安定な血糖値のリスク状態': '血糖値が変動するおそれがある',
      '嚥下障害': 'うまく飲み込めず、むせがある',
      '誤嚥リスク状態': '誤嚥（食べ物・唾液が気管に入る）のおそれがある',
      '体液量不足（脱水）': '体の水分が足りず、脱水がある',
      '言語的コミュニケーション障害': '言葉で思いを伝えにくい',
      '出血リスク状態': '抗凝固薬で出血するおそれがある',
      '体液量不足リスク状態（利尿薬による過剰な利尿）': '利尿薬で水分が出すぎて、脱水になるおそれがある',
      '感染リスク状態': '創部や管から感染を起こすおそれがある',
      '急性疼痛（手術創部の侵襲）': '手術の傷の痛みがある',
      '消化管運動機能障害（術後の腸蠕動の低下）': '術後に腸の動きが弱まり、お腹が張っている',
      '消化管運動機能障害リスク状態（術後イレウス）': '術後イレウス（腸閉塞）を起こすおそれがある',
      '栄養摂取量不足（消化吸収の変化に関連した低栄養状態）': '胃の手術後で食べられる量が少なく、栄養が足りていない',
      '栄養摂取量不足': '食事が十分にとれず、栄養が足りていない',
      '皮膚組織統合性障害（糖尿病性足潰瘍）': '足の傷（潰瘍）があり、痛みを感じにくく治りにくい',
      '非効果的健康自主管理（食事療法・インスリン・受診の継続）': '食事・インスリン・通院を続けることが難しい',
      '家族の知識不足（食事の準備・飲酒への対応）': '家族が食事づくりや飲酒への対応をどうすればよいかわからない',
      '栄養摂取量不足（消化吸収の変化に関連）': '胃の手術後で食べられる量が少なく、栄養が足りなくなるおそれがある',
      '静脈血栓塞栓症リスク状態（深部静脈血栓症・肺塞栓症）': '足の静脈に血栓ができ、肺塞栓を起こすおそれがある',
      '急性混乱（術後せん妄）': '術後せん妄があり、混乱している',
      '急性混乱リスク状態（術後せん妄）': '術後せん妄を起こすおそれがある',
      'セルフケア不足（活動制限・体力の低下）': '身の回りのこと（清潔・着替えなど）を自分でできない',
      '活動耐性低下（動くと息切れ・体力の低下）': '動くと息切れ・疲れが強く、活動を続けられない',
      '身体可動性障害': '自分で体を動かす・歩くことが難しい',
      '皮膚統合性障害（褥瘡）': '褥瘡（床ずれ）ができている',
      '褥瘡のリスク状態': '褥瘡（床ずれ）ができるおそれがある',
      '転倒転落リスク状態': '転倒・転落の危険性がある',
      '人工骨頭脱臼のリスク（術後の股関節の動き）': '人工骨頭が脱臼するおそれがある',
      '便秘': '便秘がある',
      '排尿障害（尿閉）': '尿を自分で出せない（尿閉）',
      '悪心': '吐き気がある',
      '睡眠パターン混乱': '夜によく眠れていない',
      '家族の不安（退院後の生活の変化に関連）': '家族が退院後の生活に不安を持っている',
      '知識不足（治療・退院後の生活）': '治療や退院後の生活について、わからないことがある'
    };

    const RM_LIFE_STAGES = [
      { max: 1, stage: '乳児期', crisis: '基本的信頼 対 不信', task: '養育者との信頼関係' },
      { max: 3, stage: '幼児前期', crisis: '自律性 対 恥・疑惑', task: '排泄・食事などの身辺の自立' },
      { max: 6, stage: '幼児後期', crisis: '自主性 対 罪悪感', task: '遊びを通した自発性・言葉の発達' },
      { max: 12, stage: '学童期', crisis: '勤勉性 対 劣等感', task: '学校生活・友人関係・学習の習慣' },
      { max: 22, stage: '青年期', crisis: '同一性 対 同一性の混乱', task: '自分らしさの確立・進路の選択' },
      { max: 39, stage: '成人前期', crisis: '親密性 対 孤立', task: '仕事に就く・家庭を築く' },
      { max: 64, stage: '壮年期', crisis: '生殖性 対 停滞', task: '仕事・家庭での責任を果たす・次の世代を育てる' },
      { max: 200, stage: '老年期', crisis: '統合 対 絶望', task: '体力・健康の衰えや退職・配偶者との死別に適応し、人生を受け入れる' }
    ];
    function rmLifeStage(age) { return Number.isFinite(age) && age >= 0 ? RM_LIFE_STAGES.find(s => age <= s.max) : null; }

    const RM_ACCEPT_STAGES = [
      { key: 'adapt', stage: '適応期', fink: '適応', re: /受け入れ|この体で|付き合っていく|付き合っていこう|工夫して|できることを増や|今の自分で/ },
      { key: 'defense', stage: '防衛期', fink: '承認', re: /できることは自分で|自分でやりたい|リハビリを?頑張|練習したい|少しずつでも/ },
      { key: 'grief', stage: '悲嘆期', fink: '防御的退行', re: /もうだめ|情けない|役に立たない|こんな体|見ようとし(?:ない|ません)|見ようとせず|触ろうとし(?:ない|ません)|人前に出られない|どうして(?:私|自分|俺)|なぜ(?:私|自分|俺)|生きていても|落ち込|涙|泣い|迷惑ばかり/ },
      { key: 'hope', stage: '回復への期待期', fink: '防御的退行', re: /元に戻る|元通り|また歩ける|すぐ(?:に)?(?:良く|よく)なる|治ったら|治るはず|戻るはず|前みたいに/ },
      { key: 'shock', stage: 'ショック期', fink: '衝撃', re: /信じられない|実感がない|夢みたい|何が起き|頭が真っ白/ }
    ];

    const RM_DISABILITY_RE = /片麻痺|対麻痺|四肢麻痺|麻痺|失語|切断|人工肛門|ストーマ|ストマ|脊髄損傷|失明|視力を失|喉頭摘出|透析導入|永久気管孔/;

    const RM_ROLE_RE = /仕事|職場|復職|会社|店を|自営|農業|畑|家事|主婦|孫の世話|介護して|世話をして|自治会|役員|大学|高校|中学|学校|学業|部活/;

    const rmNoteKey = l => String(l || '').normalize('NFKC').replace(/\s+/g, '');
    const RM_PROBLEM_NOTE_BY_KEY = new Map(Object.entries(RM_PROBLEM_NOTES).map(([k, v]) => [rmNoteKey(k), v]));
    function rmPlainNote(label) { return RM_PROBLEM_NOTE_BY_KEY.get(rmNoteKey(label)) || ''; }
    const RM_PROBLEM_CATEGORIES = [
      { key: 'resp', rank: 1, re: /気道|呼吸|ガス交換|換気|無気肺|肺炎|肺合併症|誤嚥|窒息|排痰|痰|息苦し|酸素を十分/ },
      { key: 'circ', rank: 2, re: /心拍出|循環|出血|ショック|体液量|組織灌流|不整脈|血栓|塞栓|神経血管|脱水|水分がたまり|むくみ|浮腫/ },
      { key: 'inf', rank: 3, re: /感染|縫合不全/ },
      { key: 'skin', rank: 3.5, re: /皮膚|褥瘡|床ずれ|血糖/ },
      { key: 'pain', rank: 4, re: /疼痛|痛/ },
      { key: 'disloc', rank: 4.6, re: /脱臼/ },
      { key: 'fall', rank: 4.5, re: /転倒|転落|せん妄|急性混乱|身体損傷/ },
      { key: 'nutr', rank: 5, re: /栄養|摂取|嚥下|飲み込|悪心|嘔気|吐き気|食事が/ },
      { key: 'act', rank: 7, re: /セルフケア|活動|可動性|ADL|移動|入浴|身の回り|体を動かす|歩く|歩行/ },
      { key: 'elim', rank: 7.5, re: /排泄|排便|排尿|便秘|消化管|腸|お腹|イレウス|尿/ },
      { key: 'sleep', rank: 8, re: /睡眠|眠れ/ },
      { key: 'mgmt', rank: 8.5, re: /健康管理|健康自主管理|自己管理|服薬|治療計画|内服|塩分制限/ },
      { key: 'comm', rank: 8.2, re: /コミュニケーション|言語|言葉で/ },
      { key: 'anx', rank: 9, re: /不安|恐怖|心理|ボディイメージ|知識|コーピング|役割|家族|わからない/ }
    ];

    const RM_PROBLEM_EVIDENCE = {
      act: /歩行|歩け|移動|車椅子|車いす|ベッド上|安静|臥床|筋力|ADL|介助|立位|座位|起き上が|麻痺|骨折|リハビリ|MMT|ふらつ|動け|寝返り/,
      fall: /転倒|転落|ふらつ|せん妄|夜間.{0,6}トイレ|つまず|見当識/,
      disloc: /脱臼|人工骨頭|人工股関節|股関節|内転|内旋/,
      pain: /痛|NRS|VAS/,
      nutr: /食事|摂取|食欲|体重|Alb|アルブミン|嚥下|むせ|残食/,
      sleep: /眠|睡眠|不眠|中途覚醒/,
      elim: /排便|排尿|便秘|尿|ガス/,
      anx: /不安|心配|怖|恐|落ち込|眠れない/,
      resp: /呼吸|SpO2|痰|咳|息切れ|息苦し|喘鳴/,
      circ: /血圧|脈拍|浮腫|むくみ|出血|Hb|尿量/,
      inf: /発熱|体温|WBC|CRP|創|ドレーン|カテーテル/,
      skin: /皮膚|発赤|褥瘡|浮腫|ブレーデン|乾燥/,
      mgmt: /服薬|飲み忘れ|自己管理|塩分|指導|理解|知識/,
      comm: /言葉|話せ|失語|構音|聞こえ/
    };

    const RM_PROBLEM_MECHANISM = {
      act: '安静・痛み・筋力低下で体を動かしにくい',
      disloc: '術後しばらくは股関節が外れやすい姿勢がある',
      fall: 'ふらつき・筋力低下・注意力の低下で転びやすい',
      pain: '組織の損傷・炎症で痛みが続く',
      nutr: '必要な量の栄養・水分を取れない',
      sleep: '症状・環境の変化で眠りが妨げられる',
      elim: '活動量の低下・治療の影響で排泄の働きが変わる',
      anx: '病気・治療・今後の生活の見通しが立たない',
      resp: '呼吸の働き・痰を出す力の低下',
      circ: '心臓・血管の働きの変化で循環が不安定',
      inf: '体を守る働きの低下・細菌の入り口がある',
      skin: '圧迫・湿潤・栄養低下で皮膚が弱くなる',
      mgmt: '病気・治療の理解や生活の調整が難しい',
      comm: '思いや必要なことを伝えにくい'
    };

    function rmCleanProblemLabel(label) {
      let t = String(label || '').trim().replace(/^[①-⑳]\s*/, '').normalize('NFKC').trim();
      for (let k = 0; k < 3; k++) t = t.replace(/^(?:#\s*\d+|看護問題\s*\d*|\d+\s*[.、):]|\(\d+\)|[①-⑳])\s*/, '').trim();
      return t;
    }

    function rmProblemSimKey(label) {
      const lb = String(label || ''), c = rmProblemCategory(lb).key;
      if (c === 'other') return null;
      const sub = c === 'act' ? (/セルフケア|入浴|更衣|整容|排泄の自立|身の回り|清潔|着替え/.test(lb) ? 'self' : /活動耐性|耐久|活動を続け|疲れ/.test(lb) ? 'tol' : 'mob') : '';
      return `${c}${sub}|${/リスク|可能性|おそれ|危険/.test(lb) ? 'r' : 'a'}`;
    }
    function rmProblemCategory(label) { return RM_PROBLEM_CATEGORIES.find(c => c.re.test(String(label || ''))) || { key: 'other', rank: 8.5 }; }

    function rmFlowEdges(map) {

      return map.edges.map(e => e.relation === 'treats' ? { from: e.target, to: e.source, treat: true } : { from: e.source, to: e.target });
    }
    const RM_ATTACH_GAP = 0;

    const RM_STACK_MAX = 4, RM_STACK_GAP = 36;

    function rmLabAttachments(map) {
      const byId = new Map(map.nodes.map(n => [n.id, n]));
      const res = new Map();
      map.nodes.forEach(n => {
        if (!['lab', 'vital'].includes(n.type) || n.detached || map.edges.some(e => e.target === n.id)) return;
        const outs = map.edges.filter(e => e.source === n.id && byId.has(e.target) && !['lab', 'vital'].includes(byId.get(e.target).type) && e.relation !== 'treats');
        if (!outs.length) return;
        const host = outs.find(e => byId.get(e.target).type !== 'nursing_problem') || outs[0];
        res.set(n.id, host.target);
      });
      return res;
    }

    function rmPhaseOfItems(items) {
      let best = null;
      (items || []).forEach(i => {
        if (!i) return;
        const t = String(i.timestamp || '').normalize('NFKC');
        let p = null;
        if (/入院前|既往|生活歴|現病歴/.test(t) || i.admissionPhase === 'preadmission') p = 0;
        if (/入院時|術前|手術当日|術当日|入院当日|入院1日目|発症/.test(t)) p = 1;
        const m = t.match(/(?:入院|術後|病日)\s*(\d+)\s*日目|術後|POD\s*\d+/);
        if (m) p = /術後|POD/.test(m[0]) ? 2 : (Number(m[1]) >= 2 ? 2 : 1);
        if (p !== null && (best === null || p > best)) best = p;
      });
      return best;
    }

    function layoutRelationMap(map) {
      if (!map || !map.nodes.length) return map;
      layoutRelationMapOnce(map, { balance: true });
      let plain = null;
      try { plain = JSON.parse(JSON.stringify(map)); layoutRelationMapOnce(plain, { balance: false }); } catch (e) { return map; }
      const cross = m => { try { return rmRouteEdges(m).bridges; } catch (e) { return Infinity; } };
      if (cross(plain) < cross(map)) {
        const pos = new Map(plain.nodes.map(n => [n.id, n]));
        map.nodes.forEach(n => { const q = pos.get(n.id); if (!q) return; n.x = q.x; n.y = q.y; if (q.attachTo) n.attachTo = q.attachTo; else delete n.attachTo; });
        Object.keys(plain).filter(k => !['nodes', 'edges'].includes(k)).forEach(k => { map[k] = plain[k]; });
      }
      return map;
    }
    function layoutRelationMapOnce(map, { balance = true } = {}) {
      if (!map || !map.nodes.length) return map;
      map.layoutStyle = RM_LAYOUT_STYLE;
      const byId = new Map(map.nodes.map(n => [n.id, n]));

      const attach = rmLabAttachments(map);
      map.nodes.forEach(n => { if (attach.has(n.id)) n.attachTo = attach.get(n.id); else delete n.attachTo; });
      const hung = new Map();
      attach.forEach((host, lab) => { if (!hung.has(host)) hung.set(host, []); hung.get(host).push(byId.get(lab)); });
      const blockH = n => rmNodeSize(n).h + (hung.get(n.id) || []).reduce((h, l) => h + rmNodeSize(l).h + RM_ATTACH_GAP, 0);
      const linked = new Set(); map.edges.forEach(e => { linked.add(e.source); linked.add(e.target); });
      const loose = map.nodes.filter(n => !attach.has(n.id) && !linked.has(n.id) && !n.basic && !(hung.get(n.id) || []).length);
      const ids = map.nodes.filter(n => !attach.has(n.id) && !loose.includes(n)).map(n => n.id);

      const flows = rmFlowEdges(map).map(f => (attach.has(f.from) && !f.treat ? { ...f, from: attach.get(f.from) } : f))
        .filter(f => byId.has(f.from) && byId.has(f.to) && f.from !== f.to && !attach.has(f.from) && !attach.has(f.to));
      const out = new Map(ids.map(id => [id, []])), inn = new Map(ids.map(id => [id, []]));

      const state = new Map();
      const keep = [];
      const visit = id => {
        state.set(id, 1);
        flows.filter(f => f.from === id).forEach(f => {
          const s = state.get(f.to);
          if (s === 1) return;
          keep.push(f);
          if (!s) visit(f.to);
        });
        state.set(id, 2);
      };
      ids.filter(id => !flows.some(f => f.to === id)).concat(ids).forEach(id => { if (!state.get(id)) visit(id); });
      const uniq = new Set();
      const treatFlow = new Set();
      keep.forEach(f => { const k = `${f.from}>${f.to}`; if (f.treat) treatFlow.add(k); if (uniq.has(k)) return; uniq.add(k); out.get(f.from).push(f.to); inn.get(f.to).push(f.from); });
      const step = (p, id) => (treatFlow.has(`${p}>${id}`) ? 0 : 1);

      const hasFacts = map.nodes.some(n => n.type === 'patient_fact');
      const minRank = n => (n.type === 'patient_fact' || !hasFacts ? 0 : 1);
      const rank = new Map();
      const order = [];
      const indeg = new Map(ids.map(id => [id, inn.get(id).length]));
      const queue = ids.filter(id => !indeg.get(id));
      while (queue.length) { const id = queue.shift(); order.push(id); out.get(id).forEach(t => { indeg.set(t, indeg.get(t) - 1); if (!indeg.get(t)) queue.push(t); }); }
      ids.forEach(id => { if (!order.includes(id)) order.push(id); });
      order.forEach(id => {
        const n = byId.get(id);
        const r = Math.max(minRank(n), ...inn.get(id).map(p => (rank.get(p) ?? 0) + step(p, id)));
        rank.set(id, n.type === 'patient_fact' && !inn.get(id).length ? 0 : r);
      });

      const probIds = new Set(map.nodes.filter(n => n.type === 'nursing_problem').map(n => n.id));
      const maxNonProb = Math.max(0, ...ids.filter(id => !probIds.has(id)).map(id => rank.get(id)));
      [...order].reverse().forEach(id => {
        const n = byId.get(id);
        if (n.type === 'patient_fact' || n.type === 'nursing_problem' || inn.get(id).length || !out.get(id).length) return;
        const succ = Math.min(...out.get(id).map(t => (probIds.has(t) ? maxNonProb + 1 : rank.get(t))));
        if (succ - 1 > rank.get(id)) rank.set(id, succ - 1);
      });

      const nonProb = ids.map(id => byId.get(id)).filter(n => n.type !== 'nursing_problem');
      let lastRank = (nonProb.length ? Math.max(...nonProb.map(n => rank.get(n.id))) : 0) + 1;
      ids.forEach(id => { if (byId.get(id).type === 'nursing_problem') rank.set(id, lastRank); });

      const band = new Map();
      const bandOf = (id, seenSet = new Set()) => {
        if (band.has(id)) return band.get(id);
        if (seenSet.has(id)) return 999;
        seenSet.add(id);
        const n = byId.get(id);
        let b = n.type === 'nursing_problem' ? (n.priority || 999) : 999;
        out.get(id).forEach(t => { b = Math.min(b, bandOf(t, seenSet)); });
        band.set(id, b);
        return b;
      };
      ids.forEach(id => bandOf(id));

      const probPri = map.nodes.filter(n => n.type === 'nursing_problem').map(n => n.priority || 999).sort((a, b) => a - b);
      if (probPri.length >= 3) {
        const reach = new Map();
        const reachOf = (id, seenSet = new Set()) => {
          if (reach.has(id)) return reach.get(id);
          if (seenSet.has(id)) return new Set();
          seenSet.add(id);
          const r = new Set(byId.get(id).type === 'nursing_problem' ? [id] : []);
          out.get(id).forEach(t => reachOf(t, seenSet).forEach(x => r.add(x)));
          reach.set(id, r);
          return r;
        };
        ids.forEach(id => reachOf(id));
        const trunkVal = probPri[Math.ceil(probPri.length / 2) - 1] + 0.5;
        ids.forEach(id => {
          const n = byId.get(id);
          if (n.type === 'nursing_problem') return;
          if (n.type === 'disease' || reach.get(id).size * 2 >= probPri.length) band.set(id, trunkVal);
        });
      }

      map.edges.forEach(e => { if (e.relation === 'treats' && band.get(e.source) === 999 && band.has(e.target)) band.set(e.source, band.get(e.target)); });

      treatFlow.forEach(k => { const [t, tr] = k.split('>'); if (band.has(t) && byId.get(tr) && ['treatment', 'medication'].includes(byId.get(tr).type)) band.set(tr, band.get(t)); });

      const head = new Map(), members = new Map();
      const treatTargets = new Set([...treatFlow].map(k => k.split('>')[0]));
      const stackable = (u, v) => {
        const nu = byId.get(u), nv = byId.get(v);

        if (!nu || !nv || probIds.has(u) || probIds.has(v) || [nu.type, nv.type].some(t => ['patient_fact', 'treatment', 'medication'].includes(t))) return false;

        if (treatTargets.has(u)) return false;
        return out.get(u).length === 1 && inn.get(v).length === 1 && band.get(u) === band.get(v);
      };
      order.forEach(id => {
        const p = inn.get(id).length === 1 ? inn.get(id)[0] : null;
        if (p && head.has(p) && stackable(p, id)) {
          const h = head.get(p), mem = members.get(h);
          if (mem.length < RM_STACK_MAX && mem[mem.length - 1] === p) { mem.push(id); head.set(id, h); return; }
        }
        head.set(id, id); members.set(id, [id]);
      });
      const lastOf = h => members.get(h)[members.get(h).length - 1];
      const heads = ids.filter(id => head.get(id) === id);
      const sInn = new Map(heads.map(h => [h, [...new Set(inn.get(h).map(x => head.get(x)))].filter(x => x !== h)]));
      const sOut = new Map(heads.map(h => [h, [...new Set(out.get(lastOf(h)).map(x => head.get(x)))].filter(x => x !== h)]));
      const hr = new Map();

      const hstep = (x, h) => (members.get(x).some(m => out.get(m).includes(h) && !treatFlow.has(`${m}>${h}`)) ? 1 : members.get(x).some(m => treatFlow.has(`${m}>${h}`)) ? 0 : 1);
      const phaseOf = h => Math.max(-1, ...members.get(h).map(m => (Number.isInteger(byId.get(m).phase) ? byId.get(m).phase : -1)));
      const rankHeads = floorOf => {
        hr.clear();
        order.filter(id => head.get(id) === id && !probIds.has(id)).forEach(h => {
          const n = byId.get(h), ps = sInn.get(h).filter(x => !probIds.has(x));
          hr.set(h, n.type === 'patient_fact' && !ps.length ? 0 : Math.max(minRank(n), floorOf(h), ...ps.map(x => (hr.get(x) ?? 0) + hstep(x, h))));
        });
      };
      rankHeads(() => 0);

      const treatRanks = heads.filter(h => !probIds.has(h) && ['treatment', 'medication'].includes(byId.get(h).type) && phaseOf(h) !== 2).map(h => hr.get(h));
      if (treatRanks.length) { const tr = Math.min(...treatRanks); rankHeads(h => (phaseOf(h) === 2 && !['treatment', 'medication'].includes(byId.get(h).type) ? tr + 1 : 0)); }
      const maxHr = Math.max(0, ...hr.values());
      [...order].reverse().forEach(h => {
        if (head.get(h) !== h || probIds.has(h)) return;
        const n = byId.get(h);
        // v.293: 患者の背景・根拠の記録（年齢・家族歴・出血量など）は左端にまとめず、つながる先のすぐ左に置く（長い線を減らす）
        const evidenceOnly = n.type === 'patient_fact';
        if ((n.type === 'patient_fact' && !evidenceOnly) || sInn.get(h).length || !sOut.get(h).length) return;
        if (members.get(h).some(m => treatTargets.has(m))) return;
        const succ = Math.min(...sOut.get(h).map(t => (probIds.has(t) ? maxHr + 1 : hr.get(t))));
        if (succ - 1 > hr.get(h)) hr.set(h, succ - 1);
      });

      if (balance) {
        const lastR = Math.max(0, ...hr.values()) + 1;
        const rOf = t => (probIds.has(t) ? lastR : hr.get(t));
        for (let pass = 0; pass < 4; pass++) {
          let moved = false;
          [...order].reverse().forEach(h => {
            if (head.get(h) !== h || probIds.has(h)) return;
            if (members.get(h).some(m => ['patient_fact', 'disease'].includes(byId.get(m).type) || treatTargets.has(m))) return;
            const ins = sInn.get(h).filter(x => !probIds.has(x)), outs = sOut.get(h);
            if (!ins.length || !outs.length) return;
            const lo = Math.max(...ins.map(x => hr.get(x) + hstep(x, h)));
            const hi = Math.min(...outs.map(t => rOf(t) - hstep(h, t)));
            if (!(hi >= lo)) return;

            const toProb = outs.some(t => probIds.has(t));
            const cost = r => ins.reduce((c, x) => c + (r - hr.get(x)), 0) + outs.reduce((c, t) => c + (rOf(t) - r), 0) + (toProb ? (hi - r) : (r - lo)) * 0.01;
            let best = hr.get(h), bc = cost(best);
            for (let r = lo; r <= hi; r++) { const c = cost(r); if (c < bc - 1e-9) { bc = c; best = r; } }
            if (best !== hr.get(h)) { hr.set(h, best); moved = true; }
          });
          if (!moved) break;
        }
      }
      // A nursing problem sits one rank after its latest cause, as in textbook relation maps;
      // it is not forced into a shared right-hand column.
      const probRank = new Map();
      const rankOfNode = id => (probIds.has(id) ? probRank.get(id) : hr.get(head.get(id))) ?? 0;
      for (let pass = 0; pass < 6; pass++) {
        let changed = false;
        probIds.forEach(id => {
          const r = Math.max(1, ...(inn.get(id) || []).filter(q => q !== id).map(q => rankOfNode(q) + 1));
          if (probRank.get(id) !== r) { probRank.set(id, r); changed = true; }
        });
        if (!changed) break;
      }
      lastRank = Math.max(0, ...hr.values(), ...probRank.values());

      ids.forEach(id => rank.set(id, probIds.has(id) ? probRank.get(id) : hr.get(head.get(id))));
      const stackW = h => Math.max(...members.get(h).map(m => rmNodeSize(byId.get(m)).w));
      const stackH = h => members.get(h).reduce((sum, m) => sum + blockH(byId.get(m)), 0) + (members.get(h).length - 1) * RM_STACK_GAP;
      const cols = [];
      heads.forEach(id => { const r = rank.get(id); (cols[r] = cols[r] || []).push({ id, i: ids.indexOf(id) }); });
      for (let r = 0; r < cols.length; r++) cols[r] = cols[r] || [];
      const pos = new Map();
      const setPos = () => cols.forEach(c => c.forEach((e, k) => pos.set(e.id, k)));
      const sortCol = (c, nb, isProb) => {
        c.forEach(e => { const ps = nb(e.id).map(x => pos.get(x)).filter(v => v !== undefined); e.bary = ps.length ? ps.reduce((a, b) => a + b, 0) / ps.length : e.bary ?? e.i; });
        c.sort((a, b) => isProb ? (byId.get(a.id).priority - byId.get(b.id).priority) : ((band.get(a.id) - band.get(b.id)) || (a.bary - b.bary) || (a.i - b.i)));
      };
      cols.forEach(c => c.forEach(e => { e.bary = e.i; }));
      cols.forEach((c, r) => sortCol(c, () => [], r === lastRank));
      setPos();

      for (let it = 0; it < 4; it++) {
        for (let r = 1; r < cols.length; r++) { sortCol(cols[r], id => sInn.get(id), r === lastRank); setPos(); }
        for (let r = cols.length - 2; r >= 0; r--) { sortCol(cols[r], id => sOut.get(id), false); setPos(); }
      }

      cols.forEach(c => {
        const tr = c.filter(e => ['treatment', 'medication'].includes(byId.get(e.id).type) && members.get(e.id).length === 1);
        tr.forEach(e => {
          const tgtHeads = [...treatFlow].filter(k => k.endsWith(`>${e.id}`)).map(k => head.get(k.split('>')[0]));
          const k0 = c.findIndex(x => tgtHeads.includes(x.id));
          if (k0 < 0) return;
          c.splice(c.indexOf(e), 1);
          let k = c.findIndex(x => tgtHeads.includes(x.id));
          while (k + 1 < c.length && ['treatment', 'medication'].includes(byId.get(c[k + 1].id).type) && tr.includes(c[k + 1])) k++;
          c.splice(k + 1, 0, e);
        });
      });
      setPos();

      const colX = [];
      let x = 0;
      const rankOf = new Map();
      cols.forEach((c, r) => c.forEach(e => members.get(e.id).forEach(m => rankOf.set(m, r))));
      const gapAfter = r => {
        const outs = new Set(), ins = new Set();
        map.edges.forEach(e => {
          const a = rankOf.get(e.source), b = rankOf.get(e.target);
          if (a === undefined || b === undefined || a >= b) return;
          if (a === r) outs.add(e.source);
          if (b === r + 1) ins.add(e.target);
        });
        return Math.max(RM_COL_GAP_MIN, Math.min(RM_COL_GAP_MAX, RM_COL_GAP_BASE + RM_COL_GAP_PER_LINE * (outs.size + ins.size)));
      };
      cols.forEach((c, r) => {
        colX[r] = x;
        const w = c.length ? Math.max(...c.map(e => stackW(e.id))) : RM_RECT_W;
        c.forEach(e => members.get(e.id).forEach(m => { const n = byId.get(m); n.x = Math.round(x + (w - rmNodeSize(n).w) / 2); }));
        x += w + gapAfter(r);
      });

      // Pack each column independently. Shared problem bands formerly reserved
      // every band's tallest stack across every column, accumulating empty space.
      const heights = cols.map(c => c.reduce((sum, e) => sum + stackH(e.id), 0) + Math.max(0, c.length - 1) * RM_ROW_GAP);
      const height = Math.max(0, ...heights);
      const offsets = new Map();
      heads.forEach(h => {
        let offset = 0;
        members.get(h).forEach(m => { offsets.set(m, offset); offset += blockH(byId.get(m)) + RM_STACK_GAP; });
      });
      const place = (h, top) => members.get(h).forEach(m => { byId.get(m).y = Math.round(top + offsets.get(m)); });
      cols.forEach((c, r) => {
        let y = (height - heights[r]) / 2;
        c.forEach(e => { place(e.id, y); y += stackH(e.id) + RM_ROW_GAP; });
      });
      // Project neighbor alignment onto ordered, non-overlapping column positions.
      // Merging decreasing groups gives a bounded placement without stretching height.
      const align = (c, r) => {
        let offset = 0;
        const groups = [];
        c.forEach((e, index) => {
          const targets = [];
          members.get(e.id).forEach(m => {
            const relativeCenter = offsets.get(m) + rmNodeSize(byId.get(m)).h / 2;
            [...inn.get(m), ...out.get(m)].forEach(id => {
              if (head.get(id) === e.id || rank.get(id) === r) return;
              const n = byId.get(id);
              targets.push(n.y + rmNodeSize(n).h / 2 - relativeCenter);
            });
            if (byId.get(m).type === 'disease') targets.push(height / 2 - relativeCenter);
          });
          const top = targets.length ? targets.reduce((sum, y) => sum + y, 0) / targets.length : byId.get(e.id).y;
          groups.push({ start: index, end: index, value: top - offset, weight: 1 });
          while (groups.length > 1 && groups.at(-2).value > groups.at(-1).value) {
            const last = groups.pop(), previous = groups.pop(), weight = last.weight + previous.weight;
            groups.push({ start: previous.start, end: last.end, value: (last.value * last.weight + previous.value * previous.weight) / weight, weight });
          }
          offset += stackH(e.id) + RM_ROW_GAP;
        });
        offset = 0;
        const slack = height - heights[r];
        groups.forEach(group => {
          const shift = Math.max(0, Math.min(slack, group.value));
          for (let k = group.start; k <= group.end; k++) { place(c[k].id, offset + shift); offset += stackH(c[k].id) + RM_ROW_GAP; }
        });
      };
      for (let pass = 0; pass < 8; pass++) {
        cols.forEach(align);
        for (let r = cols.length - 1; r >= 0; r--) align(cols[r], r);
      }

      hung.forEach((labs, hostId) => {
        const host = byId.get(hostId), hs = rmNodeSize(host);
        let y = host.y + hs.h + RM_ATTACH_GAP;
        labs.forEach(l => { const ls = rmNodeSize(l); l.x = Math.round(host.x + (hs.w - ls.w) / 2); l.y = Math.round(y); y += ls.h + RM_ATTACH_GAP; });
      });
      if (loose.length && ids.length) rmPlaceBelow(map, loose);
      const minY = Math.min(...map.nodes.map(n => n.y));
      map.nodes.forEach(n => { n.y = Math.round(n.y - minY); });

      map.bands = [];

      map.headers = [];
      return map;
    }

    function rmRect(n) { const s = rmNodeSize(n); return { x1: n.x, y1: n.y, x2: n.x + s.w, y2: n.y + s.h, cx: n.x + s.w / 2, cy: n.y + s.h / 2, w: s.w, h: s.h }; }
    function rmHitsRects(seg, rects, skip) {
      let c = 0;
      rects.forEach(r => {
        if (skip.has(r.id)) return;
        if (seg.y !== undefined) { if (seg.y > r.y1 && seg.y < r.y2 && Math.max(seg.a, seg.b) > r.x1 && Math.min(seg.a, seg.b) < r.x2) c++; }
        else if (seg.x > r.x1 && seg.x < r.x2 && Math.max(seg.a, seg.b) > r.y1 && Math.min(seg.a, seg.b) < r.y2) c++;
      });
      return c;
    }
    function rmRouteEdges(map) {
      const byId = new Map(map.nodes.map(n => [n.id, n]));
      const rects = map.nodes.map(n => ({ id: n.id, ...rmRect(n) }));
      const rectById = new Map(rects.map(r => [r.id, r]));
      const routes = [];

      const cols = [];
      rects.slice().sort((p, q) => p.x1 - q.x1).forEach(r => {
        const c = cols.find(c => r.x1 < c.x2 - 4 && r.x2 > c.x1 + 4);
        if (c) { c.x1 = Math.min(c.x1, r.x1); c.x2 = Math.max(c.x2, r.x2); } else cols.push({ x1: r.x1, x2: r.x2 });
      });
      cols.sort((p, q) => p.x1 - q.x1);
      const gapRight = x => { const k = cols.findIndex(c => c.x1 >= x - 1); return k > 0 ? { key: k, x1: cols[k - 1].x2, x2: cols[k].x1 } : null; };
      const gapLeft = x => { let k = -1; cols.forEach((c, i) => { if (c.x2 <= x + 1) k = i; }); return k >= 0 && k + 1 < cols.length ? { key: k + 1, x1: cols[k].x2, x2: cols[k + 1].x1 } : null; };

      const dirOf = e => { const a = rectById.get(e.source), b = rectById.get(e.target); return !a || !b ? 0 : b.x1 > a.x2 + 8 ? 1 : a.x1 > b.x2 + 8 ? -1 : 0; };
      const bent = e => { const a = rectById.get(e.source), b = rectById.get(e.target); return dirOf(e) && Math.abs(a.cy - b.cy) >= 2 && !(Math.abs(a.cy - b.cy) < 28 && Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1) >= 16); };
      const fanOut = new Map(), fanIn = new Map();
      map.edges.forEach(e => { if (!bent(e)) return; const d = dirOf(e); fanOut.set(e.source + d, (fanOut.get(e.source + d) || 0) + 1); fanIn.set(e.target + d, (fanIn.get(e.target + d) || 0) + 1); });
      const groups = new Map();
      const attachedEdge = e => { const s = byId.get(e.source); return !!(s && s.attachTo === e.target); };
      map.edges.forEach(e => {
        const a = rectById.get(e.source), b = rectById.get(e.target);
        if (!a || !b || attachedEdge(e)) return;
        const d = dirOf(e);
        if (d) {
          const right = d > 0;
          const sx = right ? a.x2 : a.x1, tx = right ? b.x1 : b.x2;

          const lane = (d < 0 ? 7 : 0) + (map.edges.some(o => o.source === e.target && o.target === e.source) ? (e.source < e.target ? -6 : 6) : 0);
          const sy = a.cy + lane, ty = b.cy + lane;

          if (Math.abs(sy - ty) < 2 && !rmHitsRects({ y: sy, a: sx, b: tx }, rects, new Set([e.source, e.target]))) { routes.push({ edge: e, pts: [[sx, sy], [tx, ty]] }); return; }
          // v.146: boxes that are almost level got a tiny dogleg (a few px step). Use one shared y inside both boxes and draw it straight.
          if (Math.abs(sy - ty) < 28) {
            const lo = Math.max(a.y1, b.y1) + 8, hi = Math.min(a.y2, b.y2) - 8;
            if (hi >= lo) {
              const y = Math.min(hi, Math.max(lo, (sy + ty) / 2));
              if (!rmHitsRects({ y, a: sx, b: tx }, rects, new Set([e.source, e.target]))) { routes.push({ edge: e, pts: [[sx, y], [tx, y]] }); return; }
            }
          }
          const gS = right ? gapRight(sx) : gapLeft(sx), gT = right ? gapLeft(tx) : gapRight(tx);
          const mid = g => g ? (g.x1 + g.x2) / 2 : null;
          const nearS = mid(gS) ?? sx + d * RM_COL_GAP / 2, nearT = mid(gT) ?? tx - d * RM_COL_GAP / 2;
          const skip = new Set([e.source, e.target]);
          const costS = rmHitsRects({ y: ty, a: nearS, b: tx }, rects, skip) + rmHitsRects({ x: nearS, a: sy, b: ty }, rects, skip);
          const costT = rmHitsRects({ y: sy, a: sx, b: nearT }, rects, skip) + rmHitsRects({ x: nearT, a: sy, b: ty }, rects, skip);

          let useT = costT <= costS;
          if (costT === costS) { if ((fanIn.get(e.target + d) || 0) > 1) useT = true; else if ((fanOut.get(e.source + d) || 0) > 1) useT = false; }
          const route = { edge: e, pts: null, sx, sy, tx, ty };
          routes.push(route);

          if (costS > 0 && costT > 0 && gS && gT && gS.key !== gT.key) {
            const xa = Math.min(nearS, nearT), xb = Math.max(nearS, nearT);
            const cands = [sy, ty];
            let topY = Infinity;
            rects.forEach(r => { if (r.x2 > xa && r.x1 < xb) { cands.push(r.y1 - 9, r.y2 + 9); topY = Math.min(topY, r.y1); } });
            if (topY < Infinity) cands.push(topY - 14);

            const spans = map.edges.filter(o => o !== e).map(o => { const p = rectById.get(o.source), q = rectById.get(o.target); return p && q ? { a: Math.min(p.cy, q.cy), b: Math.max(p.cy, q.cy), x1: Math.min(p.x2, q.x2), x2: Math.max(p.x1, q.x1) } : null; }).filter(Boolean);
            const crossEst = y => spans.filter(o => y > o.a + 1 && y < o.b - 1 && o.x2 > xa && o.x1 < xb).length;
            const free = cands.filter(y => !rmHitsRects({ y, a: xa, b: xb }, rects, skip) && !rmHitsRects({ x: nearS, a: sy, b: y }, rects, skip) && !rmHitsRects({ x: nearT, a: y, b: ty }, rects, skip));
            if (free.length) {
              const score = y => crossEst(y) * 60 + Math.abs(y - sy) + Math.abs(y - ty);
              const yc = free.sort((p, q) => score(p) - score(q))[0];
              route.yc = yc;
              [['S', gS, sy, yc], ['T', gT, yc, ty]].forEach(([part, g, ya, yb]) => {
                if (g.x2 - g.x1 < 16) { route['x' + part] = (g.x1 + g.x2) / 2; return; }
                const key = `${g.key}|C${e.id}${part}`;
                groups.set(key, { gap: g, routes: [], parts: [[route, part]], hs: [{ y: ya, side: right ? 'L' : 'R' }, { y: yb, side: right ? 'R' : 'L' }] });
              });
              return;
            }
          }
          const g = useT ? gT : gS;
          if (!g || g.x2 - g.x1 < 16) { route.pts = [[sx, sy], [useT ? nearT : nearS, sy], [useT ? nearT : nearS, ty], [tx, ty]]; return; }
          const key = `${g.key}|${useT ? 'T' + e.target : 'S' + e.source}|${d}`;
          if (!groups.has(key)) groups.set(key, { gap: g, routes: [], hs: [] });
          const gr = groups.get(key);
          gr.routes.push(route);
          gr.hs.push({ y: sy, side: right ? 'L' : 'R' }, { y: ty, side: right ? 'R' : 'L' });
        } else {

          const down = b.cy > a.cy;

          const blockBottom = r => Math.max(r.y2, ...map.nodes.filter(n => n.attachTo === r.id).map(n => rectById.get(n.id)?.y2 ?? r.y2));
          const sy = down ? blockBottom(a) : a.y1, ty = down ? b.y1 : blockBottom(b);
          let pts;
          if (Math.abs(a.cx - b.cx) < 2) pts = [[a.cx, sy], [b.cx, ty]];
          else { const my = (sy + ty) / 2; pts = [[a.cx, sy], [a.cx, my], [b.cx, my], [b.cx, ty]]; }
          routes.push({ edge: e, pts });
        }
      });

      const byGap = new Map();
      groups.forEach(gr => { gr.y1 = Math.min(...gr.hs.map(h => h.y)); gr.y2 = Math.max(...gr.hs.map(h => h.y)); const k = gr.gap.key; if (!byGap.has(k)) byGap.set(k, []); byGap.get(k).push(gr); });
      const inside = (y, g) => y > g.y1 + 1 && y < g.y2 - 1;
      const pairCost = (L, R) => R.hs.filter(h => h.side === 'L' && inside(h.y, L)).length + L.hs.filter(h => h.side === 'R' && inside(h.y, R)).length;
      byGap.forEach(list => {
        let order;
        if (list.length <= 6) {
          let best = null, bestCost = Infinity;
          const perm = (rest, cur) => {
            if (!rest.length) { let c = 0; for (let i = 0; i < cur.length; i++) for (let j = i + 1; j < cur.length; j++) c += pairCost(cur[i], cur[j]); if (c < bestCost) { bestCost = c; best = cur.slice(); } return; }
            rest.forEach((g, i) => perm(rest.filter((_, k) => k !== i), cur.concat([g])));
          };
          perm(list, []);
          order = best;
        } else {
          order = [];
          list.slice().sort((p, q) => (p.y2 - p.y1) - (q.y2 - q.y1)).forEach(g => {
            let bi = 0, bc = Infinity;
            for (let i = 0; i <= order.length; i++) { const t = order.slice(0, i).concat([g], order.slice(i)); let c = 0; for (let a = 0; a < t.length; a++) for (let b = a + 1; b < t.length; b++) c += pairCost(t[a], t[b]); if (c < bc) { bc = c; bi = i; } }
            order.splice(bi, 0, g);
          });
        }
        const gap = list[0].gap, n = order.length;
        const step = Math.min(14, (gap.x2 - gap.x1 - 16) / Math.max(1, n - 1));
        const mid = (gap.x1 + gap.x2) / 2;
        order.forEach((gr, i) => { const x = n === 1 ? mid : mid + (i - (n - 1) / 2) * step; gr.routes.forEach(r => { r.pts = [[r.sx, r.sy], [x, r.sy], [x, r.ty], [r.tx, r.ty]]; }); (gr.parts || []).forEach(([r, part]) => { r['x' + part] = x; }); });
      });
      routes.forEach(r => { if (r.yc != null) r.pts = [[r.sx, r.sy], [r.xS, r.sy], [r.xS, r.yc], [r.xT, r.yc], [r.xT, r.ty], [r.tx, r.ty]].filter((p, k, a) => !k || Math.abs(p[0] - a[k - 1][0]) + Math.abs(p[1] - a[k - 1][1]) > 0.5); });

      // Anchor ellipse endpoints to their outline rather than the enclosing rectangle.
      routes.forEach(r => {
        for (const [id, k, other] of [[r.edge.source, 0, 1], [r.edge.target, r.pts.length - 1, r.pts.length - 2]]) {
          const n = byId.get(id), rect = rectById.get(id);
          if (!n || rmType(n).shape !== 'ellipse') continue;
          const p = r.pts[k], q = r.pts[other];
          if (Math.abs(p[1] - q[1]) < .5) {
            const dy = (p[1] - rect.cy) / (rect.h / 2);
            p[0] = rect.cx + (q[0] >= rect.cx ? 1 : -1) * rect.w / 2 * Math.sqrt(Math.max(0, 1 - dy * dy));
          } else if (Math.abs(p[0] - q[0]) < .5) {
            const dx = (p[0] - rect.cx) / (rect.w / 2);
            p[1] = rect.cy + (q[1] >= rect.cy ? 1 : -1) * rect.h / 2 * Math.sqrt(Math.max(0, 1 - dx * dx));
          }
        }
      });

      const verticals = [];
      routes.forEach((r, ri) => { for (let k = 0; k < r.pts.length - 1; k++) { const [x1, y1] = r.pts[k], [x2, y2] = r.pts[k + 1]; if (Math.abs(x1 - x2) < 0.5) verticals.push({ ri, x: x1, a: Math.min(y1, y2), b: Math.max(y1, y2) }); } });

      const turnPoints = [];
      routes.forEach((r, ri) => { for (let k = 1; k < r.pts.length - 1; k++) turnPoints.push({ ri, x: r.pts[k][0], y: r.pts[k][1] }); });
      let bridges = 0;
      routes.forEach((r, ri) => {
        r.segs = [];
        for (let k = 0; k < r.pts.length - 1; k++) {
          const [x1, y1] = r.pts[k], [x2, y2] = r.pts[k + 1];
          const seg = { x1, y1, x2, y2, cross: [] };
          if (Math.abs(y1 - y2) < 0.5) {
            const lo = Math.min(x1, x2) + RM_BRIDGE_R + RM_CORNER_R + 2, hi = Math.max(x1, x2) - RM_BRIDGE_R - RM_CORNER_R - 2;
            verticals.forEach(v => {
              if (v.ri === ri || routes[v.ri].edge.target === r.edge.target || routes[v.ri].edge.source === r.edge.source) return;
              if (turnPoints.some(t => t.ri !== ri && Math.abs(t.x - v.x) < 22 && Math.abs(t.y - y1) < 1.5)) return;
              if (v.x > lo && v.x < hi && y1 > v.a + 1 && y1 < v.b - 1) seg.cross.push(v.x);
            });
            seg.cross.sort((p, q) => (x2 > x1 ? p - q : q - p));
            bridges += seg.cross.length;
          }
          r.segs.push(seg);
        }
      });

      const hops = [];
      routes.forEach(r => r.segs.forEach(sg => sg.cross.forEach(x => { if (!hops.some(h => Math.abs(h.x - x) < 0.5 && Math.abs(h.y - sg.y1) < 0.5)) hops.push({ x, y: sg.y1 }); })));
      routes.forEach(r => r.segs.forEach(sg => {
        if (Math.abs(sg.y1 - sg.y2) >= 0.5) return;
        const lo = Math.min(sg.x1, sg.x2) + RM_BRIDGE_R + 2, hi = Math.max(sg.x1, sg.x2) - RM_BRIDGE_R - 2;
        let added = false;
        hops.forEach(h => { if (Math.abs(h.y - sg.y1) < 0.5 && h.x > lo && h.x < hi && !sg.cross.some(x => Math.abs(x - h.x) < 0.5)) { sg.cross.push(h.x); added = true; } });
        if (added) sg.cross.sort((p, q) => (sg.x2 > sg.x1 ? p - q : q - p));
      }));
      bridges = hops.length;
      return { routes, bridges };
    }

    const RM_CORNER_R = 7;
    function rmBridgeSpans(seg) {
      const groups = [];
      [...new Set(seg.cross)].sort((a, b) => a - b).forEach(x => {
        const last = groups[groups.length - 1];
        if (last && x - last.last < RM_BRIDGE_R * 2 + 2) last.last = x;
        else groups.push({ first: x, last: x });
      });
      return groups.map(g => ({ lo: g.first - RM_BRIDGE_R, hi: g.last + RM_BRIDGE_R, y: seg.y1 }));
    }
    function rmBridgePath(span, right = true) {
      const { lo, hi, y } = span, r = RM_BRIDGE_R;
      if (hi - lo <= r * 2 + .01) return `M${right ? lo : hi},${y} A${r},${r} 0 0 ${right ? 1 : 0} ${right ? hi : lo},${y}`;
      // One continuous hop over close crossings; separate arcs can double back.
      return right
        ? `M${lo},${y} Q${lo},${y-r} ${lo+r},${y-r} L${hi-r},${y-r} Q${hi},${y-r} ${hi},${y}`
        : `M${hi},${y} Q${hi},${y-r} ${hi-r},${y-r} L${lo+r},${y-r} Q${lo},${y-r} ${lo},${y}`;
    }
    function rmRoutePath(r) {
      const f = v => Math.round(v * 10) / 10;
      const segs = r.segs;
      const rad = k => {
        if (k >= segs.length - 1) return 0;
        const a = segs[k], b = segs[k + 1];
        const la = Math.hypot(a.x2 - a.x1, a.y2 - a.y1), lb = Math.hypot(b.x2 - b.x1, b.y2 - b.y1);
        return Math.max(0, Math.min(RM_CORNER_R, la / 2, lb / 2));
      };
      let d = `M${f(r.pts[0][0])},${f(r.pts[0][1])}`;
      segs.forEach((s, k) => {
        const len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1) || 1;
        const ux = (s.x2 - s.x1) / len, uy = (s.y2 - s.y1) / len;
        const rEnd = rad(k);
        const dir = s.x2 >= s.x1 ? 1 : -1;
        const spans = rmBridgeSpans(s);
        if (dir < 0) spans.reverse();
        spans.forEach(span => {
          d += ' ' + rmBridgePath(span, dir > 0).replace(/^M/, 'L');
        });
        if (rEnd > 0) {
          const n = segs[k + 1];
          const ln = Math.hypot(n.x2 - n.x1, n.y2 - n.y1) || 1;
          d += ` L${f(s.x2 - ux * rEnd)},${f(s.y2 - uy * rEnd)} Q${f(s.x2)},${f(s.y2)} ${f(s.x2 + (n.x2 - n.x1) / ln * rEnd)},${f(s.y2 + (n.y2 - n.y1) / ln * rEnd)}`;
        } else d += ` L${f(s.x2)},${f(s.y2)}`;
      });
      return d;
    }

    function rmBounds(map) {
      if (!map.nodes.length) return { x: 0, y: 0, w: 600, h: 300 };
      let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
      map.nodes.forEach(n => { const r = rmRect(n); x1 = Math.min(x1, r.x1); y1 = Math.min(y1, r.y1); x2 = Math.max(x2, r.x2); y2 = Math.max(y2, r.y2); });
      (map.bands || []).forEach(st => { y1 = Math.min(y1, st.y1); y2 = Math.max(y2, st.y2); });
      const pad = 34;
      const top = 0;
      return { x: x1 - pad, y: y1 - pad - top, w: x2 - x1 + pad * 2, h: y2 - y1 + pad * 2 + top };
    }
    let rmMaskSequence = 0;
    function rmEdgesSvg(map, { interactive, screen = interactive, markerPrefix, zoom = 1, fast = false }) {
      const maskPrefix = `rm-cross-mask-${++rmMaskSequence}`;
      const routes = fast ? rmDragRoutes(map) : rmRouteEdges(map).routes;
      const nodeById = new Map(map.nodes.map(n => [n.id, n]));

      const isKnow = id => { const n = nodeById.get(id); return !!n && (n.added || (n.source === 'knowledge' && n.type !== 'nursing_problem')); };

      // Trace the hop itself; circular erasers create oversized breaks at crossings.
      const crossings = routes.flatMap((r, ri) => r.segs.flatMap(s => rmBridgeSpans(s).map(span => ({ ...span, ri }))));
      const bounds = rmBounds(map);
      return routes.map((r, routeIndex) => {
        const cuts = crossings.filter(c => c.ri !== routeIndex && r.segs.some(s =>
          Math.abs(s.x1 - s.x2) < 0.5 && s.x1 > c.lo && s.x1 < c.hi &&
          c.y - RM_BRIDGE_R > Math.min(s.y1, s.y2) && c.y < Math.max(s.y1, s.y2)));
        const maskId = `${maskPrefix}-${routeIndex}`;
        const clearance = screen ? 3.2 / zoom : 3.2;
        const mask = cuts.length ? `<defs><mask id="${maskId}" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" style="mask-type:luminance" x="${bounds.x}" y="${bounds.y}" width="${bounds.w}" height="${bounds.h}"><rect x="${bounds.x}" y="${bounds.y}" width="${bounds.w}" height="${bounds.h}" fill="white"/>${cuts.map(c => `<path class="rm-bridge-clearance" d="${rmBridgePath(c)}" fill="none" stroke="black" stroke-width="${clearance}"/>`).join('')}</mask></defs>` : '';
        const e = r.edge;
        const d = rmRoutePath(r);
        const treat = e.relation === 'treats';
        const know = !treat && !e.predicted && (isKnow(e.source) || isKnow(e.target));
        const sel = interactive && rmState.selected && rmState.selected.type === 'edge' && rmState.selected.id === e.id;

        const history = e.relation === 'related_to' && /^診断までの経過：/.test(e.evidence || '');
        const tl = treat && r.pts && r.pts.length > 1 ? `<text class="rm-treat-label" x="${Math.round((r.pts[0][0] + r.pts[1][0]) / 2) + 6}" y="${Math.round((r.pts[0][1] + r.pts[1][1]) / 2) + 3}" font-size="10" fill="#2563EB" font-weight="700">治療</text>` : '';
        const hl = history && r.pts && r.pts.length > 1 ? `<text class="rm-history-label" x="${Math.round((r.pts[0][0] + r.pts[1][0]) / 2) + 6}" y="${Math.round((r.pts[0][1] + r.pts[1][1]) / 2) + 3}" font-size="10" fill="#6B6458" font-weight="700">経過</text>` : '';
        return `${mask}<g class="rm-link${treat ? ' is-treat' : ''}${sel ? ' is-selected' : ''}" data-link-id="${escapeHtml(e.id)}">
          ${interactive ? `<path class="rm-link-hit" d="${d}" fill="none" stroke="transparent" stroke-width="20"/>` : ''}
          <path class="rm-link-line"${cuts.length ? ` mask="url(#${maskId})"` : ''} d="${d}" fill="none" opacity="0.55" stroke="${treat ? '#2563EB' : e.predicted || know ? RM_PRED_LINE : '#3F3B35'}" stroke-width="1"${screen ? ' vector-effect="non-scaling-stroke"' : ''}${e.predicted ? ' stroke-dasharray="6 4"' : know ? ' stroke-dasharray="2 3"' : ''} marker-end="url(#${markerPrefix}-${treat ? 'arrow-blue' : e.predicted || know ? 'arrow-pred' : 'arrow'})"/>${tl}${hl}
        </g>`;
      }).join('');
    }
    function rmNodeSvg(n, { interactive }) {
      const t = rmType(n);
      const s = rmNodeSize(n);
      const sel = interactive && rmState.selected && rmState.selected.type === 'node' && rmState.selected.id === n.id;
      const from = interactive && rmState.connectFrom === n.id;
      const status = rmEpistemicStatus(n);
      const dashed = ['predicted', 'planned'].includes(status) || n.observed === false;

      const faint = dashed && n.type !== 'nursing_problem';
      const fill = n.added ? RM_ADDED.fill : t.fill;
      const stroke = faint ? (n.added ? '#B79CF3' : RM_PRED_LINE) : (n.added ? RM_ADDED.stroke : t.stroke);
      const shape = t.shape === 'ellipse'
        ? `<ellipse class="rm-box" cx="${s.w / 2}" cy="${s.h / 2}" rx="${s.w / 2}" ry="${s.h / 2}" fill="${fill}" stroke="${stroke}" stroke-width="1.6"${dashed ? ' stroke-dasharray="6 4"' : ''}/>`
        : `<rect class="rm-box" width="${s.w}" height="${s.h}" rx="${n.type === 'nursing_problem' ? 6 : 3}" fill="${fill}" stroke="${stroke}" stroke-width="${t.bold || n.added ? 1.8 : 1.3}"${dashed ? ' stroke-dasharray="6 4"' : ''}/>`;
      const ell = t.shape === 'ellipse';

      const textX = s.w / 2;
      const anchor = ' text-anchor="middle"';
      const tag = [n.added ? '＋補足' : '', status === 'inferred' ? '推論' : status === 'planned' ? '予定' : dashed ? '予測' : '', ['vital', 'medication', 'assessment'].includes(n.type) ? rmType(n).label : ''].filter(Boolean).join(' ');
      const tagW = Array.from(tag).reduce((w, ch) => w + (ch === ' ' ? 4 : 10), 0) + 12;
      const tagColor = faint ? stroke : n.added ? RM_ADDED.stroke : t.stroke;
      return `<g class="rm-node${n.added ? ' is-added' : ''}${faint ? ' is-pred' : ''}${sel ? ' is-selected' : ''}${from ? ' is-connect-from' : ''}" data-node-id="${escapeHtml(n.id)}" data-kind="${escapeHtml(n.type)}" transform="translate(${n.x},${n.y})"${interactive ? ` tabindex="0" role="button" aria-label="${escapeHtml(`${t.label}${dashed ? '（予測）' : ''}：${rmDisplayLabel(n)}`)}"` : ''}>
        ${shape}
        <title>${escapeHtml(`${t.label}${dashed ? '（予測）' : ''}${n.added ? '（矢印の間に補った過程）' : n.source === 'knowledge' ? '（医学知識で補った）' : ''}`)}</title>
        ${tag ? `<g class="rm-tag"><rect x="${s.w - tagW - 6}" y="-8" width="${tagW}" height="16" rx="8" fill="${n.added ? tagColor : '#FFFFFF'}" stroke="${tagColor}" stroke-width="0.9"/><text class="rm-kind" x="${s.w - tagW / 2 - 6}" y="4" text-anchor="middle" font-size="10" fill="${n.added ? '#FFFFFF' : tagColor}" font-weight="700">${escapeHtml(tag)}</text></g>` : ''}
        <text class="rm-text" x="${textX}" y="${RM_PAD + RM_HEAD_H + RM_FONT + (ell ? 8 : 0)}"${anchor} font-size="${RM_FONT}" fill="${faint ? RM_PRED_TEXT : '#1C1917'}"${t.bold ? ' font-weight="700"' : ''}>${s.lines.map((line, i) => `<tspan x="${textX}" dy="${i ? RM_LINE_H : 0}">${escapeHtml(line)}</tspan>`).join('')}</text>
        ${s.noteLines.length ? (() => { const y0 = RM_PAD + RM_HEAD_H + s.lines.length * RM_LINE_H + RM_NOTE_GAP / 2; return `<line class="rm-note-sep" x1="14" y1="${y0}" x2="${s.w - 14}" y2="${y0}" stroke="${t.stroke}" stroke-opacity="0.35" stroke-width="0.8"/><text class="rm-note" x="${textX}" y="${y0 + RM_NOTE_GAP / 2 + RM_NOTE_FONT}"${anchor} font-size="${RM_NOTE_FONT}" fill="#57534E">${s.noteLines.map((line, i) => `<tspan x="${textX}" dy="${i ? RM_NOTE_LINE_H : 0}">${escapeHtml(line)}</tspan>`).join('')}</text>`; })() : ''}
      </g>`;
    }
    function rmHeadersSvg(map, b) {
      return [].map(h => `<g class="rm-header"><rect x="${h.x1}" y="${b.y + 6}" width="${Math.max(10, h.x2 - h.x1)}" height="28" rx="3" fill="#ECEAE4"/><text x="${(h.x1 + h.x2) / 2}" y="${b.y + 25}" text-anchor="middle" font-size="14" font-weight="700" fill="#3F3B35">${escapeHtml(h.label)}</text></g>`).join('');
    }
    let rmMarkerSequence = 0;
    function relationMapSvg(map, { interactive = false, screen = interactive, zoom = 1, title = '' } = {}) {
      const b = rmBounds(map);
      zoom = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
      const markerPrefix = `rm-marker-${++rmMarkerSequence}`;
      // Keep endpoints readable at fit zoom; each SVG owns its marker references.
      const markerScale = screen ? 1 / zoom : 1;

      const font = "'Noto Sans JP','Hiragino Kaku Gothic ProN','Hiragino Sans','Yu Gothic UI','Yu Gothic','Meiryo',sans-serif";
      const marker = (kind, color) => `<marker id="${markerPrefix}-${kind}" class="rm-marker-${kind}" viewBox="0 0 10 10" refX="11" refY="5" markerUnits="userSpaceOnUse" markerWidth="${8 * markerScale}" markerHeight="${8 * markerScale}" overflow="visible" orient="auto-start-reverse"><path d="M0,1.5 L10,5 L0,8.5 z" fill="${color}"/></marker>`;
      return `<svg xmlns="http://www.w3.org/2000/svg" class="rm-svg" data-marker-prefix="${markerPrefix}" style="--rm-arrow-selected: url(#${markerPrefix}-arrow-sel); --rm-arrow-treat-selected: url(#${markerPrefix}-arrow-treat-sel)" viewBox="${b.x} ${b.y} ${b.w} ${b.h}" width="${Math.round(b.w * zoom)}" height="${Math.round(b.h * zoom)}" font-family="${escapeHtml(font)}" role="img" aria-label="${escapeHtml(title || '関連図')}">
        <defs>${marker('arrow', '#3F3B35')}${marker('arrow-sel', '#C2410C')}${marker('arrow-pred', RM_PRED_LINE)}${marker('arrow-blue', '#2563EB', true)}${marker('arrow-treat-sel', '#C2410C', true)}</defs>
        <rect class="rm-bg${screen ? ' is-paper' : ''}" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="${screen ? RM_PAPER : '#FFFFFF'}"/>
        <g class="rm-headers">${rmHeadersSvg(map, b)}</g>
        <g class="rm-links">${rmEdgesSvg(map, { interactive, screen, markerPrefix, zoom })}</g>
        <g class="rm-nodes">${map.nodes.map(n => rmNodeSvg(n, { interactive })).join('')}</g>
      </svg>`;
    }
    function rmLegendHtml() {
      const sw = (t, extra = '') => `<span class="rm-legend-swatch${RM_TYPE_BY_KEY.get(t).shape === 'ellipse' ? ' is-ellipse' : ''}" data-kind="${t}" style="background:${RM_TYPE_BY_KEY.get(t).fill};border-color:${RM_TYPE_BY_KEY.get(t).stroke};${extra}"></span>`;
      const line = (color, dash) => `<svg width="34" height="10" aria-hidden="true"><line x1="0" y1="5" x2="28" y2="5" stroke="${color}" stroke-width="1.6"${dash ? ' stroke-dasharray="6 4"' : ''}/><path d="M27,1 L34,5 L27,9 z" fill="${color}"/></svg>`;
      return [
        `<span class="rm-legend-item">${sw('patient_fact')}患者情報・背景</span>`,
        `<span class="rm-legend-item">${sw('symptom')}症状・徴候</span>`,
        `<span class="rm-legend-item">${sw('treatment')}治療・処置（楕円）</span>`,
        `<span class="rm-legend-item">${sw('pathophysiology')}現象・状態</span>`,
        `<span class="rm-legend-item">${sw('lab')}（ ）検査データ</span>`,
        `<span class="rm-legend-item">${sw('disease')}疾患</span>`,
        `<span class="rm-legend-item">${sw('nursing_problem')}看護問題（#＝優先順位）</span>`,
        `<span class="rm-legend-item">${line('#3F3B35')}原因 → 結果</span>`,

        `<span class="rm-legend-item">${line('#2563EB')}治療 → 治療の対象（抑える・和らげる）</span>`,
        `<span class="rm-legend-item">${line('#3F3B35', true)}予測・可能性（破線）</span>`
      ].join('');
    }

    function rmNormLabel(s) { return String(s || '').normalize('NFKC').replace(/[\s、。・,.()（）「」:：#\d]/g, ''); }
    function rmReach(map, startIds, dirOut) {
      const seen = new Set(startIds);
      const stack = [...startIds];
      while (stack.length) {
        const id = stack.pop();
        map.edges.forEach(e => {
          const [a, b] = [e.source, e.target];

          const next = dirOut ? (a === id ? b : null) : (b === id ? a : (e.relation === 'treats' && a === id ? b : null));
          if (next && !seen.has(next)) { seen.add(next); stack.push(next); }
        });
      }
      return seen;
    }
    function validateRelationMap(map, cp = null) {
      const issues = [];
      if (!map || !map.nodes.length) return issues;
      const byId = new Map(map.nodes.map(n => [n.id, n]));
      const name = n => rmShorten(rmDisplayLabel(n), 18);
      const add = (level, code, msg, extra = {}) => issues.push({ level, code, msg, ...extra });
      if (cp && map.patientId && map.patientId !== cp.id) add('error', 'patient-mismatch', '患者情報が一致しないため、この関連図を使えません');
      const cards = cp ? new Set((cp.items || []).map(i => i.id)) : null;
      map.nodes.forEach(n => {
        if (!RM_TYPE_BY_KEY.has(n.type)) add('error', 'unknown-type', '読み込めない項目の種類があります', { nodeIds: [n.id] });
        if (rmEpistemicStatus(n) === 'inferred') add('info', 'inferred', `「${name(n)}」は記録に直接書かれた事実ではなく、推論・補足です。根拠を確認してください`, { nodeIds: [n.id] });
        if (['lab', 'vital'].includes(n.type) && n.observation && !n.observation.unit) add('warn', 'missing-unit', `「${name(n)}」の単位が確認できません`, { nodeIds: [n.id] });
        if (n.type === 'medication' && (!n.medication || n.medication.eventType === 'unknown')) add('warn', 'medication-event', `「${name(n)}」の処方・投与済み・中止が区別されていません`, { nodeIds: [n.id] });
        (n.sourceRefs || []).forEach(r => {
          if ((map.patientId && r.patientId !== map.patientId) || (cp && r.patientId !== cp.id)) add('error', 'evidence-patient', '別の患者の根拠が含まれています', { nodeIds: [n.id] });
          else if (cards && r.sourceType === 'card' && !cards.has(r.sourceId)) add('warn', 'stale-evidence', `「${name(n)}」の元のカードがありません。再評価してください`, { nodeIds: [n.id] });
        });
      });

      map.nodes.forEach(n => { if (!n.basic && !map.edges.some(e => e.source === n.id || e.target === n.id)) add('error', 'isolated', `どこにもつながっていない四角：「${name(n)}」。原因・結果・治療の対象・看護問題のどれかにつなぐか、要らなければ消してください`, { nodeIds: [n.id], fix: 'remove-node' }); });

      const seenLabel = new Map();
      map.nodes.forEach(n => {
        const k = ['patient_fact', 'symptom', 'lab'].includes(n.type) ? String(n.label).normalize('NFKC').replace(/[\s、。・,()（）「」:：]/g, '') : rmNormLabel(n.label);
        if (k.length < 2) return;
        if (seenLabel.has(k)) add('warn', 'duplicate', `同じ内容の四角が2つあります：「${name(n)}」。1つの四角から枝分かれさせてください`, { nodeIds: [seenLabel.get(k), n.id], fix: 'merge-duplicate' });
        else seenLabel.set(k, n.id);
      });
      const pair = new Set(map.edges.map(e => `${e.source}>${e.target}`));
      map.edges.forEach(e => {
        const a = byId.get(e.source), b = byId.get(e.target);
        if (!a || !b) return;

        if (['causes', 'contributes_to', 'results_in', 'manifests_as', 'increases_risk_of', 'may_contribute_to'].includes(e.relation) &&
            (rmEpistemicStatus(a) === 'inferred' || rmEpistemicStatus(b) === 'inferred') &&
            !String(e.evidence || '').trim()) {
          add('warn', 'clinical-causality-unverified',
            `「${name(a)}」から「${name(b)}」への因果関係に検証可能な根拠の説明がありません。病態生理の出典と適用条件を確認してください`,
            { edgeIds: [e.id] });
        }

        if (pair.has(`${e.target}>${e.source}`) && e.source < e.target) add('warn', 'mutual', `「${name(a)}」と「${name(b)}」の間に両向きの矢印があります。相互作用か、向きの誤りかを確認してください`, { edgeIds: [e.id] });

        if (e.relation === 'treats' && !['treatment', 'medication'].includes(a.type)) add('error', 'treat-source', `「治療 → 対象」の矢印の元が治療ではありません：「${name(a)}」→「${name(b)}」`, { edgeIds: [e.id], fix: 'relation-causes' });
        if (['treatment', 'medication'].includes(a.type) && e.relation !== 'treats' && b.type === 'disease') add('warn', 'treat-direction', `「${name(a)}」は「${name(b)}」に対する治療なら、種類を「治療 → 治療の対象」にしてください`, { edgeIds: [e.id], fix: 'relation-treats' });
        if (['treatment', 'medication'].includes(b.type) && e.relation !== 'treats' && (a.type === 'disease' || a.type === 'symptom')) add('warn', 'treat-reverse', `「${name(a)} → ${name(b)}」は治療の向きが逆の可能性があります（治療 → 治療の対象 にする）`, { edgeIds: [e.id], fix: 'reverse-treats' });

        if (a.type === 'nursing_problem') add('error', 'from-problem', `看護問題から矢印が出ています：「${name(a)}」→「${name(b)}」。看護問題は右端の結論にします`, { edgeIds: [e.id], fix: 'reverse' });
        if (b.type === 'patient_fact' && e.relation !== 'treats') add('warn', 'into-fact', `患者の背景（「${name(b)}」）が結果になっています。向きを確かめてください`, { edgeIds: [e.id] });

        if (b.type === 'future_risk' && !e.predicted) add('warn', 'risk-solid', `今後のリスク「${name(b)}」への矢印が実線です（予測は破線）`, { edgeIds: [e.id], fix: 'edge-predicted' });
        if (a.observed === false && b.observed !== false && b.type !== 'nursing_problem') add('warn', 'pred-to-fact', `予測の「${name(a)}」から、事実の「${name(b)}」へつながっています。事実と予測が混ざっていないか確かめてください`, { edgeIds: [e.id] });
        if (b.observed === false && !e.predicted && b.type !== 'nursing_problem') add('info', 'edge-to-pred', `予測の四角「${name(b)}」への矢印は破線にします`, { edgeIds: [e.id], fix: 'edge-predicted' });
      });
      map.nodes.forEach(n => { if (n.type === 'future_risk' && n.observed !== false) add('warn', 'risk-observed', `「${name(n)}」は今後のリスクなので「予測」にします`, { nodeIds: [n.id], fix: 'node-predicted' }); });

      const probs = map.nodes.filter(n => n.type === 'nursing_problem');
      const factIds = map.nodes.filter(n => !['inferred', 'predicted', 'planned'].includes(rmEpistemicStatus(n)) && ['patient_fact', 'disease', 'symptom', 'lab', 'vital', 'medication'].includes(n.type)).map(n => n.id);
      probs.forEach(p => {
        const back = rmReach(map, [p.id], false);
        if (!factIds.some(id => back.has(id))) add('error', 'no-evidence', `看護問題「${name(p)}」まで、患者に実際にある情報（症状・データ・背景）からたどれる矢印がありません`, { nodeIds: [p.id] });
      });

      const pr = probs.map(p => p.priority);
      if (pr.some(v => !v) || new Set(pr).size !== pr.length || Math.max(0, ...pr) !== pr.length) add('warn', 'numbering', '看護問題の#番号が通し番号になっていません', { fix: 'renumber' });

      const sorted = [...probs].sort((a, b) => a.priority - b.priority);
      for (let i = 1; i < sorted.length; i++) {
        const ca = rmProblemCategory(sorted[i - 1].label), cb = rmProblemCategory(sorted[i].label);
        if (cb.rank + 2 <= ca.rank) { add('info', 'priority', `優先順位の確認：「${name(sorted[i])}」（${cb.rank <= 2 ? '生命・呼吸・循環' : 'より身体的な問題'}）を「${name(sorted[i - 1])}」より上にする方がよいかもしれません（患者の状態で判断してください）`, { nodeIds: [sorted[i].id], fix: 'priority-sort' }); break; }
      }

      if (map.nodes.filter(n => !n.added).length > 40) add('warn', 'too-many', `四角が${map.nodes.filter(n => !n.added).length}個あります（＋補足は除く）。看護問題に関係の薄い情報を減らすと読みやすくなります`);
      const facts = map.nodes.filter(n => n.type === 'patient_fact').length;
      if (facts > 6) add('info', 'too-many-facts', `患者の背景の四角が${facts}個あります。看護問題につながらないプロフィールは省いてください`);
      if (!probs.length) add('warn', 'no-problem', '看護問題がありません。右端に #1〜 の看護問題を置いてください');

      map.nodes.forEach(n => {
        if (!['lab', 'vital'].includes(n.type)) return;
        const ins = map.edges.filter(e => e.target === n.id && e.relation !== 'treats');
        if (ins.length) add('warn', 'lab-in-chain', `検査データ「${name(n)}」が矢印の途中にあります。検査は原因ではなく根拠なので、前後を直接つなぎ、検査は横に付けます`, { nodeIds: [n.id], fix: 'lab-as-evidence' });
      });

      const byCat = new Map();

      const simKey = p => rmProblemSimKey(p.label);
      probs.filter(p => p.source === 'plan').forEach(p => { const c = simKey(p); if (!c) return; if (!byCat.has(c)) byCat.set(c, []); byCat.get(c).push(p); });
      byCat.forEach(ps => { if (ps.length > 1) add('info', 'similar-problems', `似た看護問題が${ps.length}つあります：${ps.map(p => `「${name(p)}」`).join('・')}。同じことを言っていないか、1つにまとめられないか確かめてください`, { nodeIds: ps.map(p => p.id) }); });

      map.edges.forEach(e => { const a = byId.get(e.source), b = byId.get(e.target); if (a && b && b.type === 'nursing_problem' && /血液型|Rh\s*[+\-]|氏\s*\d+\s*歳/.test(String(a.label).normalize('NFKC'))) add('warn', 'basic-to-problem', `基本情報「${name(a)}」から看護問題「${name(b)}」へ直接つながっています。間の病態・症状（例：筋力低下・痛み）を入れるか、根拠になる記録につなぎ直してください`, { edgeIds: [e.id] }); });

      const leftward = map.edges.filter(e => { const a = byId.get(e.source), b = byId.get(e.target); if (!a || !b || a.attachTo === b.id) return false; const ra = rmRect(a), rb = rmRect(b); return rb.x2 < ra.x1 - 4; });
      if (leftward.length) add('info', 'leftward', `左向きの矢印が${leftward.length}本あります（結果が原因より左にあり、流れをさかのぼって見えます）。「並べ直す」で左から右へそろいます。向きが逆なら、矢印を押して「向きを逆にする」`, { edgeIds: leftward.map(e => e.id), fix: 'relayout' });

      const { bridges } = rmRouteEdges(map);
      if (bridges) {

        let alt = bridges;
        try { const c = JSON.parse(JSON.stringify(map)); layoutRelationMap(c); alt = rmRouteEdges(c).bridges; } catch (e) {   }
        if (alt < bridges) add('info', 'crossing', `線の交差が${bridges}か所あります（飛び越え∩で描いています）。「並べ直す」で${alt}か所に減らせます`, { fix: 'relayout' });
        else add('info', 'crossing', `線の交差が${bridges}か所あります（飛び越え∩で描いています）。四角を動かすと減らせることがあります`);
      }

      const noEv = map.edges.filter(e => !e.evidence).length;
      if (map.source === 'ai' && noEv) add('info', 'no-edge-evidence', `理由の書かれていない矢印が${noEv}本あります（矢印を押して「なぜ？」で確かめられます）`);
      return issues;
    }
    function rmApplyFixes(map, issues) {
      let n = 0;
      const byId = new Map(map.nodes.map(x => [x.id, x]));
      const edgeById = () => new Map(map.edges.map(e => [e.id, e]));
      issues.forEach(is => {
        if (!is.fix) return;
        const eb = edgeById();
        const e = is.edgeIds && eb.get(is.edgeIds[0]);
        if (is.fix === 'remove-node' && is.nodeIds) { map.nodes = map.nodes.filter(x => x.id !== is.nodeIds[0]); n++; }
        else if (is.fix === 'merge-duplicate' && is.nodeIds) {
          const [keepId, dropId] = is.nodeIds;
          if (!byId.get(keepId) || !byId.get(dropId)) return;
          map.edges.forEach(x => { if (x.source === dropId) x.source = keepId; if (x.target === dropId) x.target = keepId; });
          map.edges = map.edges.filter((x, i, arr) => x.source !== x.target && arr.findIndex(y => y.source === x.source && y.target === x.target) === i);
          map.nodes = map.nodes.filter(x => x.id !== dropId); n++;
        } else if (e && is.fix === 'remove-edge') { map.edges = map.edges.filter(x => x !== e); n++; }
        else if (e && is.fix === 'relation-causes') { e.relation = 'causes'; n++; }
        else if (e && is.fix === 'relation-treats') { e.relation = 'treats'; n++; }
        else if (e && is.fix === 'reverse-treats') { const t = e.source; e.source = e.target; e.target = t; e.relation = 'treats'; n++; }
        else if (e && is.fix === 'reverse') { if (!map.edges.some(o => o.source === e.target && o.target === e.source)) { const t = e.source; e.source = e.target; e.target = t; } else map.edges = map.edges.filter(x => x !== e); n++; }
        else if (e && is.fix === 'edge-predicted') { e.predicted = true; n++; }
        else if (is.fix === 'node-predicted' && is.nodeIds) { const x = byId.get(is.nodeIds[0]); if (x) { x.observed = false; n++; } }
        else if (is.fix === 'renumber') { rmRenumberProblems(map); n++; }
        else if (is.fix === 'lab-as-evidence' && is.nodeIds) {
          const id = is.nodeIds[0];
          const ins = map.edges.filter(x => x.target === id && x.relation !== 'treats'), outs = map.edges.filter(x => x.source === id);
          ins.forEach(a => {
            if (outs.length) outs.forEach(b => { if (a.source !== b.target && !map.edges.some(x => x.source === a.source && x.target === b.target)) map.edges.push({ id: rmNewId('e'), source: a.source, target: b.target, relation: a.relation === 'supports' ? 'causes' : a.relation, predicted: !!(a.predicted || b.predicted), evidence: a.evidence || b.evidence || '' }); });
            else if (!map.edges.some(x => x.source === id && x.target === a.source)) map.edges.push({ id: rmNewId('e'), source: id, target: a.source, relation: 'supports', predicted: false, evidence: a.evidence || '' });
          });
          map.edges = map.edges.filter(x => !ins.includes(x));
          map.edges.forEach(x => { if (x.source === id) x.relation = 'supports'; });
          n++;
        }
        else if (is.fix === 'priority-sort') {
          const probs = map.nodes.filter(x => x.type === 'nursing_problem');
          probs.sort((a, b) => (rmProblemCategory(a.label).rank - rmProblemCategory(b.label).rank) || (a.priority - b.priority));
          probs.forEach((p, i) => { p.priority = i + 1; }); n++;
        }
      });

      const ids = new Set(map.nodes.map(x => x.id));
      map.edges = map.edges.filter(e => ids.has(e.source) && ids.has(e.target));
      if (issues.some(i => i.fix === 'relayout') || n) layoutRelationMap(map);
      return n;
    }

    const RM_NEG_AFTER = /^[^、。,，\n]{0,6}?(?:なし|無し|無い|ない|なく|なかった|認めず|みられず|見られず|\(-\)|（-）|陰性|消失)/;
    // 列挙の後ろにまとめて付く否定（「口唇紅潮、咽頭発赤、腹部膨満は認めない」）は、列挙の全部にかかる。肯定の述語が途中に入る文はかからない。
    function rmNegatedInList(rest) {
      const sent = String(rest).split(/[。\n]/)[0];
      const segs = sent.split(/[、,，]/);
      const NEG = /(?:は|も)?(?:認めない|認めず|認められない|みられない|みられず|見られない|見られず|なし|無し|ない|無い)$/;
      for (let k = 0; k < segs.length; k++) {
        const sg = segs[k].trim();
        if (!sg && k === 0) continue;
        if (NEG.test(sg)) return true;
        if (!sg || /あり|あっ|認め(?!な)|みられ(?!な)|見られ(?!な)|著明|出現|強|増|悪|した|いる|であ|ため|ので/.test(sg) || sg.length > 14) return false;
      }
      return false;
    }
    function rmPositiveMatch(re, text) {
      const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
      const t = String(text || '').normalize('NFKC');
      let m;
      while ((m = g.exec(t)) !== null) {
        const rest = t.slice(m.index + m[0].length);
        if (!RM_NEG_AFTER.test(rest) && !rmNegatedInList(rest)) return m;
        if (m[0] === '') g.lastIndex++;
      }
      return null;
    }
    function rmIsFamilySpeech(text) { try { return typeof isFamilySpeech === 'function' && isFamilySpeech(text); } catch (e) { return false; } }


    // v.203: 診断名ごとの病態知識（内蔵知識・頁未確認）。診断が分かっているのに診断ノードから先へ線が出ない状態を防ぐ。
    // general=一般的な病態（患者の所見ではない）／finding=記録に一致した所見だけ作る／risk=今後起こりうる可能性（実際の所見ではない）／treatment=記録にある治療だけ作る。
    const RM_DISEASE_KNOWLEDGE = [
      {
        id: 'kawasaki', dx: /川崎病/, source: '川崎病診断の手引き等に基づく一般的な理解（内蔵知識・頁未確認）',
        nodes: [
          { k: 'vasc', kind: 'general', label: '全身の血管の炎症（血管炎）' },
          { k: 'inflam', kind: 'general', label: '急性の炎症反応' },
          { k: 'fever', kind: 'finding', label: '発熱・炎症マーカーの上昇', match: /発熱|\d{2}\.\d\s*℃|CRP/ },
          { k: 'muco', kind: 'finding', label: '皮膚・粘膜の症状（発疹・口唇・口腔・眼）', match: /発疹|口唇|口腔粘膜|眼球結膜|苺舌|イチゴ舌|膜様落屑|四肢末端|手足/ },
          { k: 'itch', kind: 'finding', label: '強いかゆみ', match: /掻痒|かゆ|痒/ },
          { k: 'oral', kind: 'finding', label: '口腔・口唇の炎症', match: /口腔粘膜|口唇(?:紅潮|発赤|びらん)|口内/ },
          { k: 'intake', kind: 'finding', label: '食事・水分の摂取低下', match: /食欲(?:も|が)?(?:まったく|全く)?(?:なく|ない|低下|不振)|何も食べて|摂取量?(?:低下|減少)|摂取(?:も)?十分でき[なず]|食べられ|飲め/ },
          { k: 'sleep', kind: 'finding', label: '眠れない・熟睡できない', match: /熟睡でき|眠れ[なず]|不眠/ },
          { k: 'cor', kind: 'risk', label: '冠動脈病変（冠動脈瘤など）のリスク（現時点で所見の記載はない）' },
          { k: 'dehyd', kind: 'risk', label: '脱水の可能性（診断ではない）' },
          { k: 'myoc', kind: 'risk', label: '心筋炎・心機能低下のリスク（現時点で所見の記載はない）' },
          { k: 'ivig', kind: 'treatment', label: 'γ-グロブリン大量療法（IVIG）', match: /グロブリン|IVIG|ベニロン/ },
          { k: 'asa', kind: 'treatment', label: 'アスピリン内服', match: /アスピリン/ }
        ],
        // [from, to, relation, evidence]  ('dx' は診断ノード)
        edges: [
          ['dx', 'vasc', 'causes', '川崎病は全身の血管炎を主体とする疾患'],
          ['vasc', 'inflam', 'causes', '血管炎に伴う急性炎症'],
          ['inflam', 'fever', 'manifests_as', '炎症反応として発熱・炎症マーカー上昇が現れうる（この患者の記録に一致）'],
          ['vasc', 'muco', 'manifests_as', '皮膚粘膜の血管炎として発疹・口唇・眼の所見が現れうる（この患者の記録に一致）'],
          ['muco', 'itch', 'results_in', '皮膚の炎症に伴うかゆみ（記録に一致）'],
          ['muco', 'oral', 'results_in', '粘膜の炎症（記録に一致）'],
          ['vasc', 'myoc', 'predicts', '炎症が心筋に及ぶと心筋炎・心機能低下を生じうる（可能性。実際の所見ではない）'],
          ['vasc', 'cor', 'predicts', '血管炎が冠動脈に及ぶと冠動脈病変を生じうる（可能性。実際の所見ではない）'],
          ['ivig', 'vasc', 'treats', '免疫グロブリン療法は血管炎・炎症を抑える（記録にある治療）'],
          ['asa', 'inflam', 'treats', 'アスピリンは炎症と血栓形成を抑える（記録にある治療）'],
          ['asa', 'cor', 'treats', '冠動脈病変に伴う血栓形成の予防（記録にある治療）']
        ],
        // 所見が2つ以上そろったときだけ作る患者固有の結果と看護問題
        chains: [
          { need: ['itch', 'sleep'], mid: { k: 'sleepdiff', kind: 'finding', label: 'かゆみによる睡眠の妨げ' }, edges: [['itch', 'sleepdiff', 'results_in'], ['sleep', 'sleepdiff', 'supports']], problem: '睡眠パターン混乱（かゆみによる睡眠の妨げ）', from: 'sleepdiff' },
          { need: ['oral', 'intake'], mid: null, edges: [['oral', 'intake', 'results_in'], ['intake', 'dehyd', 'predicts']], problem: '体液量不足のリスク状態（摂取低下に伴う脱水の可能性）', from: 'dehyd' },
          { need: ['cor'], mid: null, edges: [], problem: '心合併症（冠動脈病変）のリスク状態：心機能の観察と経過フォロー', from: 'cor' }
        ]
      }
      ,{
        // v.229: 大腿骨近位部骨折（人工骨頭置換術などで治療）。診断ノードだけを作り、所見は既存の規則が作るノードに任せる（同じカードを2つの四角に置かない）。出典の版・頁は未確認。
        id: 'hip-fracture', dx: /大腿骨(?:頸部|近位部|転子部|頚部)?骨折|人工骨頭置換術/, source: '大腿骨頸部/転子部骨折診療ガイドライン・整形外科看護の一般的な理解（内蔵知識・頁未確認）',
        nodes: [], edges: [], chains: []
      }
      ,{
        // v.221: 産褥期（正常経過）。診断名ではなく時期の知識で、分娩後の回復・授乳・母親役割・睡眠の連なりを示す。記録に一致した所見だけ作る。出典の版・頁は未確認。
        id: 'puerperium', dx: /産褥(?:期|\d+日目)?|褥婦/, source: '産婦人科診療ガイドライン産科編・母性看護学の一般的な理解（内蔵知識・頁未確認）',
        nodes: [
          { k: 'invol', kind: 'general', label: '分娩後の子宮収縮による子宮復古（約6週）' },
          { k: 'uterus', kind: 'finding', label: '子宮底・子宮の硬さ・悪露の経過', match: /子宮底|子宮の硬さ|悪露/ },
          { k: 'afterpain', kind: 'finding', label: '後陣痛', match: /後陣痛|お腹も痛い/ },
          { k: 'wound', kind: 'finding', label: '会陰切開・縫合の創部の痛み・治癒', match: /会陰切開|縫合|創部|傷が痛/ },
          { k: 'bowel', kind: 'finding', label: '排便がない・腹部膨満感', match: /排便(?:：|\s)*(?:1日目\s*)?なし|腹部膨満/ },
          { k: 'anemia', kind: 'finding', label: '妊娠中の貧血・ふらつき', match: /貧血|Hb\s*\d|Hg\s*\d|鉄剤|ふらつき/ },
          { k: 'lact', kind: 'finding', label: '乳汁分泌・授乳の状況', match: /乳汁|授乳|乳頭|乳房|おっぱい|母乳/ },
          { k: 'anx', kind: 'finding', label: '授乳・育児への不安・戸惑い', match: /不安|戸惑|どうしよう|ダメみたい|大変/ },
          { k: 'role', kind: 'finding', label: '児の世話・母児同室（母親役割の獲得）', match: /養育|抱き方|おむつ|オムツ|沐浴|母児同室|母子同室|児に話しかけ/ },
          { k: 'sleep', kind: 'finding', label: '睡眠の分断・不足', match: /眠れ[なず]|睡眠|熟睡/ },
          { k: 'hemo', kind: 'risk', label: '産後出血・子宮復古不全の可能性（現時点で所見の記載はない）' },
          { k: 'infect', kind: 'risk', label: '創部・子宮の感染の可能性（現時点で所見の記載はない）' }
        ],
        edges: [
          ['dx', 'invol', 'causes', '分娩後は子宮が収縮して非妊時の大きさに戻っていく（正常経過）'],
          ['invol', 'uterus', 'manifests_as', '子宮底が下降し、悪露は赤色から淡血色・白色へ移る（記録に一致）'],
          ['invol', 'afterpain', 'manifests_as', '子宮収縮に伴う後陣痛（授乳や経産で強くなりうる。記録に一致）'],
          ['dx', 'wound', 'manifests_as', '会陰切開・裂傷の創部が痛みや治癒の過程を示す（記録に一致）'],
          ['dx', 'lact', 'manifests_as', '産後に乳汁分泌が始まり、授乳が確立していく過程（記録に一致）'],
          ['lact', 'anx', 'results_in', '乳汁分泌や授乳手技がうまくいかないと不安が生じやすい（記録に一致）'],
          ['dx', 'role', 'manifests_as', '児の世話を通して母親役割を獲得していく過程（記録に一致）'],
          ['role', 'sleep', 'may_contribute_to', '頻回の授乳・夜間の育児で睡眠が分断されやすい（記録に一致）'],
          ['anemia', 'hemo', 'may_contribute_to', '妊娠中の貧血や分娩時出血は産後の回復・ふらつきに影響しうる（可能性）'],
          ['invol', 'hemo', 'predicts', '子宮収縮が悪いと産後出血を生じうる（可能性。実際の所見ではない）'],
          ['wound', 'infect', 'predicts', '創部は感染を起こしうる（可能性。実際の所見ではない）']
        ],
        chains: [
          { need: ['lact', 'anx'], mid: null, edges: [], problem: '母乳栄養の確立に関する不安・授乳手技の習得（効果的でない母乳栄養のリスク）', from: 'anx' },
          { need: ['wound'], mid: null, edges: [], problem: '会陰創部の痛み・創部治癒の観察', from: 'wound' },
          { need: ['role'], mid: null, edges: [], problem: '母親役割獲得の過程の支援（児の世話・母児同室）', from: 'role' }
        ]
      }
      ,{
        id: 't1dm', dx: /1型糖尿病|1型\s*DM|若年発症.*糖尿病|糖尿病/, source: '糖尿病診療ガイドライン等に基づく一般的な理解（内蔵知識・頁未確認）',
        nodes: [
          { k: 'beta', kind: 'general', label: '膵β細胞の障害によるインスリンの欠乏' },
          { k: 'hyper', kind: 'finding', label: '高血糖', match: /高血糖|血糖(?:値)?\s*[:：]?\s*(?:[2-9]\d{2})|口渇|多尿/ },
          { k: 'hypo', kind: 'finding', label: '低血糖症状・低血糖', match: /低血糖|冷汗|手の震え|動悸/ },
          { k: 'ins', kind: 'treatment', label: 'インスリン療法', match: /インスリン|ランタス|ノボラピッド|ヒューマログ|ペン型注入/ },
          { k: 'dka', kind: 'risk', label: '糖尿病ケトアシドーシスのリスク（現時点で所見の記載はない）' }
        ],
        edges: [
          ['dx', 'beta', 'causes', '1型糖尿病はインスリンの絶対的な欠乏を主体とする'],
          ['beta', 'hyper', 'manifests_as', 'インスリン不足で血糖が上がる（記録に一致）'],
          ['ins', 'beta', 'treats', 'インスリンの補充（記録にある治療）'],
          ['ins', 'hypo', 'may_contribute_to', 'インスリン過量や食事・運動とのずれで低血糖が起こりうる（記録に一致）'],
          ['beta', 'dka', 'predicts', 'インスリンが著しく不足すると起こりうる（可能性。実際の所見ではない）']
        ],
        chains: [{ need: ['hyper'], mid: null, edges: [], problem: '不安定な血糖値のリスク状態', from: 'hyper' }]
      }
      ,{
        id: 'gastric-ca', dx: /胃がん|胃癌/, source: '胃癌取扱い規約・診療ガイドライン等に基づく一般的な理解（内蔵知識・頁未確認）',
        nodes: [
          { k: 'tumor', kind: 'general', label: 'がん細胞の増殖と浸潤' },
          { k: 'op', kind: 'treatment', label: '胃切除術', match: /胃(?:全摘|切除|亜全摘)/ },
          { k: 'chemo', kind: 'treatment', label: '化学療法', match: /化学療法|抗がん剤|S-?1|CapeOX|XELOX/ },
          { k: 'intake', kind: 'finding', label: '食事摂取量の低下', match: /食欲(?:低下|不振)|摂取量?(?:低下|減少)|食べられ|体重(?:減少|が減)/ },
          { k: 'meta', kind: 'risk', label: 'リンパ節・遠隔転移のリスク（現時点で所見の記載はない）' }
        ],
        edges: [
          ['dx', 'tumor', 'causes', '胃がんは胃粘膜の細胞が悪性化して増殖する疾患'],
          ['tumor', 'intake', 'manifests_as', '腫瘍による通過障害・食欲低下が起こりうる（記録に一致）'],
          ['tumor', 'meta', 'predicts', '進行するとリンパ節などへ広がりうる（可能性。実際の所見ではない）'],
          ['op', 'tumor', 'treats', '腫瘍の切除（記録にある治療）'],
          ['chemo', 'tumor', 'treats', 'がん細胞の増殖を抑える（記録にある治療）']
        ],
        chains: []
      }
      ,{
        id: 'ckd', dx: /慢性腎臓病|慢性腎不全|腎不全|CKD/, source: 'CKD診療ガイドライン等に基づく一般的な理解（内蔵知識・頁未確認）',
        nodes: [
          { k: 'gfr', kind: 'general', label: '腎機能の低下（糸球体ろ過量の低下）' },
          { k: 'edema', kind: 'finding', label: '浮腫・体液の貯留', match: /浮腫|むくみ|体重増加/ },
          { k: 'hk', kind: 'finding', label: '電解質異常（高カリウムなど）', match: /高カリウム|K\s*[5-9]\.\d/ },
          { k: 'hd', kind: 'treatment', label: '透析療法', match: /透析/ },
          { k: 'prog', kind: 'risk', label: '腎機能のさらなる低下・体液過剰のリスク（現時点で所見の記載はない）' }
        ],
        edges: [
          ['dx', 'gfr', 'causes', '慢性腎臓病は腎機能の持続的な低下'],
          ['gfr', 'edema', 'manifests_as', '水分・塩分の排泄低下で浮腫が出る（記録に一致）'],
          ['gfr', 'hk', 'manifests_as', 'カリウムの排泄低下（記録に一致）'],
          ['gfr', 'prog', 'predicts', '悪化すると起こりうる（可能性。実際の所見ではない）'],
          ['hd', 'gfr', 'treats', '腎機能の代替（記録にある治療）']
        ],
        chains: [{ need: ['edema'], mid: null, edges: [], problem: '体液量過剰', from: 'edema' }]
      }
    ];

    const RM_DISEASE_FACTORS = [
      { disease: /胃がん|胃癌/, factor: /喫煙|タバコ|たばこ/, mid: '胃粘膜への慢性的な刺激・防御機能の低下' },
      { disease: /胃がん|胃癌/, factor: /ピロリ/, mid: 'ピロリ菌感染による慢性胃炎・萎縮' },
      { disease: /肺がん|肺癌|COPD|慢性閉塞/, factor: /喫煙|タバコ|たばこ/, mid: '気道・肺胞への慢性的な刺激' },
      { disease: /大腸がん|大腸癌|直腸がん/, factor: /飲酒|肥満|喫煙/, mid: '腸粘膜への慢性的な影響' },
      { disease: /心不全/, factor: /心筋梗塞|狭心症/, mid: '心筋の障害・左心機能の低下' },
      { disease: /心不全/, factor: /高血圧/, mid: '長い間の後負荷の増大・心肥大' },
      { disease: /心筋梗塞|狭心症/, factor: /喫煙|脂質異常|高脂血症|糖尿病|高血圧/, mid: '冠動脈の動脈硬化の進行' },
      { disease: /脳梗塞|脳出血|脳卒中/, factor: /高血圧|糖尿病|脂質異常|喫煙/, mid: '脳血管の動脈硬化の進行' },
      { disease: /肝硬変|肝がん|肝癌/, factor: /飲酒|アルコール|肝炎/, mid: '肝細胞の慢性的な障害・線維化' },
      { disease: /骨折/, factor: /骨粗鬆症/, mid: '骨密度の低下・骨の脆弱化' },
      { disease: /骨折/, factor: /転倒|転落/, mid: '転倒による外力（大腿骨・脊椎などへの衝撃）' },
      { disease: /脳梗塞|脳塞栓|心原性/, factor: /心房細動/, mid: '心房内の血栓の形成（血栓が脳の血管に詰まる）' },
      { disease: /慢性腎臓病|腎不全|腎症|CKD/, factor: /糖尿病|高血圧/, mid: '腎臓の細い血管・糸球体の障害（腎機能の低下）' }
    ];

    function rmProjectMixedCard(i) {
      if (!i.soMixed || typeof splitMixedSubjectiveObjective !== 'function') return [i];
      const tmp = [{ ...i }];
      splitMixedSubjectiveObjective(tmp, true);
      return tmp.length > 1 ? tmp : [i];
    }
    // 看護問題の根拠カードが属する欲求の充足判定（既存の判定結果）を、詳細一覧に添える。判定は再計算せず、結果をそのまま表示する。
    function rmSufficiencyLineHtml(map, n, cp) {
      try {
        if (typeof judgeSufficiencyByRules !== 'function' || !cp) return '';
        const ids = new Set(findRelationEvidence(map, n.id, cp).sourceRefs.map(r => String(r.sourceId)));
        const needs = new Set(); (cp.items || []).forEach(i => { if (ids.has(String(i.id))) (i.hendersonIds || []).forEach(h => needs.add(h)); });
        const res = judgeSufficiencyByRules(cp), parts = [];
        [...needs].sort((a, b) => a - b).forEach(h => {
          const r = res[h]; const v = r && r.all && r.all.verdict; if (!v || v === 'unknown') return;
          const nm = (HENDERSON_NEEDS.find(x => x.id === h) || { name: '' }).name.replace(/^\d+\.\s*/, '');
          parts.push(`${nm}＝${SUFFICIENCY_LABELS[v] || v}`);
        });
        return parts.length ? `<p>関連する欲求の充足：${parts.map(esc).join('、')}</p>` : '';
      } catch (e) { return ''; }
    }

    function buildRelationMapFromRecord(cp) {
      const items = ((cp && cp.items) || []).filter(i => i && !i.deleted && i.text && i.type !== 'unnecessary' && !i.aiSuggested
        && !(typeof isMissingInfoOnlyItem === 'function' && isMissingInfoOnlyItem(i)))
        .flatMap(rmProjectMixedCard);
      const excluded = new Set(((cp && cp.items) || []).filter(i => i.deleted || i.type === 'unnecessary').map(i => clinicalCardDuplicateKey(i.text, i.timestamp)));
      const sourceRecords = cp.sourceText ? groupClinicalPhrasesWithTimestamps(String(cp.sourceText).normalize('NFKC')).filter(i => !i.isUnnecessaryBoilerplate && !excluded.has(clinicalCardDuplicateKey(i.text, i.timestamp))).flatMap(rmProjectMixedCard) : [];
      const clinicalRecords = [...items, ...sourceRecords.filter(i => !items.some(o => clinicalCardDuplicateKey(o.text, o.timestamp) === clinicalCardDuplicateKey(i.text, i.timestamp)))];
      // Project background clauses without changing the saved clinical cards.
      const compactSource = String(cp.sourceText || '').normalize('NFKC').replace(/\s/g, '');
      const backgroundRecords = clinicalRecords.flatMap(i => {
        const original = String(i.text), at = compactSource.indexOf(original.normalize('NFKC').replace(/\s/g, ''));
        const headings = at >= 0 ? [...compactSource.slice(0, at).matchAll(/【([^】]+)】/g)] : [];
        const heading = original.match(/^【([^】]+)】/)?.[1] || headings.at(-1)?.[1] || '';
        const fieldLabel = i.fieldLabel || (/メディカルヒストリー|現病歴|ファミリーヒストリー|家族歴/.test(heading) ? heading : null);
        const parts = original.replace(/(?=【[^】]+】)/g, '\n').split(/(?<=。)|\n/).map(t => t.trim()).filter(Boolean);
        const allFamily = parts.every(t => /家族歴|ファミリーヒストリー|がん家系|癌家系|(?:祖父|祖母|父|母|兄|姉|弟|妹|親族)[^。\n]{0,24}(?:がん|癌)/.test(t));
        const project = /がん|癌|腫瘍/.test(original) && !/[「」]/.test(original) || (original.match(/【[^】]+】/g) || []).length > 1;
        const projected = parts.length > 1 && !allFamily && project ? parts : [original];
        return projected.map(text => text === original && fieldLabel === i.fieldLabel ? i : ({ ...i, text, fieldLabel, originItem: i, evidenceText: original }));
      });
      const evidenceKey = text => String(text).normalize('NFKC').replace(/【[^】]+】/g, '').replace(/^(?:家族歴|嗜好品|生活歴|既往歴|病理結果)\s*[:：]\s*/, '').replace(/[\s。]/g, '');
      const all = [cp.sourceText || '', ...items.map(i => i.text)].join('\n').normalize('NFKC');
      const nodes = new Map();
      const edges = [];
      const byItem = new Map();
      const sourceHistoryNodes = new WeakSet();
      const N = (key, type, label, o = {}) => {
        if (nodes.has(key)) return nodes.get(key);
        const srcItems = (o.items || []).filter(Boolean).map(i => i.originItem || i);
        if (!o.distinctEvidence && srcItems.length === 1 && ['patient_fact', 'symptom'].includes(type) && byItem.has(srcItems[0])) {
          const ex = byItem.get(srcItems[0]);
          // Reuse source background without replacing an established clinical model's wording.
          if (sourceHistoryNodes.has(ex)) { ex.label = rmShorten(label, o.max || 44); sourceHistoryNodes.delete(ex); }
          nodes.set(key, ex); return ex;
        }
        const n = { id: rmNewId('n'), key, type, label: rmShorten(label, o.max || 44), evidence: o.evidence || '', observed: o.observed !== false, source: o.source || 'record', priority: 0, x: 0, y: 0, itemIds: (o.items || []).map(i => i && i.id).filter(Boolean).slice(0, 10), cat: o.cat };
        if (type === 'nursing_problem') { const note = o.note != null ? o.note : rmPlainNote(label); if (note) n.note = rmShorten(note, RM_NOTE_MAX); }
        const ph = rmPhaseOfItems(srcItems);
        if (ph !== null) n.phase = ph;
        if (o.sourceHistory) sourceHistoryNodes.add(n);
        nodes.set(key, n);
        if (srcItems.length === 1 && ['patient_fact', 'symptom'].includes(type)) byItem.set(srcItems[0], n);
        return n;
      };
      const backgroundFacts = new Map();
      const B = (key, it, label, canonical = evidenceKey(it.text), options = {}) => {
        const groupKey = `${key}:${canonical}`;
        let n = backgroundFacts.get(groupKey);
        if (!n) {
          n = N(`background_${backgroundFacts.size}`, 'patient_fact', label, { items: [it], max: 90, distinctEvidence: true, sourceHistory: true, ...options });
          n.evidence = ''; backgroundFacts.set(groupKey, n);
        }
        const evidence = it.evidenceText || it.text;
        const entry = `[${it.timestamp || '日時不明'}] ${evidence}`;
        const entries = n.evidence ? n.evidence.split('\n\n') : [];
        if (!entries.includes(entry)) { entries.push(entry); n.evidence = entries.join('\n\n'); }
        n.itemIds = [...new Set([...n.itemIds, ...[it.id].filter(Boolean)])];
        const phase = rmPhaseOfItems([it]);
        if (phase !== null) n.phase = n.phase == null ? phase : Math.min(n.phase, phase);
        return n;
      };
      const E = (a, b, relation = 'causes', o = {}) => {
        if (!a || !b || a === b) return;
        if (edges.some(e => (e.source === a.id && e.target === b.id) || (e.source === b.id && e.target === a.id))) return;
        edges.push({ id: rmNewId('e'), source: a.id, target: b.id, relation, predicted: !!o.predicted, evidence: o.evidence || '', ...(o.noBridge ? { noBridge: true } : {}), ...(o.certainty ? { certainty: o.certainty } : {}) });
      };
      const has = re => !!rmPositiveMatch(re, all);
      const findItem = (re, filter = () => true) => items.find(i => filter(i) && rmPositiveMatch(re, i.text));

      const findLast = (re, filter = () => true) => [...items].reverse().find(i => filter(i) && rmPositiveMatch(re, i.text));
      const notDxS = i => !(i.fieldLabel && /診断|病名|既往/.test(i.fieldLabel)) && !/^既往/.test(String(i.text));
      const notHist = i => !(i.fieldLabel && /現病歴|既往|診断|病名|生活歴/.test(i.fieldLabel)) && !/^(?:現病歴|既往)/.test(String(i.text));
      const dmItem0 = items.find(i => /糖尿病|\bDM\b/.test(String(i.text).normalize('NFKC')));
      const o2Label = () => { const m = o2Item && String(o2Item.text).normalize('NFKC').match(/(?:鼻カニュ[ラー]|マスク|リザーバー[^\s]*|ネーザル)?\s*(?:酸素|O2)\s*\d+(?:\.\d+)?\s*L(?:\/分|\/min)?/); return m ? `酸素投与（${m[0].trim()}）` : '酸素投与'; };

      const short = (i, max = 34, re = null) => {
        let t = String(i.text).replace(/^[\d:：~〜～\-－時間分\s]*【[^】]{1,12}】(?!\s*(?:in|out)\s*[:：])/i, '').replace(/^\d{1,2}[:：]\d{2}\s*/, '').trim();
        if (/●/.test(t)) t = t.replace(/^[●\s]+/, '').replace(/[●]+/g, '、').replace(/、{2,}/g, '、');
        // v.278: when the caller names the topic (re), keep only the 、-separated parts that carry it (e.g. the line/drain names, not a garbled neighbour such as 「胃退室時去」).
        if (re && /、/.test(t) && !/[「」]/.test(t) && !/。/.test(t)) { const parts = t.split('、').map(x => x.trim()).filter(Boolean); const hit = parts.filter(x => re.test(x)); if (hit.length && hit.length < parts.length) t = hit.join('、'); }

        if (i.soMixed && i.type === 's') { const q = t.match(/「[^」]+」/); if (q) t = q[0]; }
        const sents = t.split(/。/).filter(x => x.trim());
        const first = (re && sents.find(x => re.test(x))) || sents[0] || t;
        if (first.length >= 6 && first.length < t.length) t = first;
        t = t.replace(/^[^:：、。「」]{2,10}の(?:状況|様子)[:：]\s*/, '');
        if (re && /、/.test(t) && !/[「」]/.test(t) && !/。/.test(t)) { const parts = t.split('、').map(x => x.trim()).filter(Boolean); const hit = parts.filter(x => re.test(x)); if (hit.length && hit.length < parts.length) t = hit.join('、'); }

        let r = rmShorten(t, max);
        if ((r.match(/「/g) || []).length > (r.match(/」/g) || []).length) r += '」';
        return r;
      };

      let basics = {};
      try { basics = extractClinicalBasics(cp.sourceText || items.map(i => i.text).join('\n')) || {}; } catch (e) { basics = {}; }
      const age = basics.age;
      let table = { rows: [], columns: [] };
      try { table = buildLabTrendTable(items, { includeVitals: true, sourceText: cp.sourceText || '' }); } catch (e) {   }

      const lab = key => {
        const row = table.rows.find(r => r.key === key);
        if (!row) return null;
        const cells = table.columns.map(c => (row.cells[c.key] || [])[0]).filter(Boolean);
        if (!cells.length) return null;
        const last = cells[cells.length - 1], first = cells[0];
        const flag = last.flag === 'high' ? '↑' : last.flag === 'low' ? '↓' : '';
        const it = items.find(i => i.id === last.itemId);
        return { key, flag: last.flag, value: last.value, unit: row.unit || '', text: `${key} ${first !== last && first.value !== last.value ? `${first.value} → ` : ''}${last.value}${row.unit || ''}${flag}`, item: it };
      };
      const labNode = (l, key) => {
        if (!l) return null;
        const vital = /^(?:SpO2|体温|脈拍|心拍数|呼吸数|血圧|収縮期血圧|拡張期血圧|体重)$/.test(l.key);
        const n = N(key || `lab_${l.key}`, vital ? 'vital' : 'lab', l.text, { items: [l.item] });
        n.observation = { name: l.key, value: l.value, unit: l.unit };
        return n;
      };

      const notSurgeryLine = i => !/^【?\s*(?:予定)?(?:術式|手術(?:名|予定)?)\s*】?\s*[:：]/.test(String(i.text || '').normalize('NFKC')) && !/^(?:予定)?術式$/.test(i.fieldLabel || '');
      const dxItems = clinicalRecords.filter(i => i.fieldLabel && /^(?:診断名|病名|主病名|疾患名|主診断)$/.test(i.fieldLabel) && notSurgeryLine(i));
      const dxText = dxItems.length ? dxItems : clinicalRecords.filter(i => /^【?(?:診断名?|病名|疾患名)】?\s*[:：]/.test(String(i.text).normalize('NFKC')) && notSurgeryLine(i));

      const cleanDx = t => String(t).normalize('NFKC').replace(/^【?(?:診断名?|病名|疾患名)】?\s*[:：]\s*/, '').replace(/[\s、,，]*[（(]?\s*(?:予定)?(?:術式|手術名?)\s*[:：][\s\S]*$/, '').trim();
      let dxLabel0 = dxText[0] ? cleanDx(dxText[0].text) : '';
      let dxHost = dxText[0] || null;

      if (/(?:全摘|切除|摘出|置換)術/.test(dxLabel0) && !/(?:がん|癌|骨折|症|病|障害|炎)/.test(dxLabel0)) dxLabel0 = '';

      if (!dxHost || !dxLabel0) {
        const CA = '(?:胃|大腸|結腸|直腸|肝|膵|肺|乳腺|食道|前立腺|子宮|卵巣|胆嚢|胆管|腎|膀胱|甲状腺|咽頭|喉頭)(?:がん|癌)';
        const famRe = /家族|祖父|祖母|父|母|兄|姉|弟|妹|既往|亡くし|術式\s*[:：]/;
        const reCa = new RegExp(CA + '[^、。\\n]{0,30}');
        const reInline = new RegExp('診断名?\\s*[:：]\\s*[^\\n。]*' + CA);
        let hit = null;
        for (const pass of [0, 1]) {
          for (const i of clinicalRecords) {
            if (hit || /既往|家族/.test(i.fieldLabel || '') || !notSurgeryLine(i)) continue;
            const sents = String(i.text).normalize('NFKC').split(/(?<=[。\n])/).filter(x => x.trim());
            for (const st of sents) {
              if (famRe.test(st) || !(pass === 0 ? reInline : reCa).test(st)) continue;
              const m = st.match(reCa);
              if (m) { hit = { item: i, label: m[0].trim() }; break; }
            }
          }
          if (hit) break;
        }

        if (!hit) {
          const ORG = '(?:胃|大腸|結腸|直腸|肝|膵|肺|乳腺|食道|前立腺|子宮|卵巣|胆嚢|胆管|腎|膀胱|甲状腺|咽頭|喉頭)';
          const reSite = new RegExp('(' + ORG + '[^。\\n、]{0,8})に[^。\\n、]{0,14}?(?:がん|癌)');
          for (const i of clinicalRecords) {
            if (hit || /既往|家族/.test(i.fieldLabel || '') || !notSurgeryLine(i)) continue;
            for (const st of String(i.text).normalize('NFKC').split(/(?<=[。\n])/)) {
              if (famRe.test(st)) continue;
              const m = st.match(reSite);
              if (!m) continue;
              const organ = (m[1].match(new RegExp('^' + ORG)) || [''])[0];
              const size = (st.match(/(\d+(?:\.\d+)?)\s*(mm|cm)/) || []);
              const detail = [m[1] !== organ ? m[1] : '', size[0] ? size[1] + size[2] : ''].filter(Boolean).join(' ');
              hit = { item: i, label: organ + 'がん' + (detail ? '（' + detail + '）' : '') };
              break;
            }
          }
        }
        // v.203: 「診断名」欄が無くても、現病歴・既往などの背景に書かれた診断名（登録済みの疾患）から診断ノードを作る
        if (!hit) {
          const famRe2 = /家族|祖父|祖母|父|母|兄|姉|弟|妹|亡くし|術式\s*[:：]/;
          outer: for (const dk of RM_DISEASE_KNOWLEDGE) {
            for (const i of clinicalRecords) {
              if (!notSurgeryLine(i) || rmIsFamilySpeech(i.text)) continue;
              for (const st of String(i.text).normalize('NFKC').split(/(?<=[。\n])/)) {
                if (famRe2.test(st.replace(/母(?:子|乳|性|体|親学級|親役割)|父母学級/g, ''))) continue;
                const m = rmPositiveMatch(dk.dx, st);
                if (m) { hit = { item: i, label: m[0].trim() }; break outer; }
              }
            }
          }
        }
        if (hit && /^(?:産褥|褥婦)/.test(hit.label)) hit.label = '産褥期';
        if (hit) { dxHost = hit.item; dxLabel0 = hit.label.replace(/(?:のため|のために|のことで|により|となり|で|に対して?|と診断.*)$/, '').trim(); }
      }
      const disease = dxHost && dxLabel0 ? N('disease', 'disease', dxLabel0, { items: [dxHost] }) : null;
      const dxLabel = disease ? disease.label : '';

      const smokeItem = backgroundRecords.find(i => !/家族歴/.test(`${i.fieldLabel || ''}${i.text}`) && !rmIsFamilySpeech(i.text) && rmPositiveMatch(/喫煙|タバコ|たばこ|煙草/, i.text) && !/非喫煙|喫煙[^\n]{0,4}(?:なし|無)|吸わない/.test(String(i.text).normalize('NFKC')));
      const smoke = smokeItem ? B('smoking', smokeItem, short(smokeItem, 90), evidenceKey(short(smokeItem, 500))) : null;
      // v.265: a smoking history that ended a year or more ago is background only; it is not "current" ciliary dysfunction.
      const smokeQuit = smokeItem ? String(smokeItem.text).normalize('NFKC').match(/(\d+)\s*年前[^\n]{0,8}禁煙|禁煙[^\n]{0,6}(\d+)\s*年(?!間)/) : null;
      const smokeFormer = !!(smokeQuit && Number(smokeQuit[1] || smokeQuit[2]) >= 1);
      const smokeNow = smokeFormer ? null : smoke;
      if (disease) {
        const factorRecords = backgroundRecords;
        RM_DISEASE_FACTORS.forEach((f, k) => {
          if (!f.disease.test(dxLabel)) return;
          f.factor.source.split('|').forEach(pattern => {
            const matchRe = new RegExp(pattern);
            factorRecords.filter(i => i !== dxText[0] && !/家族歴/.test(`${i.fieldLabel || ''}${i.text}`) && !rmIsFamilySpeech(i.text) && rmPositiveMatch(matchRe, i.text)).forEach((it, index) => {
              const match = rmPositiveMatch(matchRe, it.text);
              const phrase = String(it.text).split(/[。\n]/).find(s => rmPositiveMatch(matchRe, s)) || it.text;
              // v.283: 「転倒の不安」「転倒予防」「転倒のリスク」は、受傷後の不安・対策の記載であって、病気の原因となった出来事ではない（因果の向きを逆にしない）
              { const pm = rmPositiveMatch(matchRe, phrase); if (pm && /^[^。、]{0,4}(?:不安|心配|怖|恐|予防|リスク|防止|対策|しないか)/.test(String(phrase).normalize('NFKC').slice(pm.index + pm[0].length))) return; }
              const fact = B(/喫煙|タバコ|たばこ/.test(match[0]) ? 'smoking' : 'factor', it, phrase.replace(/^[^:：]{1,8}[:：]\s*/, ''), evidenceKey(phrase));
              const mid = N(`factor_mid_${k}`, 'pathophysiology', f.mid, { source: 'knowledge' });
              E(fact, mid, 'contributes_to', { evidence: `原文の要因：${it.text}` });
              E(mid, disease, 'contributes_to', { evidence: '発症に関係する要因（この患者で原因と断定はしない）' });
            });
          });
        });
      }
      const familyHistoryRecord = i => /家族歴|ファミリーヒストリー|がん家系|癌家系/.test(`${i.fieldLabel || ''}${i.text}`) || /(?:祖父|祖母|父|母|兄|姉|弟|妹|親族)[^。\n]{0,24}(?:がん|癌)/.test(i.text);
      const patientHistory = i => !familyHistoryRecord(i) && !/既往歴/.test(i.fieldLabel || '') && !/^既往歴/.test(String(i.text)) && !rmIsFamilySpeech(i.text);
      const tumorSizeRe = /(?:腫瘍|腫瘤|病変|がん|癌)[^。\n]{0,18}?\d+(?:\.\d+)?\s*(?:mm|cm)(?!Hg|H2O)|\d+(?:\.\d+)?\s*(?:mm|cm)(?!Hg|H2O)[^。\n]{0,10}?(?:腫瘍|腫瘤|病変|がん|癌)/i;
      const recordedPathology = [];
      const tumorRecords = disease ? backgroundRecords.filter(i => patientHistory(i) && rmPositiveMatch(/腫瘍|腫瘤|病変|がん|癌/, String(i.text).replace(/^[^:：\n]{1,18}[:：]\s*/, '')) && tumorSizeRe.test(String(i.text).normalize('NFKC'))) : [];
      if (disease) {
        const historyRecords = backgroundRecords.filter(i => i !== dxHost && patientHistory(i) && !/[「」]/.test(i.text) && (/現病歴|メディカルヒストリー|病理結果|病理所見|病期|進行度/.test(`${i.fieldLabel || ''}${i.text}`) || /健診|検診|精査|生検|内視鏡/.test(i.text) || (/受診/.test(i.text) && !/帰室|帰棟|麻酔科|術前訪問/.test(i.text))));
        const details = [...new Set([...tumorRecords, ...historyRecords])];
        const diagnosticHistory = [];
        details.forEach(it => {
          const t = String(it.text).normalize('NFKC');
          const site = (t.match(/胃底部|噴門部|胃体部|幽門部|前庭部/) || [])[0];
          const size = (t.match(/\d+(?:\.\d+)?\s*(?:mm|cm)(?!Hg|H2O)/i) || [])[0];
          const singleTumor = tumorRecords.includes(it) && site && size && !/多発|複数|[2-9]個/.test(t);
          const pathology = /病理結果|病理所見/.test(`${it.fieldLabel || ''}${it.text}`);
          const canonical = singleTumor ? `${site}:${size.replace(/\s/g, '')}` : pathology ? `${it.timestamp || ''}:${evidenceKey(t).replace(/[,、]?Stage[IVX]+[ABC]?$/i, '').replace(/([TNPHM])O(?=\b|[TNPHM]|$)/g, '$10')}` : evidenceKey(it.text);
          const label = singleTumor ? `${site}の腫瘍（${size.replace(/\s/g, '')}）` : rmShorten(it.text, 90);
          const finding = B(singleTumor ? 'tumor' : pathology ? 'pathology' : 'history', it, label, canonical);
          if (singleTumor && /限局潰瘍型/.test(t)) finding.label = `${site}の限局潰瘍型腫瘍（${size.replace(/\s/g, '')}）`;
          if (singleTumor) {
            const exam = /胃カメラ/.test(finding.evidence) ? '胃カメラ' : /内視鏡/.test(finding.evidence) ? '内視鏡' : /精密検査/.test(finding.evidence) ? '精密検査' : '';
            if (exam) finding.label = `${exam}で確認：${site}の腫瘍（${size.replace(/\s/g, '')}）`;
          }
          if (pathology) {
            finding.displayType = 'lab'; // 病理結果は患者の背景ではなく、検査の経過（検査データ）として表示する
            const codes = ['T', 'N', 'P', 'H', 'M'].map(prefix => [...new Set((finding.evidence.match(new RegExp(`\\b${prefix}[0-9O]+`, 'g')) || []))].join('/')).filter(Boolean);
            const differs = new Set(finding.evidence.split('\n\n').map(e => evidenceKey(e.replace(/^\[[^\]]*\] /, '')))).size > 1;
            finding.label = `病理結果：${codes.length ? codes.join('・') : rmShorten(it.text.replace(/^【[^】]+】/, ''), 70)}${differs ? '（原文の表記差あり・要確認）' : ''}`;
            if (!recordedPathology.some(h => h.node === finding)) recordedPathology.push({ node: finding, item: it });
          }
          diagnosticHistory.push({ item: it, node: finding, tumor: !!singleTumor });
          E(finding, disease, 'supports', { evidence: '原文に記録された疾患の所見・診断までの経過（発症原因とは断定しない）' });
        });
        // Connect only the sequence explicitly recorded together in a medical history.
        // NCC: stomach discomfort is nonspecific; examination findings support diagnosis.
        if (/胃がん|胃癌/.test(dxLabel0)) {
          const contexts = new Set(diagnosticHistory.map(h => h.item.evidenceText || h.item.text));
          contexts.forEach(context => {
            if (!/(?:半年前|\d+\s*(?:か月|ヶ月|カ月|月)前)/.test(context)) return;
            const entries = diagnosticHistory.filter(h => (h.item.evidenceText || h.item.text) === context);
            const discomfort = entries.find(h => rmPositiveMatch(/胃[^。]{0,10}(?:むかつき|不快感|違和感)|吐き気|胸やけ/, h.item.text));
            const screening = entries.find(h => /検診|健診/.test(h.item.text) && rmPositiveMatch(/貧血/, h.item.text));
            const lesion = entries.find(h => h.tumor && /精密検査|精査|内視鏡|胃カメラ/.test(h.item.text));
            if (!discomfort || !screening || !lesion || new Set([discomfort.node, screening.node, lesion.node]).size !== 3) return;
            if (!(context.indexOf(discomfort.item.text) < context.indexOf(screening.item.text) && context.indexOf(screening.item.text) < context.indexOf(lesion.item.text))) return;
            [discomfort, screening].forEach(h => {
              for (let j = edges.length - 1; j >= 0; j--) if (edges[j].source === h.node.id && edges[j].target === disease.id && edges[j].relation === 'supports') edges.splice(j, 1);
            });
            discomfort.node.label = `${rmShorten(discomfort.item.text, 70)}（診断前の症状）`;
            const source = '参考：国立がん研究センター https://ganjoho.jp/public/cancer/stomach/about.html';
            E(discomfort.node, screening.node, 'related_to', { noBridge: true, evidence: `診断までの経過：原文では胃の症状の後に検診で貧血を指摘。症状が貧血を起こしたとは断定しない。${source}` });
            E(screening.node, lesion.node, 'related_to', { noBridge: true, evidence: '診断までの経過：同じ現病歴に検診の貧血と続く精密検査の所見が記録されている。出血源や生検結果は補わない。参考：https://ganjoho.jp/public/cancer/stomach/diagnosis.html' });
          });
        }
      }
      if (disease && /がん|癌/.test(dxLabel0)) {
        const familyRecords = backgroundRecords.filter(i => familyHistoryRecord(i) && rmPositiveMatch(/がん|癌/, i.text));
        familyRecords.forEach(it => {
          const label = /^家族歴/.test(it.text) ? rmShorten(it.text, 90) : `家族歴：${rmShorten(it.text, 84)}`;
          const family = B('family', it, label);
          E(family, disease, 'related_to', { evidence: '原文にある家族のがんの記録。本人の診断・発症原因・遺伝性を断定せず、背景情報として確認する' });
        });
      }
      const elderly = Number.isFinite(age) && age >= 65;
      // v.292: 高齢の四角にも、氏名・性別を添える（「A氏 82歳（高齢）・男性」）。年齢・性別の背景は関連図から必ず読めるようにする
      const agingName = (String(items.map(i => i.text).find(t => /^\s*\S{0,6}氏\s*[•・,，、]?\s*\d+\s*[歳歲]/.test(String(t).normalize('NFKC'))) || '').normalize('NFKC').match(/^\s*([^\s、。:：•・]{1,6}氏)/) || [])[1];
      const agingSex = basics.sex === 'male' ? '男性' : basics.sex === 'female' ? '女性' : '';
      const aging = elderly ? N('aging', 'patient_fact', `${agingName ? agingName + ' ' : ''}${age}歳（高齢）${agingSex ? '・' + agingSex : ''}`) : null;
      if (aging) aging.basic = true;
      // v.235: 骨折の記録がある高齢の患者では、加齢による骨密度の低下（骨の脆弱化）が骨折の背景になる。仕組み（一般知識）として示し、骨密度の測定値や骨粗鬆症の診断が記録にあるとは書かない。
      if (aging && disease && /骨折/.test(dxLabel) && !nodes.has('bone_density') && ![...nodes.values()].some(n => /骨密度/.test(n.label))) {
        const bone = N('bone_density', 'pathophysiology', '加齢による骨密度の低下（測定値の記載なし）', { source: 'knowledge' });
        E(aging, bone, 'contributes_to', { evidence: '高齢では骨密度が低下しやすい（一般的な知識。この患者の骨密度は記録にない）' });
        E(bone, disease, 'contributes_to', { evidence: '骨がもろくなると、わずかな外力でも骨折しやすい（発症に関係する要因。原因と断定はしない）' });
      }

      const surgeryRe = /([^\s、。,:：「」()（）]{0,16}(?:全摘出?術|部分切除術?|切除術|切断術|摘出術|摘除術|郭清|再建術?|置換術|形成術|吻合術|固定術|造設術|開腹術|PCI|CABG|開頭術|バイパス術|ステント留置))/;

      const surgeryItem = findItem(surgeryRe, i => !/既往/.test(i.fieldLabel || '') && !/^既往|\d+\s*歳|年前/.test(String(i.text).normalize('NFKC')));
      const surgeryDone = !!surgeryItem && has(/術後|手術|術式|術日|施行/);
      let surgery = null;
      if (surgeryItem) {
        const m = String(surgeryItem.text).normalize('NFKC').match(new RegExp(`${surgeryRe.source}[^、。]{0,60}`)); // v.274: 24字で切ると「(入院翌々」のように括弧の途中で切れるため、節の終わりまで取り、短縮は共通の切り方に任せる
        const sLabel = (m ? m[0] : short(surgeryItem, 30)).replace(/^[^、。]*?(?:下で|下に|にて)/, '').replace(/(?:を)?(?:施行|実施|予定)[。.]?$/, '').replace(/を$/, '');
        surgery = N('surgery', 'treatment', sLabel, { items: [surgeryItem] });

        if (disease && !/がん|癌/.test(dxLabel)) E(surgery, disease, 'treats', { evidence: '疾患に対する手術' });
      }

      if (disease && surgery && /がん|癌/.test(dxLabel)) {
        const tnm = dxLabel0.normalize('NFKC').match(/T\s*(\d)[a-c]?\s*N\s*(\d)[a-c]?\s*M\s*(\d)/i);
        const examItem = clinicalRecords.find(i => patientHistory(i) && i !== dxHost && /精査|健診|検診|内視鏡|生検|造影|CT|MRI/.test(i.text) && !/FEV|SpO2|WBC|CRP/.test(String(i.text)));
        const dxDetails = [dxLabel0, ...tumorRecords.map(i => i.text)].join(' ').normalize('NFKC');
        const where = (dxDetails.match(/(胃底部|噴門部?|胃体部|幽門部?|前庭部|上行結腸|下行結腸|S状結腸|直腸[^\s、,]{0,3}|[^\s、,（(]{1,4}部)/) || [])[1] || '';
        const size = (dxDetails.match(/(\d+(?:\.\d+)?)\s*(?:mm|cm)/) || [])[0] || '';
        if (examItem) {
          const recordedExam = [...nodes.values()].find(n => n.type === 'patient_fact' && n.evidence.includes(examItem.text));
          if (!recordedExam) E(N('dx_exam', 'patient_fact', short(examItem, 90), { items: [examItem], evidence: examItem.text, max: 90 }), disease, 'supports', { evidence: '原文に記録された検査・診断までの経過' });
        }
        const tName = { 1: '粘膜〜粘膜下層まで', 2: '固有筋層まで', 3: '漿膜下層まで', 4: '漿膜・他の臓器まで' };
        let stage = null;
        if (tnm) {
          const [, t, nn, mm] = tnm;
          const parts = [`T${t}：${tName[t] || '壁に'}浸潤`, nn === '0' ? 'N0：リンパ節転移なし' : `N${nn}：リンパ節転移あり`, mm === '0' ? 'M0：遠隔転移なし' : `M${mm}：遠隔転移あり`];
          stage = N('dx_stage', 'pathophysiology', `${where ? where + 'の' : ''}腫瘍${size ? '（' + size + '）' : ''}の広がり（${parts.join('、')}）`, { source: 'knowledge', max: 80 });
          E(disease, stage, 'results_in', { evidence: '病期分類（TNM）の読み方' });
        }
        const gast = /胃/.test(dxLabel + surgery.label);
        const aim = N('dx_aim', 'pathophysiology', '手術の対象と目的：腫瘍と周囲のリンパ節を切除し、根治をめざす', { source: 'knowledge', max: 60, evidence: gast && /全摘/.test(surgery.label) ? '切除範囲は腫瘍の位置・広がりで決まる。全摘を選んだ理由は医師の説明で確認する' : '' });
        E(stage || disease, aim, 'results_in', { evidence: tnm ? '遠隔転移がなく、切除で根治をめざせる進行度' : 'がんの根治をめざす治療方針' });
        E(surgery, disease, 'treats', { evidence: '疾患に対する手術。切除範囲・選択理由は別の説明で確認する' });
      }
      if (surgery) {
        const organs = [...new Set((String(surgeryItem.text).match(/胆嚢|胆囊|胃|肺|膵|肝|腎|膀胱|子宮|卵巣|前立腺|大腿骨/g) || []))];
        clinicalRecords.filter(i => /既往歴/.test(`${i.fieldLabel || ''}${i.text}`) && organs.some(organ => i.text.includes(organ))).forEach((it, index) => {
          const history = N(`treatment_history_${index}`, 'patient_fact', `既往歴：${rmShorten(it.text, 84)}`, { items: [it], evidence: it.text, max: 90, distinctEvidence: true });
          // The past condition is treated by its own procedure within the same operation:
          // procedure --treats--> condition, like surgery --treats--> disease.
          const organ = organs.find(g => it.text.includes(g));
          const proc = (String(surgeryItem.text).match(new RegExp(`${organ}[^+＋・、。\\s)）]{0,4}?(?:摘出|切除|全摘|部分切除|切開)術?`)) || [])[0];
          if (proc) {
            const procLabel = /術$/.test(proc) ? proc.replace(/^胆囊/, '胆嚢') : `${proc.replace(/^胆囊/, '胆嚢')}術`;
            // The procedure was already part of the recorded operation: split it out of the combined
            // operation box instead of showing it twice.
            const lead = /^腹腔鏡下/.test(surgery.label) ? '腹腔鏡下' : '';
            const stripped = surgery.label.replace(new RegExp(`\\s*[+＋・]\\s*${proc.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`), '').replace(/^\s*[+＋・]\s*/, '');
            if (stripped !== surgery.label && stripped.length >= 4) surgery.label = stripped;
            const own = N(`treatment_proc_${index}`, 'treatment', `${lead}${procLabel}`, { items: [surgeryItem], evidence: surgeryItem.text, max: 40, distinctEvidence: true });
            E(own, history, 'treats', { evidence: '原文の既往歴に対して、今回の手術で同時に行った処置' });
            E(surgery, own, 'related_to', { evidence: '同じ手術の中で行った処置（別の臓器の既往に対する処置）' });
          } else {
            E(history, surgery, 'related_to', { evidence: '原文の既往歴と今回の治療部位が共通する記録。治療の選択理由や発症原因とは断定しない' });
          }
        });
      }
      if (disease && /胃がん|胃癌/.test(dxLabel0)) recordedPathology.forEach((h, index) => {
        const stageItem = clinicalRecords.find(i => (i.timestamp || '') === (h.item.timestamp || '') && /^(?:【病理結果】[^。]*?[,、]\s*)?Stage\s*[IVX]+[ABC]?\b/i.test(String(i.text).normalize('NFKC').trim()));
        const stageText = stageItem?.text || h.node.evidence;
        const stageCode = String(stageText).normalize('NFKC').match(/Stage\s*([IVX]+[ABC]?)\b/i)?.[1];
        if (!stageCode) return;
        const postoperative = /手術当日|術後/.test(h.item.timestamp || '');
        const stage = N(`recorded_pathology_stage_${index}`, 'pathophysiology', `${postoperative ? '術後の' : ''}病理病期：Stage ${stageCode}（原文）`, { source: 'record', items: [stageItem || h.item], max: 80, evidence: [h.node.evidence, stageItem?.text].filter(Boolean).join('\n\n') });
        for (let j = edges.length - 1; j >= 0; j--) if (edges[j].source === h.node.id && edges[j].target === disease.id && edges[j].relation === 'supports') edges.splice(j, 1);
        E(h.node, stage, 'supports', { noBridge: true, evidence: '原文に記録された病理結果と病理病期。N0/NOなどの表記差は未確定のまま保持し、病期を再計算しない。参考：https://ganjoho.jp/public/cancer/stomach/treatment.html' });
        E(stage, disease, 'supports', { noBridge: true, evidence: '記録された胃がんの病理評価。術後の結果を術前の手術選択理由に置き換えない。' });
        if (postoperative && surgery) E(surgery, h.node, 'related_to', { noBridge: true, evidence: '手術後の病理評価として関連づける。原文にない術前の病期や治療判断を補わない。参考：https://ganjoho.jp/public/cancer/stomach/treatment.html' });
      });
      const gastric = surgery && /胃/.test(surgery.label + dxLabel) && /全摘|切除/.test(surgery.label);

      const drugs = typeof findDrugsInText === 'function' ? findDrugsInText(all).map(x => x.drug) : [];
      const diuretic = drugs.find(d => /利尿/.test(d.cls));

      const painItem = findItem(/創部痛|創痛|NRS/) || findItem(/疼痛|痛み|痛い/, i => !/転倒|受傷|搬送|入院前|自宅/.test(i.text));
      const nrs = (all.match(/NRS\s*[:：]?\s*(\d+(?:\s*\/\s*10)?)/) || [])[1];
      const sputumItem = findItem(/喀痰|痰|湿性咳嗽/);

      const sputumActual = findItem(/痰[^\n]{0,8}(?:出せない|出せず|出し(?:にく|づら)い|貯留|絡んで(?:出せ|取れ)ない)|喀出困難|咳[^\n]{0,4}(?:弱い|弱く|できない)|ラ音|副雑音|喘鳴/);
      const sputumWet = sputumActual ? null : findItem(/湿性咳嗽|痰[^\n]{0,8}(?:多い|多く|絡む|絡ん|からみ|からむ)|咳嗽[^\n]{0,6}あり/);
      const patternItem = findItem(/浅い呼吸|呼吸が浅|努力呼吸|呼吸補助筋|肩呼吸|頻呼吸|鼻翼呼吸|陥没呼吸/, i => notHist(i));
      const secretionObs = has(/副雑音|ラ音|痰貯留|分泌物の?貯留/);
      const atelObs = items.some(i => i.type !== 'unnecessary' && !/[「」]/.test(String(i.text)) && /(?:無気肺|肺炎)(?:と診断|を発症|を併発|を認め|あり|の所見|疑い)|(?:胸部[XＸ]-?[PＰ]|CT|レントゲン)[^\n。]{0,24}(?:無気肺|肺炎|浸潤影)/.test(String(i.text).normalize('NFKC')) && !/リスク|予防|の可能性|の恐れ|のおそれ|なし|認めず/.test(String(i.text)));
      const spo2 = lab('SpO2');
      const wbcEarly = lab('WBC'), crpEarly = lab('CRP');
      const o2Item = findItem(/酸素\s*\d|(?<!Sp)O2\s*\d|カニュ[ラー]|酸素マスク|リザーバー|酸素投与/);
      // v.267: 1秒率 (FEV1/FVC) is read under all of its written forms; only a value under 70% is evidence of an obstructive tendency.
      const fevM = all.normalize('NFKC').match(/(?:[1１一]秒率|FEV\s*1(?:\.0)?\s*%?)\s*[:：]?\s*(\d+(?:\.\d+)?)\s*%/i);
      const fev = fevM && Number(fevM[1]) < 70 ? fevM : null;
      const fevAny = fevM || null;
      // Brinkman index = cigarettes per day x years smoked; a cumulative-exposure marker, not a measure of ciliary function.
      const bri = (() => {
        const t = smokeItem ? String(smokeItem.text).normalize('NFKC') : '';
        if (!t) return null;
        const perDay = (t.match(/(\d+)\s*本\s*(?:\/|／|あたり)?\s*日?/) || t.match(/1日\s*(\d+)\s*本/) || [])[1];
        const box = (t.match(/(\d+(?:\.\d+)?)\s*箱\s*(?:\/|／)?\s*日?/) || [])[1];
        const n = perDay ? Number(perDay) : box ? Number(box) * 20 : null;
        let yrs = (t.match(/喫煙歴\s*(\d+)\s*年|(\d+)\s*年間\s*(?:喫煙|吸)/) || []).slice(1).find(Boolean);
        yrs = yrs ? Number(yrs) : null;
        if (yrs === null) {
          const startAge = (t.match(/(\d+)\s*歳\s*(?:頃)?(?:から|より)[^\n]{0,8}(?:喫煙|吸)/) || [])[1];
          const ageM = all.normalize('NFKC').match(/(\d{2})\s*[歳歲]\s*[,、，・]?\s*(?:男|女)/);
          const quit = (t.match(/(\d+)\s*年前[^\n]{0,8}禁煙/) || [])[1];
          if (startAge && ageM) yrs = Number(ageM[1]) - Number(quit || 0) - Number(startAge);
        }
        return n && yrs && yrs > 0 ? { perDay: n, years: yrs, index: n * yrs } : null;
      })();
      let invasion = null, pain = null;
      if (surgery && surgeryDone) {
        invasion = N('invasion', 'pathophysiology', '手術侵襲（組織の損傷）', { source: 'knowledge' });
        E(surgery, invasion, 'causes', { evidence: '手術により組織が損傷する' });
        // v.272: a pain score alone does not give the pain's site — 「創部痛」 is used only when the record names the wound/incision; otherwise 疼痛 with the site left unconfirmed.
        const painSiteStated = !!painItem && /創部痛|創痛|創(?:部)?[^\n。]{0,6}痛|痛[^\n。]{0,6}創(?:部)?|切開部[^\n。]{0,6}痛|ドレーン[^\n。]{0,6}痛/.test(String(painItem.text).normalize('NFKC'));
        pain = N('pain', 'symptom', painSiteStated || !painItem ? `創部痛${nrs ? `（NRS ${nrs.replace(/\s/g, '')}）` : ''}` : `疼痛${nrs ? `（NRS ${nrs.replace(/\s/g, '')}）` : ''}・部位の記載なし`, { items: [painItem], observed: !!painItem });
        pain.siteConfirmed = painSiteStated;
        E(invasion, pain, 'causes', { evidence: painItem && !painSiteStated ? '組織損傷による疼痛刺激の可能性（術後の疼痛だが、部位は記録にないため創部痛とは決めない）' : '組織損傷による疼痛刺激', predicted: !painItem, ...(painItem && !painSiteStated ? { certainty: 'possible' } : {}) });
        const analgesiaItem = findItem(/PCA|硬膜外|鎮痛|ロキソ|アセトアミノフェン|カロナール|フェンタニル|モルヒネ|オキシコドン/);
        if (analgesiaItem && painItem) { const an = N('analgesia', 'treatment', /PCA|硬膜外/.test(analgesiaItem.text) ? '鎮痛薬・硬膜外PCA' : '鎮痛薬', { items: [analgesiaItem] }); E(an, pain, 'treats', { evidence: '創部痛に対する鎮痛' }); }
        const suppress = N('suppress', 'pathophysiology', '深呼吸・咳嗽の抑制', { source: 'knowledge', observed: !!painItem });

        E(pain, suppress, 'causes', { evidence: '痛みで深く息を吸う・咳をするのを控える', predicted: !painItem, noBridge: true });
        const anesMentioned = has(/全身麻酔|挿管/);
        const anes = N('anes', 'treatment', '全身麻酔・気管内挿管（手術時）', { source: anesMentioned ? 'record' : 'knowledge' });
        const reflex = N('reflex', 'pathophysiology', '咳嗽反射の低下・気道クリアランスの低下', { source: 'knowledge' });
        E(anes, reflex, 'causes', { evidence: '麻酔薬・挿管による気道の線毛運動・咳嗽反射の低下', noBridge: true });
        E(surgery, anes, 'results_in', { evidence: '手術のための麻酔' });
        const sputum = N('sputum', 'symptom', sputumActual ? `排痰困難（${short(sputumActual, 24)}）` : sputumWet ? (/痰|喀痰|分泌物/.test(String(sputumWet.text)) ? `湿性咳嗽・痰の絡み（${short(sputumWet, 24)}）` : `湿性咳嗽（${short(sputumWet, 24)}）`) : '排痰困難', { items: [sputumActual || sputumWet], observed: !!(sputumActual || sputumWet) });
        // v.278: a wet cough is an observation that suggests secretions, not their cause. When only such an observation exists, the causal path runs through 排痰能力の低下 and the finding hangs off the secretion node (manifests_as).
        const sputumObsOnly = !sputumActual && !!sputumWet;
        const clearance = sputumObsOnly ? N('clearance', 'pathophysiology', '排痰能力・換気量の低下（咳が弱く、深く息を吸えない）の可能性', { source: 'knowledge' }) : null;
        const sputumTarget = clearance || sputum;
        E(suppress, sputumTarget, 'causes', { evidence: '咳が弱く痰を出しにくい', predicted: !sputumActual, noBridge: true });
        E(reflex, sputumTarget, 'contributes_to', { evidence: '気道の分泌物を出す力が下がる', predicted: !sputumActual, noBridge: true });
        let reserve = null;
        const briHigh = bri && bri.index >= 400;
        if (smokeNow || aging || fev || briHigh) {
          reserve = N('reserve', 'pathophysiology', smokeNow ? '気道の線毛機能の低下・分泌物の増加（呼吸予備力の低下）' : fev ? '閉塞性の換気障害の傾向（呼吸予備力の低下）' : briHigh ? '累積喫煙量による呼吸予備力の低下の可能性' : '加齢による呼吸予備力の低下', { source: 'knowledge' });
          if (smokeNow) E(smokeNow, reserve, 'contributes_to', { evidence: '喫煙による気道への影響' });
          if (briHigh) E(N('brinkman', 'patient_fact', `ブリンクマン指数 ${bri.index}（${bri.perDay}本/日×${bri.years}年）`, { items: [smokeItem], distinctEvidence: true }), reserve, 'contributes_to', { evidence: 'ブリンクマン指数は累積喫煙量の目安で、数値が大きいほど呼吸器疾患・術後合併症のリスクが高いとされる。繊毛機能そのものの評価ではない' });
          if (aging) E(aging, reserve, 'contributes_to', { evidence: '加齢による呼吸機能の低下' });
          if (fev) E(N('lab_fev', 'lab', `1秒率 ${fev[1]}%`), reserve, 'supports', { evidence: '1秒率70%未満は閉塞性の換気障害の目安' });
          E(reserve, sputumTarget, 'contributes_to', { evidence: '分泌物が多く出しにくい', predicted: !sputumActual });
        }
        const secretion = N('secretion', 'pathophysiology', '気道内の分泌物の貯留', { source: secretionObs ? 'record' : 'knowledge', observed: secretionObs });
        if (clearance) {
          E(clearance, secretion, 'causes', { predicted: !secretionObs, evidence: '出しきれない痰が気道にたまる', ...(secretionObs ? {} : { certainty: 'possible' }) });
          E(secretion, sputum, 'manifests_as', { predicted: true, evidence: '湿性咳嗽は分泌物があることを示す観察所見（実際に貯留しているかは、痰の量・性状・呼吸音で確認する）', certainty: 'possible' });
        } else E(sputum, secretion, 'causes', { predicted: !secretionObs, evidence: secretionObs ? '出せない痰が気道にたまる' : '湿性咳嗽だけでは痰の貯留は確認できない（痰の量・性状・呼吸音の確認が必要）', ...(secretionObs ? {} : { certainty: sputumActual ? 'probable' : 'possible' }) });
        const atel = N('atel', atelObs ? 'symptom' : 'future_risk', atelObs ? '無気肺・肺炎' : '無気肺・肺炎の可能性', { observed: atelObs, source: atelObs ? 'record' : 'knowledge' });
        E(secretion, atel, atelObs ? 'causes' : 'predicts', { predicted: !atelObs, evidence: '分泌物で気道が詰まり肺胞がつぶれる・感染する', noBridge: true });
        const pResp = N('p_resp', 'nursing_problem', sputumActual ? '非効果的気道浄化' : '術後呼吸器合併症リスク状態', { cat: 'resp' });
        E(sputum, pResp, sputumObsOnly ? 'supports' : 'results_in', { evidence: sputumObsOnly ? '湿性咳嗽は気道の状態を評価する観察所見' : '排痰困難', predicted: !sputumActual });

        if (patternItem) { const pt = N('pattern_sign', 'symptom', short(patternItem, 30, /浅い|努力|補助筋|肩呼吸|頻呼吸|鼻翼|陥没/), { items: [patternItem] }); E(suppress, pt, 'manifests_as', { evidence: '深く息を吸えない状態が、浅い呼吸として現れる（観察所見）' }); E(pt, N('p_pattern', 'nursing_problem', '非効果的呼吸パターン', { cat: 'resp' }), 'results_in'); }
        E(atel, pResp, 'results_in', { predicted: !atelObs, evidence: '術後呼吸器合併症の予防が必要' });
        if (spo2 && (spo2.flag || o2Item)) {
          const sp = labNode(spo2, 'lab_spo2');
          if (o2Item) sp.label = /SpO2/i.test(o2Item.text) ? short(o2Item, 30) : rmShorten(`${spo2.text}（${short(o2Item, 14)}）`, 40);
          E(sp, pResp, 'supports', { evidence: '酸素化の状態を示す' });
        }
      }

      if (/心不全/.test(dxLabel || all)) {
        const hf = N('hf_path', 'pathophysiology', '心拍出量の低下・肺うっ血', { source: 'knowledge' });
        if (disease) E(disease, hf, 'causes', { evidence: '左心機能の低下' });
        const bnp = lab('BNP') || lab('NT-proBNP');
        if (bnp) E(labNode(bnp), hf, 'supports', { evidence: '心臓への負担を示す' });
        const dysItem = findItem(/呼吸困難|起座呼吸|息切れ|息が苦し|横になれない/, i => notHist(i) && i.type !== 's') || findItem(/呼吸困難|起座呼吸|息切れ|息が苦し|横になれない/);
        let dys = null;
        if (dysItem) { dys = N('dyspnea', 'symptom', short(dysItem, 36, /呼吸困難|起座呼吸|息切れ|息が苦し|横になれない/), { items: [dysItem] }); E(hf, dys, 'causes', { evidence: '肺うっ血でガス交換が妨げられる' }); }
        if (spo2 && spo2.flag === 'low' || dys) {
          const hyp = N('hypoxia', 'pathophysiology', '酸素化の低下', { source: 'knowledge', observed: !!(spo2 && spo2.flag === 'low') || !!dys });
          E(hf, hyp, 'causes');
          if (spo2) E(labNode(spo2, 'lab_spo2'), hyp, 'supports', { evidence: 'SpO2の低下' });
          if (o2Item) E(N('o2', 'treatment', o2Label(), { items: [o2Item] }), hyp, 'treats', { evidence: '酸素化の維持' });

          if ((spo2 && spo2.flag === 'low' && (dys || o2Item)) || (dys && o2Item)) {
            const pGas = N('p_gas', 'nursing_problem', 'ガス交換障害', { cat: 'resp' });
            E(hyp, pGas, 'results_in'); if (dys) E(dys, pGas, 'results_in');
          } else if (dys) E(dys, N('p_pattern', 'nursing_problem', '非効果的呼吸パターン', { cat: 'resp' }), 'results_in');
        }
        const edemaItem = findItem(/浮腫|むくみ/, notHist) || findItem(/浮腫|むくみ|体重[^\n]{0,8}増加/);
        if (edemaItem) {
          const fluid = N('fluid', 'pathophysiology', '腎血流量の低下・体液の貯留', { source: 'knowledge' });
          E(hf, fluid, 'causes');
          const ed = N('edema', 'symptom', short(edemaItem, 36, /浮腫|むくみ/), { items: [edemaItem] });
          E(fluid, ed, 'causes');
          const pFluid = N('p_fluid', 'nursing_problem', '体液量過剰', { cat: 'circ' });
          E(ed, pFluid, 'results_in');
          if (diuretic) { const du = N('diuretic', 'treatment', `利尿薬（${diuretic.name}）`); E(du, fluid, 'treats', { evidence: '体液の貯留に対して' }); }
        }

        const saltItem = findItem(/塩辛|漬物|塩分[^\n]{0,6}(?:多|とりすぎ|摂りすぎ)|味の濃い/);
        const medItem = findItem(/飲み忘れ|内服を忘れ|薬[^\n]{0,6}忘れ|服薬[^\n]{0,6}(?:中断|自己中断)/);
        if (saltItem || medItem) {
          const trig = N('hf_trigger', 'pathophysiology', '塩分・水分の過剰や内服の中断による心不全の増悪', { source: 'knowledge' });
          if (saltItem) E(N('salt', 'patient_fact', short(saltItem, 30), { items: [saltItem] }), trig, 'contributes_to', { evidence: '塩分で体に水分がたまる' });
          if (medItem) {
            const md = N('med_forget', 'patient_fact', short(medItem, 30), { items: [medItem] });
            E(md, trig, 'contributes_to', { evidence: '利尿薬・心臓の薬が効かない' });
            const dem = findItem(/認知症|物忘れ|認知機能(?:の)?低下/);
            if (dem) E(N('dementia', 'patient_fact', short(dem, 30), { items: [dem] }), trig, 'contributes_to', { evidence: '薬や食事の管理を覚えておくことが難しい' });
          }
          E(trig, disease || hf, 'contributes_to', { evidence: '心臓の負担が増える' });
          E(trig, N('p_mgmt', 'nursing_problem', '非効果的健康自主管理（塩分制限・内服の継続）', { cat: 'mgmt' }), 'results_in');
        }
      }

      if (!(surgery && surgeryDone) && /肺炎|気管支炎|COPD|慢性閉塞|呼吸不全|肺気腫/.test(dxLabel)) {
        const lung = N('lung_inflam', 'pathophysiology', '肺胞・気道の炎症・分泌物（滲出液）の増加', { source: 'knowledge' });
        if (disease) E(disease, lung, 'causes', { evidence: '病原体による炎症' });
        if (smokeNow) E(smokeNow, lung, 'contributes_to', { evidence: '喫煙で気道の線毛運動が弱まり分泌物が増え、肺の感染・炎症が起こりやすい（発症の原因とは断定しない）' });
        const fever = lab('体温');

        [wbcEarly, crpEarly, fever].filter(l => l && l.flag === 'high').forEach(l => E(labNode(l), lung, 'supports', { evidence: '炎症の強さを示す' }));

        if (/COPD|慢性閉塞|肺気腫/.test(dxLabel)) {
          const obst = N('copd_obst', 'pathophysiology', '末梢気道の閉塞・肺の過膨張（息を吐き出しにくい）', { source: 'knowledge' });
          if (disease) E(disease, obst, 'causes', { evidence: '長年の喫煙などで気道と肺胞が壊れる' });
          const work = N('copd_work', 'pathophysiology', '呼吸に使うエネルギーの増加（呼吸補助筋を使う）', { source: 'knowledge' });
          E(obst, work, 'causes');

          const paMatches = [...String(all).normalize('NFKC').matchAll(/PaCO2\s*[:：]?\s*(\d+(?:\.\d+)?)\s*(?:Torr|mmHg)?/gi)];
          const paco2 = lab('PaCO2') || (paMatches.length ? (() => { const v = paMatches[paMatches.length - 1][1]; return { key: 'PaCO2', value: v, flag: Number(v) > 45 ? 'high' : '', text: `PaCO2 ${paMatches.length > 1 && paMatches[0][1] !== v ? `${paMatches[0][1]} → ` : ''}${v}Torr${Number(v) > 45 ? '↑' : ''}`, item: findItem(/PaCO2/) }; })() : null);
          if (paco2 && paco2.flag === 'high') { const co2 = N('co2', 'pathophysiology', 'CO2の貯留（換気の不足）', { source: 'knowledge' }); E(obst, co2, 'causes', { evidence: '息を吐ききれずCO2が出ていかない' }); E(labNode(paco2), co2, 'supports', { evidence: 'CO2がたまっている' }); }
        }

        const sterItem = findItem(/ステロイド|プレドニ|メチルプレド|ソル・?メドロール|デキサメタゾン/);
        if (sterItem) {
          const st = N('steroid', 'treatment', `ステロイド${(String(sterItem.text).match(/プレドニゾロン\s*\d+\s*mg|メチルプレドニゾロン\s*\d+\s*mg/) || [''])[0] ? `（${String(sterItem.text).match(/プレドニゾロン\s*\d+\s*mg|メチルプレドニゾロン\s*\d+\s*mg/)[0]}）` : ''}`, { items: [sterItem] });
          E(st, lung, 'treats', { evidence: '気道の炎症を抑える' });
          const g2 = lab('血糖') || lab('BS');
          if (g2 && (g2.flag === 'high' || Number(String(g2.value).replace(/[^\d.]/g, '')) >= 140)) {
            if (!/↑$/.test(g2.text)) g2.text += '↑';
            const hg = N('hyperglycemia', 'pathophysiology', 'ステロイドの副作用による高血糖（インスリンの効きが悪くなる）', { source: 'knowledge' });
            E(st, hg, 'causes', { evidence: '糖を作る働きが強まる' });
            E(labNode(g2), hg, 'supports');

            const gv = N('glu_var', 'future_risk', '血糖値の変動（高血糖・低血糖）が起こる可能性', { source: 'knowledge', observed: false });
            E(hg, gv, 'predicts', { predicted: true, evidence: '治療・食事量・薬の量の変化で血糖が上下する' });
            E(gv, N('p_glu', 'nursing_problem', '不安定な血糖値のリスク状態', { cat: 'skin' }), 'results_in', { predicted: true });
          }
        }
        const abx = drugs.find(d => /抗菌|抗生|ペニシリン|セフェム|セファロ|カルバペネム|マクロライド|キノロン|β-?ラクタム/.test(d.cls));
        const abxItem = abx ? null : findItem(/抗菌薬|抗生剤|抗生物質/);
        if ((abx || abxItem) && disease) E(N('abx', 'treatment', abx ? `抗菌薬（${abx.name}）` : '抗菌薬', { items: [abxItem] }), disease, 'treats', { evidence: '原因の細菌に対して' });
        const sputItem = findLast(/ラ音|水泡音|副雑音|喘鳴/) || findLast(/痰|吸引/);
        if (sputItem) {
          const sp = N('lung_sputum', 'symptom', short(sputItem, 36), { items: [sputItem] });

          const retain = N('airway_retain', 'pathophysiology', '痰を出しきれず気道に分泌物がたまる', { source: 'knowledge' });
          E(lung, retain, 'causes', { evidence: '分泌物が増え、咳で出す力が追いつかない' });
          E(retain, sp, 'causes', { evidence: 'たまった分泌物の音・所見' });
          const suc = findItem(/吸引/);
          if (suc) E(N('suction', 'treatment', '吸引', { items: [suc] }), retain, 'treats', { evidence: '自力で出せない痰に対して' });
          E(sp, N('p_airway', 'nursing_problem', '非効果的気道浄化', { cat: 'resp' }), 'results_in');
        }
        const rr = lab('呼吸数');
        const dysS = items.find(i => i.type === 's' && /苦し|息/.test(i.text) && !rmIsFamilySpeech(i.text));
        if ((spo2 && spo2.flag === 'low') || (rr && rr.flag === 'high') || dysS) {
          const hyp = N('lung_hyp', 'pathophysiology', '肺胞でのガス交換の低下（酸素化の低下）', { source: 'knowledge' });
          E(lung, hyp, 'causes', { evidence: '炎症で肺胞に空気が入りにくい' });
          if (nodes.has('copd_obst')) E(nodes.get('copd_obst'), hyp, 'causes', { evidence: '古い空気が肺に残る' });
          if (nodes.has('co2')) E(nodes.get('co2'), nodes.get('p_gas') || N('p_gas', 'nursing_problem', 'ガス交換障害', { cat: 'resp' }), 'results_in');
          if (spo2) E(labNode(spo2, 'lab_spo2'), hyp, 'supports', { evidence: '酸素化を示す' });
          if (rr && rr.flag) E(labNode(rr), hyp, 'supports', { evidence: '呼吸数で補っている' });
          if (o2Item) E(N('o2', 'treatment', o2Label(), { items: [o2Item] }), hyp, 'treats', { evidence: '酸素化の維持' });

          const gasOk = (spo2 && spo2.flag === 'low' && (dysS || o2Item)) || nodes.has('co2');
          const pg = gasOk ? N('p_gas', 'nursing_problem', 'ガス交換障害', { cat: 'resp' }) : N('p_pattern', 'nursing_problem', '非効果的呼吸パターン', { cat: 'resp' });
          E(hyp, pg, 'results_in');

          if (dysS) { const ds = N('dys_s', 'symptom', `S：${short(dysS, 24)}`, { items: [dysS] }); E(hyp, ds, 'causes', { evidence: '酸素が足りず息苦しい' }); E(ds, pg, 'results_in'); }
        }
      }

      const notDx = i => !(disease && disease.itemIds.includes(i.id)) && !(i.fieldLabel && /診断|病名/.test(i.fieldLabel));
      const swallowItem = findLast(/むせ|嚥下(?:障害|機能の?低下|困難)/, notDx) || findLast(/誤嚥/, notDx);
      if (swallowItem) {
        const sw = N('swallow', 'pathophysiology', '嚥下反射・咳反射の低下', { source: 'knowledge' });

        const swSign = /むせ|湿性嗄声|飲み込(?:み|め)(?:にく|づら|ない)|嚥下困難|口に溜め|食物残留/.test(String(swallowItem.text));
        const swNode = N('swallow_sign', swSign ? 'symptom' : 'patient_fact', short(swallowItem, 36), { items: [swallowItem] });
        if (swSign) E(sw, swNode, 'causes', { evidence: '飲み込む力・咳の反射が弱い' });
        else E(swNode, sw, 'supports', { evidence: '誤嚥の記録' });
        const histNeuro = findItem(/脳梗塞|脳出血|パーキンソン|認知症|ALS/, i => i !== swallowItem && !(disease && disease.itemIds.includes(i.id)));
        if (histNeuro) E(N('neuro_hist', 'patient_fact', short(histNeuro, 34), { items: [histNeuro] }), sw, 'contributes_to', { evidence: '脳・神経の病気で嚥下にかかわる神経・筋の働きが落ちる' });
        if (aging) E(aging, sw, 'contributes_to', { evidence: '加齢による嚥下機能の低下' });
        const oral = findItem(/口腔[^\n]{0,6}(?:乾燥|汚染|不良)|舌苔|口臭/);
        const asp = N('aspiration', 'future_risk', /肺炎/.test(dxLabel) ? '誤嚥（誤嚥性肺炎の再発）の可能性' : '誤嚥・誤嚥性肺炎の可能性', { source: 'knowledge', observed: false });
        E(sw, asp, 'predicts', { predicted: true, evidence: '食物・唾液が気道に入る' });
        if (oral) E(N('oral', 'symptom', short(oral, 30), { items: [oral] }), asp, 'contributes_to', { predicted: true, evidence: '口の中の細菌が増える' });
        if (smokeNow) E(smokeNow, asp, 'contributes_to', { evidence: '喫煙で気道の防御機能（線毛運動・咳嗽反射）が弱まり、誤嚥したものを排出しにくい（肺炎の背景要因。原因とは断定しない）' });
        if (disease && /肺炎/.test(dxLabel)) E(sw, disease, 'contributes_to', { evidence: '口腔内細菌を含む唾液・食物が気道へ入る' });
        if (swSign) {
          const pDys = N('p_dysphagia', 'nursing_problem', '嚥下障害', { cat: 'nutr' });
          E(swNode, pDys, 'results_in');
          E(asp, pDys, 'results_in', { predicted: true, evidence: 'このままだと誤嚥・肺炎を繰り返す' });
        } else E(asp, N('p_asp', 'nursing_problem', '誤嚥リスク状態', { cat: 'resp' }), 'results_in', { predicted: true });
      }

      const feverL = lab('体温');
      const fastItem = findItem(/絶食|禁食|摂取[^\n]{0,4}(?:不良|低下|少な)|飲水[^\n]{0,4}(?:少な|不足|低下)/);
      const dryItem = findItem(/口腔[^\n]{0,6}乾燥|皮膚[^\n]{0,4}乾燥|尿[^\n]{0,6}濃|ツルゴール|口渇/);
      const bun = lab('BUN'), na = lab('Na');
      if ((feverL && feverL.flag === 'high' || fastItem) && (dryItem || (bun && bun.flag === 'high') || (na && na.flag === 'high'))) {
        const loss = N('fluid_loss', 'pathophysiology', `${feverL && feverL.flag === 'high' ? '発熱による不感蒸泄の増加・' : ''}水分摂取の不足`, { source: 'knowledge' });
        if (feverL && feverL.flag === 'high') E(labNode(feverL), loss, 'contributes_to');
        if (fastItem) E(N('fast', 'symptom', short(fastItem, 30), { items: [fastItem] }), loss, 'contributes_to');
        const dry = dryItem ? N('dry', 'symptom', short(dryItem, 32), { items: [dryItem] }) : N('dry_lab', 'pathophysiology', '血液の濃縮', { source: 'knowledge' });
        E(loss, dry, 'causes');
        [bun, na].filter(l => l && l.flag === 'high').forEach(l => E(labNode(l), dry, 'supports', { evidence: '脱水で上がる' }));
        const ivItem = findItem(/輸液|補液|点滴(?!静注)/);
        if (ivItem) E(N('iv', 'treatment', '輸液', { items: [ivItem] }), loss, 'treats', { evidence: '水分・電解質の補充' });
        E(dry, N('p_dehyd', 'nursing_problem', '体液量不足（脱水）', { cat: 'circ' }), 'results_in');
      }

      if (/脳梗塞|脳塞栓|脳出血|脳卒中|くも膜下/.test(dxLabel)) {
        const brainLesion = N('brain_lesion', 'pathophysiology', /出血/.test(dxLabel) ? '脳の出血・圧迫による神経細胞の障害' : '脳の血流の途絶・神経細胞の障害', { source: 'knowledge' });
        if (disease) E(disease, brainLesion, 'causes');
        const para = findLast(/片麻痺|麻痺|MMT|筋力低下/, notDxS);
        const aph = findLast(/失語|構音障害|言葉が出|呂律/, notDxS);
        const sens = findLast(/感覚(?:鈍麻|障害|低下)|しびれ/, notDxS);
        if (nodes.has('swallow')) E(brainLesion, nodes.get('swallow'), 'causes', { evidence: '嚥下にかかわる神経の障害' });
        if (para) {
          const pn = N('paralysis', 'symptom', short(para, 34), { items: [para] });
          E(brainLesion, pn, 'causes', { evidence: '運動の神経の通り道の障害' });
          if (sens && sens !== para) E(brainLesion, N('sensory', 'symptom', short(sens, 26), { items: [sens] }), 'causes');
        }
        if (aph) {
          const an = N('aphasia', 'symptom', short(aph, 34), { items: [aph] });
          E(brainLesion, an, 'causes', { evidence: '言語中枢の障害' });
          E(an, N('p_comm', 'nursing_problem', '言語的コミュニケーション障害', { cat: 'comm' }), 'results_in');
        }
        const anticoag = drugs.find(d => /抗凝固|抗血栓|DOAC|ワルファリン|ヘパリン/.test(d.cls + d.name));
        if (anticoag) {
          const ac = N('anticoag', 'treatment', `抗凝固薬（${anticoag.name}）`);
          const clot = [...nodes.values()].find(n => /心房内の血栓/.test(n.label));
          E(ac, clot || disease, 'treats', { evidence: '血栓ができるのを防ぐ（再発予防）' });
          const bleed = N('bleed', 'future_risk', '出血（脳出血・消化管出血など）の可能性', { source: 'knowledge', observed: false });
          E(ac, bleed, 'predicts', { predicted: true, evidence: '血液が固まりにくくなる' });
          const inr = lab('PT-INR');
          if (inr) E(labNode(inr), bleed, 'supports', { predicted: true, evidence: '凝固の状態を示す' });
          E(bleed, N('p_bleed', 'nursing_problem', '出血リスク状態', { cat: 'circ' }), 'results_in', { predicted: true });
        }
        {
          // 脳梗塞の再発予防：抗凝固薬の飲み忘れ・中断は、血栓の再形成→再発のリスクにつながる
          const nonAdh = findItem(/(?:飲み忘れ|服薬(?:でき|を)?(?:て)?いな|内服(?:を)?(?:中断|中止|自己)|自己中断|薬を(?:やめ|止め))/, notDxS);
          const clotN = [...nodes.values()].find(n => /心房内の血栓/.test(n.label));
          if (nonAdh && clotN) {
            const nn = N('anticoag_nonadh', 'patient_fact', short(nonAdh, 40), { items: [nonAdh] });
            E(nn, clotN, 'contributes_to', { evidence: '抗凝固薬が効かない時間があると血栓ができやすい' });
            E(nn, N('p_selfmgmt', 'nursing_problem', '健康自己管理不良リスク状態', { cat: 'know' }), 'results_in', { predicted: true });
          }
          const clotR = [...nodes.values()].find(n => /心房内の血栓/.test(n.label));
          if (clotR && nodes.get('brain_lesion')) {
            E(N('recur', 'future_risk', '脳梗塞の再発・新たな脳血流の低下の可能性', { source: 'knowledge', observed: false }), N('p_perf', 'nursing_problem', '非効果的脳組織灌流リスク状態', { cat: 'circ' }), 'results_in', { predicted: true });
            E(clotR, nodes.get('recur'), 'predicts', { predicted: true, evidence: '血栓が再び脳の血管に詰まるおそれ' });
          }
        }
      }

      const glu = lab('血糖') || lab('BS'), a1c = lab('HbA1c');
      if (dmItem0 && ((glu && glu.flag === 'high') || (a1c && a1c.flag === 'high'))) {
        const hg = N('hyperglycemia', 'pathophysiology', 'インスリン作用の不足による高血糖', { source: 'knowledge' });
        if (surgery && surgeryDone && invasion) E(invasion, hg, 'contributes_to', { evidence: '手術のストレスで血糖が上がる' });

        E(disease && /診断|病名/.test(dmItem0.fieldLabel || '') ? disease : N('dm', 'patient_fact', short(dmItem0, 30), { items: [dmItem0] }), hg, 'causes');
        [glu, a1c].filter(l => l && l.flag === 'high').forEach(l => E(labNode(l), hg, 'supports'));
        const ketItem = findItem(/尿中ケトン|ケトン体|ケトアシドーシス|DKA/, notHist);
        if (ketItem && glu && glu.flag === 'high') {
          const kn = N('dm_ketone', 'symptom', short(ketItem, 40, /ケトン|アシドーシス/), { items: [ketItem], max: 40 });
          E(hg, kn, 'causes', { evidence: '糖が細胞に使えず、脂肪の分解が進んでケトン体ができる' });
          const followUp = items.some(i => /退院後|外来(?:受診|にて)/.test(String(i.text || '')));
          const dka = N('dm_dka', 'pathophysiology', followUp ? '（経過）血液が酸性に傾き（ケトアシドーシス）、脱水になった' : '血液が酸性に傾く（ケトアシドーシス）・浸透圧利尿で脱水になる', { source: 'knowledge' });
          E(kn, dka, 'causes', { evidence: 'ケトン体は酸性で、高血糖による尿量増加で水分も失われる' });
          const rr = findItem(/呼吸\s*\d{2}\s*\/分|多呼吸|深く速い呼吸/, notHist);
          if (rr) E(N('dm_resp', 'symptom', short(rr, 30, /呼吸/), { items: [rr], max: 30 }), dka, 'supports', { evidence: '酸を吐き出そうとして呼吸が増える（根拠）' });
          const drip = findItem(/持続点滴|インスリン[^\n]{0,6}点滴/, notHist);
          if (drip) E(N('dm_drip', 'treatment', 'インスリン持続点滴', { items: [drip], max: 30 }), hg, 'treats', { evidence: '血糖を下げ、ケトン体の産生を止める' });
          // After a documented post-discharge follow-up the ketoacidosis is a resolved event: keep it in the course, but do not carry its dehydration risk forward as a current problem.
          if (!items.some(i => /退院後|外来(?:受診|にて)/.test(String(i.text || '')))) E(dka, N('p_fluid', 'nursing_problem', '体液量不足リスク状態（脱水）', { cat: 'circ' }), 'results_in', { predicted: true });
        }
        // Self-management gap: the procedure can be done, but responding to the result / rotating injection sites is not yet reliable.
        const noActItem = findItem(/補食をとろうとしない|(?:低血糖|測定値)[^\n]{0,24}補食[^\n]{0,10}(?:とろうとしない|しない)/, notHist);
        const siteItem = findItem(/注射部位[^\n]{0,24}(?:同じ|ほぼ同じ|偏)/, notHist);
        if (noActItem || siteItem) {
          const jstate = N('dm_judge', 'pathophysiology', '測定や注射の手技はできても、結果に応じて補食・報告を自分で判断し、注射部位を変える習慣は、まだ身についていない', { source: 'knowledge' });
          const skillOk = findItem(/(?:正確に行え|ひとりで[^\n]{0,10}行え)るようになった/, notHist);
          if (skillOk) E(N('dm_skill_ok', 'patient_fact', short(skillOk, 40, /正確|ひとりで/), { items: [skillOk], max: 40 }), jstate, 'supports', { evidence: '手技ができることと、結果に応じた判断ができることは別の力（根拠）' });
          if (noActItem) E(N('dm_noact', 'symptom', short(noActItem, 50, /補食|低血糖/), { items: [noActItem], max: 50 }), jstate, 'causes', { noBridge: true });
          if (siteItem) E(N('dm_site', 'symptom', short(siteItem, 40, /注射部位/), { items: [siteItem], max: 40 }), jstate, 'causes', { noBridge: true });
          const gvN2 = nodes.get('glu_var');
          if (gvN2 && noActItem) E(jstate, gvN2, 'contributes_to', { predicted: true, evidence: '低い値のまま対応が遅れると、低血糖が続くおそれがある' });
          E(jstate, N('p_mgmt2', 'nursing_problem', '非効果的健康自主管理（低血糖時の対応・注射部位の管理）', { cat: 'mgmt' }), 'results_in', { noBridge: true });
        }
        const gv = N('glu_var', 'future_risk', '血糖値の変動（高血糖・低血糖）が起こる可能性', { source: 'knowledge', observed: false });
        E(hg, gv, 'predicts', { predicted: true, evidence: '手術の侵襲・食事量・インスリンの量の変化で血糖が上下する' });
        // The ketoacidosis episode stays in the course (history explains the present) and is tied to the ongoing glucose risk, never dropped from the map.
        if (nodes.get('dm_dka')) E(nodes.get('dm_dka'), gv, 'predicts', { predicted: true, evidence: '一度ケトアシドーシスに至った経過があり、血糖の管理が崩れると再び起こりうる（過去の出来事）' });
        E(gv, N('p_glu', 'nursing_problem', '不安定な血糖値のリスク状態', { cat: 'skin' }), 'results_in', { predicted: true });
      }

      if (disease && /糖尿病/.test(dxLabel)) {
        const hgN = nodes.get('hyperglycemia');
        const notTx = i => notDxS(i) && !/^治療/.test(String(i.text)) && !(i.fieldLabel && /治療/.test(i.fieldLabel));
        const ulcer = findItem(/潰瘍|壊疽|足(?:底|趾)[^\n]{0,8}(?:びらん)/, notTx);
        const neuro = findItem(/モノフィラメント|感覚[^\n]{0,8}(?:鈍|低下)|足趾の感覚|しびれ/, notDxS);
        if (ulcer) {
          const un = N('dm_ulcer', 'symptom', short(ulcer, 40, /潰瘍/), { items: [ulcer] });
          let from = hgN;
          if (neuro) {
            const nn = N('dm_neuro', 'symptom', short(neuro, 60, /モノフィラメント|感覚/).replace(/^\d{1,2}[:：]\d{2}\s*/, ''), { items: [neuro], max: 60 });
            if (hgN) E(hgN, nn, 'causes', { evidence: '高血糖が続くと末梢の神経・血管が傷む' });
            from = nn;
            const painless = findItem(/痛くない|痛みの訴えはなし|NRS\s*0/, i => notDxS(i) && i !== ulcer) || (/痛みの訴えはなし|NRS\s*0/.test(ulcer.text) ? ulcer : null);

            const unaware = N('dm_unaware', 'pathophysiology', '感覚の低下で痛みを感じにくく、傷の悪化の危険を認識できないまま処置せずに経過した', { source: 'knowledge' });
            E(nn, unaware, 'causes', { evidence: '足の感覚が鈍く、傷が痛みとして伝わらない' });
            if (painless && painless !== ulcer) {
              const pn = N('dm_painless', 'symptom', `S：${short(painless, 60, /痛くない|痛み/)}`, { items: [painless], max: 60 });
              E(pn, unaware, 'supports', { evidence: '本人の言葉（根拠）' });
            }
            E(unaware, un, 'contributes_to', { evidence: '気づかず放置して悪化した' });
            const shoe = findItem(/革靴|靴[^\n]{0,6}(?:合わ|きつ|硬)|素足/);
            if (shoe) E(N('dm_shoe', 'patient_fact', short(shoe, 30, /靴/), { items: [shoe] }), un, 'contributes_to', { evidence: '足への圧迫・摩擦' });
          } else if (hgN) E(hgN, un, 'contributes_to', { evidence: '高血糖で傷が治りにくい' });
          const unload = findItem(/免荷|荷重制限/);
          if (unload) E(N('dm_unload', 'treatment', '足への荷重制限（免荷）', { items: [unload] }), un, 'treats', { evidence: '潰瘍への圧迫を減らす' });
          E(un, N('p_skin', 'nursing_problem', '皮膚組織統合性障害（糖尿病性足潰瘍）', { cat: 'skin' }), 'results_in');

          const ir = N('dm_inf_risk', 'future_risk', '潰瘍部からの感染（蜂窩織炎・骨髄炎）の可能性', { source: 'knowledge', observed: false });
          E(un, ir, 'predicts', { predicted: true, evidence: '皮膚のバリアが壊れ、病原体が入りやすい' });
          if (hgN) {
            const imm = N('immune', 'pathophysiology', '免疫機能・創傷治癒の低下', { source: 'knowledge' });
            E(hgN, imm, 'contributes_to', { evidence: '高血糖による白血球機能の低下' });
            E(imm, ir, 'predicts', { predicted: true });
          }
          const pInf = N('p_inf', 'nursing_problem', '感染リスク状態', { cat: 'inf', note: '潰瘍＋炎症所見＋高血糖で、感染が悪化しやすく最優先', evidence: '潰瘍（皮膚のバリアが壊れている）・WBC/CRPの上昇・高血糖が重なり、感染すると重症化しやすいため優先度1' });
          E(ir, pInf, 'results_in', { predicted: true });
          const wbcL = lab('WBC'), crpL = lab('CRP');
          if ((wbcL && wbcL.flag === 'high') || (crpL && crpL.flag === 'high')) {
            const inf = N('inflam', 'pathophysiology', '現在の炎症所見（感染かどうかは未確定。観察が必要）', { source: 'knowledge' });
            [wbcL, crpL].filter(l => l && l.flag === 'high').forEach(l => E(labNode(l), inf, 'supports', { evidence: '炎症反応を示す（これだけで感染とは言えない）' }));
            E(inf, pInf, 'supports', { evidence: '感染の徴候がないかを見るデータ（危険因子ではない）', predicted: true });
          }
        }

        const hypo = findItem(/ふらふら|手が震え|冷や?汗/, i => notHist(i) && /(?:低血糖|(?<!\d)[3-6]\d\s*mg\/dL)/.test(i.text)) || findItem(/低血糖|血糖[^\n]{0,10}(?<!\d)(?:[3-6]\d)\s*mg\/dL|手が震え|冷や?汗|ふらふら/, notHist);
        if (hypo && /低血糖|(?<!\d)(?:[3-6]\d)\s*mg\/dL/.test(hypo.text)) {
          const bgm = hypo.text.match(/(?<!\d)([3-6]\d)\s*mg\/dL/);
          const hn = N('hypo', 'symptom', `低血糖の症状${bgm ? `（血糖${bgm[1]}mg/dL）` : ''}：${/震え/.test(hypo.text) ? 'ふらふら・手の震え' : short(hypo, 30, /低血糖|ふらふら|mg\/dL/)}`, { items: [hypo] });
          const ins = items.find(i => /インスリン/.test(i.text) && i.fieldLabel && /治療/.test(i.fieldLabel));
          if (ins) E(N('insulin', 'treatment', 'インスリン強化療法', { items: [ins] }), hn, 'contributes_to', { evidence: '食事量・活動量とのずれで効きすぎる' });

          let recheckNode = null;
          const dex = findItem(/ブドウ糖/, notHist);
          if (dex) {
            const dn = N('dextrose', 'treatment', 'ブドウ糖を摂取', { items: [dex] });
            E(dn, hn, 'treats', { evidence: '低血糖への補正' });
            const rc = String(dex.text).normalize('NFKC').match(/再測定\s*(\d{2,3})\s*mg\/dL/);
            if (rc) { const rn = N('hypo_recheck', 'symptom', `15分後の再測定 血糖${rc[1]}mg/dL`, { max: 40 }); E(dn, rn, 'results_in', { evidence: '補正後の血糖値' }); recheckNode = rn; }
          }
          const gvN = nodes.get('glu_var');
          if (recheckNode && gvN) E(recheckNode, gvN, 'supports', { predicted: true, evidence: '補正で戻ったあとも、血糖は変動しうる（症状が消えたかは記録なし）' });
          if (gvN) E(hn, gvN, 'predicts', { predicted: true, evidence: '退院後も起こる可能性がある' });
          else E(hn, N('p_glu', 'nursing_problem', '不安定な血糖値のリスク状態', { cat: 'skin' }), 'results_in', { predicted: true });
        }

        const stopItem = findItem(/自己中断|通院[^\n]{0,6}(?:中断|やめ)|内服[^\n]{0,6}不規則|飲み忘れ/);
        const lifeItem = findItem(/外食|菓子パン|21時以降/, notHist) || findItem(/外食|菓子パン|21時以降/);
        const drinkItem = findItem(/飲酒は|飲酒[^\n]{0,6}週|ビール/);
        const skillItem = findItem(/単位[^\n]{0,8}間違|覚えることが多|頭に入らない|手技[^\n]{0,8}(?:間違|できない)/, notHist);
        const careless = findItem(/面倒|やめられない|続けられ/, notHist);
        const mg = [stopItem, lifeItem, drinkItem, skillItem].filter(Boolean);
        if (mg.length >= 2) {

          const pm = N('p_mgmt', 'nursing_problem', '非効果的健康自主管理（食事療法・インスリン・受診の継続）', { cat: 'mgmt' });

          const state = N('dm_selfcare', 'pathophysiology', '通院・内服・インスリン手技を、自分で続ける力がまだ十分でない', { source: 'knowledge' });
          if (stopItem) {
            const sn = N('dm_stop', 'patient_fact', '通院を自己中断・内服が不規則だった', { items: [stopItem], max: 60 });
            if (hgN) E(sn, hgN, 'contributes_to', { evidence: '治療が途切れた' });
            E(sn, state, 'causes', { noBridge: true });
          }
          if (skillItem) E(N('dm_skill', 'symptom', short(skillItem, 60, /単位|覚える|頭に入/), { items: [skillItem], max: 60 }), state, 'causes', { noBridge: true });
          const lifeItems = [lifeItem, drinkItem].filter(Boolean);
          if (lifeItems.length) E(N('dm_life', 'patient_fact', [lifeItem && '外食・菓子パン中心、夕食は21時以降', drinkItem && '飲酒は週3回'].filter(Boolean).join('。'), { items: lifeItems, max: 60 }), state, 'contributes_to', { noBridge: true, evidence: '食事の時間・内容や飲酒の習慣（記録の生活歴）も、血糖の管理に影響する' });
          E(state, pm, 'results_in', { noBridge: true });
        }

        const famItems = items.filter(i => i.type === 's' && rmIsFamilySpeech(i.text) && /食事|お酒|飲酒|注射|どうすれば|わからない|自信/.test(i.text));
        if (famItems.length) {
          const fstate = N('fam_state', 'pathophysiology', '家族が、食事づくり・飲酒への対応・仕事復帰後の支え方を、具体的にまだ知らない', { source: 'knowledge' });
          const pf = N('p_family', 'nursing_problem', '家族の知識不足（食事の準備・飲酒への対応）', { cat: 'anx' });

          const quotes = [];
          famItems.forEach(i => String(i.text).normalize('NFKC').replace(/「([^」]{4,80})」/g, (m, q) => { if (!quotes.some(x => x.q === q)) quotes.push({ q, i }); }));
          (quotes.length ? quotes.slice(0, 3) : [{ q: null, i: famItems[0] }]).forEach((x, k) => {
            const firstOfItem = quotes.findIndex(y => y.i === x.i) === k;
            const fw = N(`fam_words${k}`, 'symptom', `妻の言葉：「${x.q || short(x.i, 50)}」`.replace(/「「/, '「').replace(/」」/, '」'), { items: firstOfItem ? [x.i] : [], max: 64 });
            E(fw, fstate, 'causes', { noBridge: true });
          });
          E(fstate, pf, 'results_in', { noBridge: true });
        }
      }

      if (diuretic) {
        const du = N('diuretic', 'treatment', `利尿薬（${diuretic.name}）`);
        if (disease && !edges.some(e => e.source === du.id)) E(du, disease, 'treats');

        const k = lab('K');
        const kLow = !!(k && k.flag === 'low');

        const dehydFactor = findItem(/摂取[^\n]{0,4}[0-4]割|[0-4]割(?:摂取|程度)|食欲(?:不振|低下|がない)|水分[^\n]{0,6}(?:とれ|摂れ|不足|少)|下痢|38\.?\d?\s*°?C|発熱|尿量[^\n]{0,12}(?:\d{4}|多|増)/, i => notHist(i));
        if (dehydFactor) {
          const dehyd = N('dehyd', 'future_risk', '過剰な利尿による脱水の可能性', { source: 'knowledge', observed: false });
          E(du, dehyd, 'predicts', { predicted: true, evidence: '尿量の増加による' });
          E(dehyd, N('p_dehyd', 'nursing_problem', '体液量不足リスク状態（利尿薬による過剰な利尿）', { cat: 'circ' }), 'results_in', { predicted: true });
        }
        if (kLow) {
          const hk = N('hypok', 'pathophysiology', '低カリウム血症（カリウムが尿に出る）', { source: 'knowledge' });
          E(du, hk, 'causes', { evidence: 'カリウムが尿に出る' });
          E(labNode(k), hk, 'supports', { evidence: '低K血症を示す' });
          E(hk, N('hypok_eff', 'future_risk', '脱力・ふらつき・不整脈の可能性', { source: 'knowledge', observed: false }), 'predicts', { predicted: true, evidence: '筋肉・心臓の働きに影響する' });
        } else if (k && k.flag && nodes.has('dehyd')) E(labNode(k), nodes.get('dehyd'), 'supports', { predicted: true });
      }

      // A temporary IV line (持続点滴 / ルート確保) belongs to the hospital phase: once the record documents discharge or
      // post-discharge follow-up, it is not evidence of a current line-related infection risk.
      const dischargedInRecord = /退院(?!予定|の目安|準備|前|指導|調整|後の)|退院後|外来(?:通院|診療|にて|受診)|通院(?:を継続|中)/.test(items.map(i => i.text).join('\n'));
      const lineItem = findItem(/ドレーン|カテーテル|膀胱留置|バルーン|中心静脈|(?<![A-Za-z])CV(?![A-Za-z])|PICC|ルート確保|持続点滴/, i => !(dischargedInRecord && /持続点滴|ルート確保/.test(i.text) && !/ドレーン|カテーテル|膀胱留置|バルーン|中心静脈|(?<![A-Za-z])CV(?![A-Za-z])|PICC/.test(i.text)));
      const dmItem = findItem(/糖尿病|DM\b/);
      const wbc = lab('WBC'), crp = lab('CRP');
      if ((surgery && surgeryDone) || lineItem) {

        const abdominal = surgery && /胃|腸|腹腔|肝|胆|膵|脾|虫垂|ヘルニア/.test(surgery.label + dxLabel);
        const urinary = !!lineItem && /膀胱|尿道|バルーン/.test(lineItem.text);
        const ln = (lineItem && nodes.get('dm_drip') && /持続点滴/.test(lineItem.text) && !/ドレーン|カテーテル|(?<![A-Za-z])CV(?![A-Za-z])|PICC/.test(lineItem.text)) ? nodes.get('dm_drip') : lineItem ? N('lines', 'treatment', short(lineItem, 30, /ライン|ドレーン|カテーテル|(?<![A-Za-z])CV(?![A-Za-z])|PICC|ルート|点滴|チューブ|管/), { items: [lineItem] }) : null;
        if (ln && surgery && !edges.some(e => e.target === ln.id)) E(surgery, ln, 'results_in');
        const risks = [];
        let barrier = null;
        if ((surgery && surgeryDone) || (ln && !urinary)) {
          barrier = N('barrier', 'pathophysiology', surgery && surgeryDone ? '創部：皮膚・粘膜のバリア機能の低下' : '皮膚・粘膜のバリア機能の低下（侵襲的な処置）', { source: 'knowledge' });
          if (invasion) E(invasion, barrier, 'causes', { evidence: '創部ができる' });
          if (ln && !urinary) E(ln, barrier, 'causes', { evidence: '体の中へ管が入っている' });
          const r = N('inf_risk', 'future_risk', surgery && surgeryDone ? `創部感染${abdominal ? '・腹腔内感染' : ''}の可能性` : 'カテーテル関連感染の可能性', { source: 'knowledge', observed: false });
          E(barrier, r, 'predicts', { predicted: true, evidence: '病原体が入りやすい' });
          risks.push(r);
        }
        if (ln && urinary) {
          const up = N('uti_path', 'pathophysiology', '管を伝って尿道から細菌が膀胱へ入りやすい', { source: 'knowledge' });
          E(ln, up, 'causes', { evidence: '膀胱留置カテーテルは尿路感染のいちばん多い原因' });
          const r = N('inf_uti', 'future_risk', '尿路感染の可能性', { source: 'knowledge', observed: false });
          E(up, r, 'predicts', { predicted: true });
          risks.push(r);
        }
        const infRisk = risks[0];
        if (dmItem) {
          const dm = N('dm', 'patient_fact', short(dmItem, 30), { items: [dmItem] });
          const imm = N('immune', 'pathophysiology', '免疫機能・創傷治癒の低下', { source: 'knowledge' });
          E(nodes.get('hyperglycemia') || dm, imm, 'contributes_to', { evidence: '高血糖による白血球機能の低下' });
          risks.forEach(r => E(imm, r, 'predicts', { predicted: true }));
        }
        if ((wbc && wbc.flag === 'high') || (crp && crp.flag === 'high')) {
          const inf = N('inflam', 'pathophysiology', surgery ? '手術侵襲による炎症反応（感染との見分けが必要）' : '炎症反応の上昇（原因の確認が必要）', { source: 'knowledge' });
          if (invasion) E(invasion, inf, 'causes', { evidence: '術後は手術侵襲でも炎症反応が上がる' });
          [wbc, crp, lab('体温')].filter(l => l && l.flag === 'high').forEach(l => E(labNode(l), inf, 'supports', { evidence: '炎症反応を示す（これだけで感染とは言えない）' }));
        }
        const pInf = N('p_inf', 'nursing_problem', '感染リスク状態', { cat: 'inf' });
        risks.forEach(r => E(r, pInf, 'results_in', { predicted: true }));

        if (nodes.has('inflam')) E(nodes.get('inflam'), pInf, 'supports', { evidence: '感染の徴候がないかを見るデータ（危険因子ではない）', predicted: true });
      }

      if (disease && /脊髄損傷|頸髄損傷|胸髄損傷|脊損|頸損/.test(dxLabel)) {
        const cervical = /頸髄|頸損|C[1-8]/.test(dxLabel);

        const sciPara = findLast(/麻痺|MMT|筋力低下|感覚(?:障害|低下|脱失)/, notDxS);
        if (sciPara && !nodes.has('paralysis')) {
          const pn = N('paralysis', 'symptom', short(sciPara, 34, /麻痺|MMT|筋力|感覚/).replace(/^\d{1,2}\/\d{1,2}\s*/, ''), { items: [sciPara] });
          E(disease, pn, 'causes', { evidence: '損傷した高さより下の神経の命令が届かない' });
        }
        if (cervical && nodes.has('sputum')) {
          const rm = N('sci_resp', 'pathophysiology', '呼吸筋（肋間筋・腹筋）の麻痺で咳が弱い', { source: 'knowledge' });
          E(disease, rm, 'causes', { evidence: '頸髄の損傷で、呼吸を助ける筋肉が動かない' });
          E(rm, nodes.get('sputum'), 'causes', { evidence: '強い咳ができず、痰を出しにくい', predicted: !sputumActual });
        }
        const ln = nodes.get('lines');
        if (ln && /膀胱|尿道|バルーン/.test(ln.label)) {
          const nb = N('sci_bladder', 'pathophysiology', '神経因性膀胱（自分で尿を出せない）', { source: 'knowledge' });
          E(disease, nb, 'causes', { evidence: '脊髄の損傷で、排尿の神経の命令が届かない' });
          E(ln, nb, 'treats', { evidence: '自分で出せない尿を管で出す' });
        }
      }

      if (pain && painItem) E(pain, N('p_pain', 'nursing_problem', pain.siteConfirmed ? '急性疼痛（手術創部の侵襲）' : '急性疼痛（手術侵襲に関連）', { cat: 'pain' }), 'results_in');

      const abdOp = surgery && surgeryDone && /胃|腸|結腸|直腸|腹腔|肝|胆|膵|脾|虫垂|ヘルニア|子宮|卵巣/.test(surgery.label + dxLabel);
      // v.278: ileus findings are read from the post-operative record only (a pre-operative 「胃のむかつき」 is not a sign of ileus), and nausea/vomiting alone is a weak sign (opioids and anaesthesia cause it too).
      const ileusPost = i => notHist(i) && !/術前|手術前|入院前|入院時|受け持ち前/.test(`${i.timestamp || ''}${String(i.text).slice(0, 12)}`);
      const ileusStrong = abdOp && findItem(/排ガス(?:なし|が無い|がない)|腸蠕動[^\n]{0,4}(?:弱|低下|減弱|聴取できず)|腹部膨満|イレウス|反復する嘔吐|嘔吐を繰り返|嘔吐が(?:続|持続)/, ileusPost);
      const ileusWeak = abdOp && !ileusStrong && findItem(/嘔吐|悪心|嘔気/, ileusPost);
      const ileusItem = ileusStrong || null;
      const gutOpIleus = abdOp && /胃|食道|腸|結腸|直腸|空腸/.test(surgery.label + dxLabel) && /切除|全摘|吻合|再建|R-?Y|RY|ルーワイ/.test(surgery.label + all);
      const opiItem = findItem(/オピオイド|フェンタニル|モルヒネ|オキシコドン/);
      if (abdOp) {
        // v.278: post-operative (paralytic) ileus — bowel handling and the inflammation of the abdominal cavity slow peristalsis (the main cause); anaesthesia, opioids, low potassium and bed rest add to it.
        // The findings (no flatus, distension, vomiting) are what the slowed bowel looks like (manifests_as), not its cause. A blockage by adhesion/anastomotic oedema is a separate mechanical route.
        const il = N('ileus_path', 'pathophysiology', '腸の動き（蠕動運動）の低下', { source: 'knowledge', observed: !!ileusItem });
        const handling = N('bowel_handling', 'pathophysiology', '腸管の手術操作・腹腔内の炎症（交感神経の緊張）', { source: 'knowledge' });
        E(invasion || surgery, handling, 'causes', { evidence: '腹部の手術で腸を触る・切る・つなぐと、腸管と腹腔内に炎症が起こる' });
        E(handling, il, 'causes', { evidence: '腸管の炎症と交感神経の緊張で、腸の動きが止まる（術後の麻痺性イレウスのいちばんの原因）', predicted: !ileusItem });
        const hypokN = nodes.get('hypok');
        if (hypokN && hypokN.observed !== false) E(hypokN, il, 'contributes_to', { evidence: 'カリウムが低いと腸の動きが弱まる' });

        if (nodes.has('anes')) E(nodes.get('anes'), il, 'contributes_to', { evidence: '麻酔薬で腸の動きが一時的に止まる', predicted: !ileusItem });
        const anaN = nodes.get('analgesia');
        if (!opiItem && anaN && /PCA|硬膜外|オピオイド|麻薬/.test(anaN.label)) E(anaN, il, 'contributes_to', { evidence: '鎮痛薬にオピオイドを含むと腸の動きを抑える', predicted: true });
        if (opiItem && pain && painItem) E(N('opioid', 'treatment', `オピオイド（${(String(opiItem.text).match(/フェンタニル|モルヒネ|オキシコドン/) || ['鎮痛薬'])[0]}）`, { items: [opiItem] }), pain, 'treats', { evidence: '痛みを和らげる' });
        if (opiItem) E(N('opioid', 'treatment', `オピオイド（${(String(opiItem.text).match(/フェンタニル|モルヒネ|オキシコドン/) || ['鎮痛薬'])[0]}）`, { items: [opiItem] }), il, 'contributes_to', { evidence: '副作用で腸の動きを抑える' });
        const ileusRisk = N('ileus_risk', 'future_risk', '術後イレウス（腸閉塞）の可能性', { source: 'knowledge', observed: false });

        if (ileusItem) {
          const sign = N('ileus_sign', 'symptom', short(ileusItem, 30, /排ガス|蠕動|膨満|イレウス|嘔吐|悪心|嘔気/), { items: [ileusItem] });
          E(il, sign, 'manifests_as', { evidence: '腸の動きが止まると、排ガスの停止・腹部膨満・嘔吐として現れる（観察所見）' });
          E(sign, ileusRisk, 'predicts', { predicted: true });
          const pGi = N('p_elim', 'nursing_problem', '消化管運動機能障害（術後の腸蠕動の低下）', { cat: 'elim' });
          E(sign, pGi, 'results_in');
          E(ileusRisk, pGi, 'results_in', { predicted: true, evidence: '進むと術後イレウスになる' });
        } else {
          E(il, ileusRisk, 'predicts', { predicted: true });
          E(ileusRisk, N('p_elim', 'nursing_problem', '消化管運動機能障害リスク状態（術後イレウス）', { cat: 'elim' }), 'results_in', { predicted: true });
          if (ileusWeak) {
            const w = N('ileus_weak', 'symptom', short(ileusWeak, 30, /嘔吐|悪心|嘔気/), { items: [ileusWeak] });
            E(il, w, 'manifests_as', { certainty: 'possible', evidence: '悪心・嘔吐は腸の動きの低下でも起こるが、麻酔・オピオイドでも起こる（排ガス・腹部膨満・腸蠕動音とあわせて見る）' });
            E(w, ileusRisk, 'supports', { certainty: 'possible', evidence: '悪心・嘔吐だけではイレウスとは判断しない' });
          }
        }
        // mechanical route (only after a gut anastomosis/reconstruction): oedema, narrowing or adhesion block the passage.
        if (gutOpIleus) {
          const mech = N('ileus_mech', 'pathophysiology', '吻合部の浮腫・狭窄、腸管の癒着による通過障害の可能性', { source: 'knowledge' });
          E(invasion || surgery, mech, 'contributes_to', { evidence: '腸をつなぎ直した部位は、むくみや癒着で通りにくくなることがある' });
          E(mech, ileusRisk, 'predicts', { predicted: true, evidence: '通りにくくなると、腸の内容が先へ進まずイレウス（機械的）になる' });
        }
      }

      const albL = lab('Alb') || lab('TP');
      const weightItem = findItem(/体重[^\n]{0,12}(?:減少|減|kg減)|kg減少/);
      const intakeItem = findItem(/摂取[^\n]{0,4}(?<![0-9０-９])[0-4]割|(?<![0-9０-９])[0-4]割摂取|食事量[^\n]{0,6}(?:低下|減)|食欲(?:不振|低下|がない)|絶食|禁食/);
      let nutrSign = null;
      if (gastric && surgeryDone) {
        const loss = N('gastric_loss', 'pathophysiology', '胃の貯留機能の消失（胃切除後）', { source: 'knowledge' });
        E(surgery, loss, 'causes', { evidence: '胃を切除したため' });
        const once = N('intake_once', 'pathophysiology', '1回に食べられる量の低下・食事の急速な流入', { source: 'knowledge' });
        E(loss, once, 'causes');
        E(once, N('dumping', 'future_risk', 'ダンピング症候群の可能性', { source: 'knowledge', observed: false }), 'predicts', { predicted: true, evidence: '食べ物が急に小腸へ流れ込む' });
        const b12 = N('b12', 'future_risk', 'ビタミンB12の吸収障害 → 巨赤芽球性貧血の可能性', { source: 'knowledge', observed: false });
        E(loss, b12, 'predicts', { predicted: true, evidence: '内因子の分泌がなくなる' });
        nutrSign = once;
      }

      const fullIntake = /糖尿病/.test(dxLabel) && !weightItem && !intakeItem && findItem(/全量摂取|[7-9]割(?:を)?摂取|10割/);
      // A recorded loss of appetite/weight that is followed later by full meal intake is a resolved course, not a current problem.
      const recoveredItem = findItem(/全量摂取|[7-9]割(?:を)?摂取|10割(?:を)?摂取/);
      const lossItems = [weightItem, intakeItem].filter(Boolean);
      const intakeRecovered = !!recoveredItem && lossItems.length > 0 && !(albL && albL.flag === 'low') && lossItems.every(x => items.indexOf(recoveredItem) > items.indexOf(x));
      if (!fullIntake && !intakeRecovered && (weightItem || intakeItem)) { // Alb単独では低栄養の根拠にしない

        const low = (weightItem || intakeItem)
          ? N('undernutrition', 'symptom', [weightItem && short(weightItem, 20), intakeItem && short(intakeItem, 16)].filter(Boolean).join('・'), { items: [weightItem, intakeItem] })
          : N('undernutrition', 'pathophysiology', '食事摂取量の低下', { source: 'knowledge' });

        const albToProblem = !!albL;
        if (albL && !albToProblem) E(labNode(albL), low, 'supports', { evidence: '栄養状態を示す' });
        if (nutrSign) E(nutrSign, low, 'causes');
        else if (nodes.has('ileus_path') && nodes.get('ileus_path').observed !== false) E(nodes.get('ileus_path'), low, 'causes', { evidence: '食事を進められない' });
        else if (nodes.has('copd_work')) E(nodes.get('copd_work'), low, 'causes', { evidence: '食べると息切れし、呼吸でエネルギーを使う' });
        else if (intakeItem && /絶食|禁食/.test(intakeItem.text) && [...nodes.values()].some(n => /嚥下反射|嚥下機能|誤嚥/.test(n.label) && n.type !== 'nursing_problem' && n.type !== 'future_risk'))
          E([...nodes.values()].find(n => /嚥下反射|嚥下機能|誤嚥/.test(n.label) && n.type !== 'nursing_problem' && n.type !== 'future_risk'), low, 'contributes_to', { evidence: '誤嚥を防ぐため食事を止めている' });
        else if (disease) E(disease, low, 'contributes_to');
        const lowSalt = findItem(/塩分制限|減塩/);
        if (lowSalt && intakeItem && /味がしない|味が薄|おいしくない/.test(intakeItem.text)) E(N('lowsalt', 'treatment', '塩分制限食', { items: [lowSalt] }), low, 'contributes_to', { evidence: '味が薄く食欲が落ちる' });
        // v.265: an NPO order, a small weight change or one lab value alone does not establish "insufficient intake" — keep it as a risk state with its risk factors and the condition that would refute it.
        const wlm = weightItem ? String(weightItem.text).normalize('NFKC').match(/体重\s*(\d+(?:\.\d+)?)\s*kg[^\n]{0,20}?(\d+(?:\.\d+)?)\s*kg\s*減/) : null;
        const weightLossPct = wlm ? 100 * Number(wlm[2]) / (Number(wlm[1]) + Number(wlm[2])) : null;
        const intakeDirect = !!intakeItem && /摂取[^\n]{0,4}[0-4]割|[0-4]割摂取|食事量[^\n]{0,6}(?:低下|減)|食欲(?:不振|低下|がない)/.test(String(intakeItem.text).normalize('NFKC'));
        const nutrDirect = intakeDirect || (!!weightItem && (weightLossPct === null || weightLossPct >= 5));
        const nutrFactors = [gastric ? '胃切除後の貯留機能の消失' : '', intakeItem && /絶食|禁食/.test(intakeItem.text) ? '絶食' : '', wlm ? `体重${wlm[2]}kg減` : '', albL && albL.flag === 'low' ? `${albL.key || 'Alb'}低値` : ''].filter(Boolean);
        const pNutr = nutrDirect
          ? N('p_nutr', 'nursing_problem', gastric ? '栄養摂取量不足（消化吸収の変化に関連した低栄養状態）' : '栄養摂取量不足', { cat: 'nutr' })
          : N('p_nutr', 'nursing_problem', gastric ? '栄養摂取量不足リスク状態（胃切除後・術後絶食）' : '栄養摂取量不足リスク状態', { cat: 'nutr', evidence: rmRiskEvidence(nutrFactors, '食事摂取量・体重・栄養指標の推移で摂取量が保たれていれば、問題から外す') });
        E(low, pNutr, 'results_in', { noBridge: true });
        if (albToProblem) E(labNode(albL), pNutr, 'supports', { evidence: '栄養状態を示す客観データ' });
      } else if (nutrSign) E(nutrSign, N('p_nutr', 'nursing_problem', '栄養摂取量不足（消化吸収の変化に関連）', { cat: 'nutr' }), 'results_in', { predicted: true });

      const hb = lab('Hb');
      if (hb && hb.flag === 'low') {
        const anemia = N('anemia', 'pathophysiology', surgery && surgeryDone ? '術中・術後の出血による貧血（酸素運搬能の低下）' : '貧血（酸素運搬能の低下）', { source: 'knowledge' });
        E(labNode(hb), anemia, 'supports', { evidence: 'Hbの低下' });
        if (surgery && surgeryDone) E(invasion || surgery, anemia, 'contributes_to', { evidence: '手術中・後の出血' });
      }

      // v.265: post-operative bleeding / circulation — a risk is kept apart from an occurrence. Intra-operative blood loss, a thin
      // v.278: drain output and Hb are observations of the current state, not risk factors — the factors are the surgical invasion, the intra-operative loss and the anastomosis. Serosanguineous drain output or a Hb change alone make a risk; only a recorded bleeding finding makes it an actual problem.
      {
        const bleedRec = findItem(/出血量|術中出血|出血\s*\d+\s*(?:g|ml|mL)/);
        const drainBlood = findItem(/(?:ドレーン|排液)[^\n]{0,14}(?:血性|淡血性|血液)|(?:淡血性|血性)[^\n]{0,6}\d+\s*(?:ml|mL)/);
        const paleItem = findItem(/蒼白|顔色[^\n]{0,4}(?:不良|悪|やや)/, i => notHist(i));
        const bpItem = findItem(/帰室(?:時|後)[^\n]{0,20}(?:BP|血圧)|(?:BP|血圧)[^\n]{0,4}\d{2,3}\s*\/\s*\d{2,3}/, i => notHist(i) && !/受け持ち前|術前|手術前|入院時|入院前/.test(String(i.text)) && /帰室|術後|手術当日/.test(`${i.timestamp || ''}${i.text}`));
        const hbL = lab('Hb');
        if (surgery && surgeryDone && (bleedRec || drainBlood || hbL)) {
          const bleedActual = /術後出血(?:あり|を認め|と診断|が疑)|(?:創部|ドレーン排液|排液)[^\n]{0,10}(?:鮮血|出血が?(?:持続|増加|多い))|血性[^\n]{0,6}(?:増加|急に増え)/.test(all);
          const bp = N('bleed_path', 'pathophysiology', '手術創・吻合部・切離面からの出血（術後出血）の起こりやすさ', { source: 'knowledge' });
          E(invasion || surgery, bp, 'contributes_to', { evidence: '手術で血管・組織を切離・縫合した部位から術後に出血することがある' });
          const factors = [];
          if (bleedRec) { const n = N('bleed_rec', 'patient_fact', short(bleedRec, 34, /出血/), { items: [bleedRec] }); E(n, bp, 'supports', { evidence: '術中出血量は危険度を見る材料の一つ（出血量だけで術後出血とは判断しない）' }); factors.push('術中出血量'); }
          if (drainBlood) { const n = N('bleed_drain', 'symptom', short(drainBlood, 34, /血性|血/), { items: [drainBlood] }); E(n, bp, 'supports', { evidence: '排液の色（淡血性→鮮血性）と量の推移で見る（淡血性の少量は術直後にみられる）' }); }
          if (hbL) { E(labNode(hbL), bp, 'supports', { evidence: 'Hbの術前後の推移（同じ条件で比べる）' }); }
          if (paleItem) { const n = N('bleed_pale', 'symptom', short(paleItem, 30, /蒼白|顔色/), { items: [paleItem] }); E(n, bp, 'supports', { evidence: '循環の変化を見る所見の一つ（単独では判断しない）' }); }
          if (bpItem) { const n = N('bleed_bp', 'symptom', short(bpItem, 30, /BP|血圧|\d{2,3}\s*\/\s*\d{2,3}/), { items: [bpItem] }); E(n, bp, 'supports', { evidence: '血圧・脈拍は帰室時の値と比べて推移を見る' }); }
          const risk = N('bleed_risk', 'future_risk', '術後出血の可能性', { source: 'knowledge', observed: false });
          E(bp, risk, bleedActual ? 'causes' : 'predicts', { predicted: !bleedActual });
          const pB = bleedActual
            ? N('p_bleed', 'nursing_problem', '出血（術後出血）', { cat: 'circ' })
            : N('p_bleed', 'nursing_problem', '出血リスク状態（術後出血）', { cat: 'circ', evidence: rmRiskEvidence(['手術侵襲', ...factors, abdOpBleed(surgery, dxLabel) ? '腹腔内の吻合部（切離・縫合面）' : ''].filter(Boolean), '排液が淡血性のまま量が増えず、血圧・脈拍・Hbが安定して推移すれば、問題から外す') });
          E(risk, pB, 'results_in', { predicted: !bleedActual });
        }
      }

      const ddMatch = all.match(/D\s*-?\s*ダイマー\s*[:：]?\s*(\d+(?:\.\d+)?)/);
      const lowerLimbOp = surgery && /股関節|大腿|膝|下肢|人工骨頭|人工関節|骨盤|脊椎/.test(surgery.label + dxLabel);
      // v.272: venous thromboembolism is judged on its own risk factors (malignancy, abdominal/pelvic surgery, general anaesthesia, bed rest, obesity, age) — not on activity tolerance, and not excluded by a negative Homans sign.
      const vteStay = findLast(/(?:床上|ベッド上|絶対)安静|安静臥床/, i => notHist(i));
      const vteStocking = findItem(/弾性ストッキング|フットポンプ|間欠的空気圧迫|間歇的空気圧迫|IPC/, i => notHist(i) && !/採寸/.test(i.text) || /着用/.test(i.text));
      const vteCancer = disease && /がん|癌|悪性|肉腫|腫瘍/.test(dxLabel) ? disease : null;
      const vteGa = has(/全身麻酔|挿管|麻酔(?:からの|下での?)?覚醒|麻酔導入/);
      const vteObese = findItem(/肥満|BMI\s*[:：]?\s*(?:2[5-9]|[3-4]\d)/);
      const vteFactors = [
        abdOp && 'abd', vteCancer && 'cancer', vteGa && 'ga', vteStay && 'stay', vteObese && 'obese', (aging && elderly) && 'aging'
      ].filter(Boolean);
      const vteRisk = surgery && surgeryDone && (lowerLimbOp || vteFactors.length >= 2 || (ddMatch && Number(ddMatch[1]) >= 1));
      if (vteRisk || (ddMatch && Number(ddMatch[1]) >= 1)) {
        const stasis = N('stasis', 'pathophysiology', lowerLimbOp ? '安静・下肢の手術による静脈血のうっ滞・凝固能の亢進' : '術後の安静による静脈血のうっ滞・手術侵襲による凝固能の亢進', { source: 'knowledge' });
        if (vteObese) E(N('obese', 'patient_fact', (String(vteObese.text).match(/肥満(?:\s*[（(]BMI\s*[\d.]+[）)])?|BMI\s*[\d.]+/) || ['肥満'])[0], { items: [vteObese] }), stasis, 'contributes_to', { evidence: '肥満は血栓の危険因子' });
        if (invasion) E(invasion, stasis, 'contributes_to', { evidence: '手術侵襲で血液が固まりやすくなる' });
        if (vteCancer && surgeryDone) E(N('vte_cancer', 'patient_fact', `悪性腫瘍（${dxLabel}）`, { items: items.filter(i => (vteCancer.itemIds || []).includes(i.id)).slice(0, 1) }), stasis, 'contributes_to', { evidence: '悪性腫瘍は血液が固まりやすくなる危険因子' });
        if (vteStay) E(N('vte_stay', 'symptom', short(vteStay, 28, /安静|臥床/), { items: [vteStay] }), stasis, 'contributes_to', { evidence: '動かないと下肢の静脈血が滞る' });
        if (vteGa) E(nodes.get('anes') || N('anes', 'treatment', '全身麻酔・気管内挿管（手術時）', { source: 'knowledge' }), stasis, 'contributes_to', { evidence: '全身麻酔中・術後は筋肉が動かず静脈血が滞りやすい' });
        if (vteStocking) E(N('vte_stocking', 'treatment', short(vteStocking, 28, /弾性ストッキング|フットポンプ|圧迫/), { items: [vteStocking] }), stasis, 'treats', { evidence: '血流の停滞を防ぐ予防策（実施の有無・装着状況は別に確認する）' });
        const dvt = N('dvt', 'future_risk', '深部静脈血栓症・肺塞栓症の可能性', { source: 'knowledge', observed: false });
        E(stasis, dvt, 'predicts', { predicted: true, evidence: '血栓ができやすい' });
        const pDvt = N('p_dvt', 'nursing_problem', '静脈血栓塞栓症リスク状態（深部静脈血栓症・肺塞栓症）', { cat: 'circ', evidence: rmRiskEvidence(['悪性腫瘍', '腹部・骨盤の手術', '全身麻酔', '術後の床上安静'].filter((_, k) => [vteCancer, abdOp, vteGa, vteStay][k]), '悪性腫瘍・手術後の時期など危険因子が残る間は、離床できて下肢の腫脹・疼痛・呼吸困難などの所見がなくても問題から外さず、医師が予防策の終了を判断してから外す。ホーマンズ徴候が陰性でも血栓は否定しない') });
        E(dvt, pDvt, 'results_in', { predicted: true });
        const homans = findItem(/ホーマンズ|Homans/);
        if (homans && homans !== painItem) E(N('homans', 'symptom', short(homans, 28, /ホーマンズ|Homans/), { items: [homans] }), pDvt, 'supports', { evidence: 'ホーマンズ徴候の陰性だけでは血栓を除外しない（下肢の腫脹・疼痛・色調、呼吸の変化と合わせて見る）' });
        if (ddMatch) E(N('lab_dd', 'lab', `Dダイマー ${ddMatch[1]}μg/mL`, { items: [findItem(/ダイマー/)] }), pDvt, 'supports', { evidence: '血栓を疑うときに参考にする検査（危険因子ではない）' });
      }

      // v.272: anastomotic leak risk — a surgery that joins the digestive tract (stomach/oesophagus/intestine: anastomosis or reconstruction), with a drain placed to watch it.
      {
        const gutOp = surgery && surgeryDone && /胃|食道|腸|結腸|直腸|膵|胆管|空腸/.test(surgery.label + dxLabel) && /切除|全摘|吻合|再建|R-?Y|RY|ルーワイ/.test(surgery.label + all) && !/ストーマ造設のみ|人工肛門造設のみ|ハルトマン|試験開腹|バイパス術のみ/.test(surgery.label + all);
        const anastItem = gutOp && (/吻合|再建|R-?Y|RY|ルーワイ/.test(surgery.label) || findItem(/吻合|再建|R-?Y|RY|ルーワイ/, i => notHist(i)));
        if (gutOp) {
          const drainAn = findItem(/吻合部[^\n]{0,8}ドレーン|ドレーン[^\n]{0,8}吻合|横隔膜下ドレーン|膵[^\n]{0,4}ドレーン/);
          const leakPath = N('leak_path', 'pathophysiology', '吻合部の縫合線が離開し、消化液や腸内容が腹腔内へ漏れる（縫合不全）可能性', { source: 'knowledge' });
          E(surgery, leakPath, 'contributes_to', { evidence: '消化管をつなぎ直した部位は、治る途中で縫い目がゆるむことがある（術後数日に起こりやすい）' });
          if (drainAn) E(N('leak_drain', 'treatment', short(drainAn, 30, /ドレーン/), { items: [drainAn] }), leakPath, 'treats', { evidence: '漏れを早く見つけ、たまった液を外へ出すための管（排液の量・性状の変化を観察する）' });
          const leakRisk = N('leak_risk', 'future_risk', '縫合不全・腹腔内感染（腹膜炎）の可能性', { source: 'knowledge', observed: false });
          if (nodes.has('ileus_path')) E(leakRisk, nodes.get('ileus_path'), 'contributes_to', { predicted: true, certainty: 'possible', evidence: '縫合不全で腹膜炎になると、腹腔内の炎症で腸の動きがさらに止まる（起きた場合の二次的な経路）' });
          E(leakPath, leakRisk, 'predicts', { predicted: true });
          E(leakRisk, N('p_leak', 'nursing_problem', '縫合不全リスク状態（吻合部）', { cat: 'inf', evidence: rmRiskEvidence([anastItem ? '消化管の吻合・再建' : '消化管の切除（吻合の有無は記録で確認する）'].filter(Boolean), '術後の時期を過ぎても発熱・腹痛・排液の性状変化がなく、経口摂取が進んでいれば、問題から外す') }), 'results_in', { predicted: true });
        }
      }

      // v.272: fall risk at the start of getting out of bed — a candidate only when several of the patient's own factors are present (not added to every surgical patient).
      {
        const fallLines = nodes.get('lines');
        const fallDrugs = findItem(/硬膜外|PCA|オピオイド|フェンタニル|モルヒネ|レペタン|ブプレノルフィン|睡眠薬|眠剤|鎮静/);
        const fallStay = vteStay;
        const fallFactors = [
          fallDrugs && '麻酔・鎮痛薬の影響', fallLines && /ドレーン|カテーテル|膀胱|ライン/.test(fallLines.label + (lineItem ? lineItem.text : '')) && 'ライン・ドレーン類', fallStay && '術後の安静による下肢の筋力・循環の変化', nodes.get('anemia') && '貧血による起立時のふらつき', elderly && '高齢'
        ].filter(Boolean);
        if (surgery && surgeryDone && !nodes.has('p_fall') && fallFactors.length >= 3) {
          const fr = N('fall_risk', 'future_risk', '離床開始後の転倒・転落の可能性', { source: 'knowledge', observed: false });
          if (fallDrugs) E(N('fall_drug', 'medication', ((String(fallDrugs.text).normalize('NFKC').match(/硬膜外PCA|硬膜外|PCA|オピオイド|フェンタニル|モルヒネ|レペタン|ブプレノルフィン|睡眠薬|眠剤|鎮静/) || [])[0] || '鎮痛薬・鎮静薬'), { items: [fallDrugs] }), fr, 'contributes_to', { predicted: true, evidence: '眠気・ふらつきが出ることがある（実際の症状は離床時に確認する）' });
          if (fallStay) E(nodes.get('vte_stay') || N('fall_stay', 'symptom', short(fallStay, 28, /安静|臥床/), { items: [fallStay] }), fr, 'contributes_to', { predicted: true, evidence: '安静が続いた後は、起立時に血圧が下がったり足に力が入りにくくなったりすることがある' });
          if (fallLines && fallFactors.includes('ライン・ドレーン類')) E(fallLines, fr, 'contributes_to', { predicted: true, evidence: '管の取り回しで動作が制約される・引っかかる' });
          if (nodes.get('anemia')) E(nodes.get('anemia'), fr, 'contributes_to', { predicted: true, evidence: 'ふらつきやすい' });
          if (aging) E(aging, fr, 'contributes_to', { predicted: true, evidence: '筋力・バランス機能の低下' });
          const pf = N('p_fall', 'nursing_problem', '転倒転落リスク状態（離床開始時）', { cat: 'fall', evidence: rmRiskEvidence(fallFactors, '離床が許可され、起立・歩行でふらつきがなく、ライン類の管理が安定していれば、問題から外す') });
          E(fr, pf, 'results_in', { predicted: true });
        }
      }

      const dislocation = surgery && /人工骨頭|人工股関節|THA|BHA/.test(surgery.label);

      const delItem = findItem(/せん妄|見当識|ここはどこ|家に帰る|大声|点滴を触|ルートを触|自己抜去|興奮|つじつま/);
      const dementiaItem = findItem(/認知症|認知機能(?:の)?低下/);
      if (delItem) {
        const del = N('delirium', 'symptom', short(delItem, 36), { items: [delItem] });
        const brain = N('brain', 'pathophysiology', '脳機能の一時的な低下・環境の変化（術後せん妄）', { source: 'knowledge' });
        E(brain, del, 'causes', { evidence: '手術・入院・痛み・環境の変化が重なる' });
        if (aging) E(aging, brain, 'contributes_to', { evidence: '高齢はせん妄の要因' });
        if (dementiaItem) E(N('dementia', 'patient_fact', short(dementiaItem, 30), { items: [dementiaItem] }), brain, 'contributes_to', { evidence: '認知症はせん妄の要因' });
        if (invasion) E(invasion, brain, 'contributes_to');
        if (pain && painItem) E(pain, brain, 'contributes_to', { evidence: '痛みはせん妄を誘発する' });
        const selfRemove = N('self_remove', 'future_risk', '点滴・ドレーン・カテーテルの自己抜去の可能性', { source: 'knowledge', observed: false });
        E(del, selfRemove, 'predicts', { predicted: true });
        E(del, N('p_delirium', 'nursing_problem', '急性混乱（術後せん妄）', { cat: 'fall' }), 'results_in');
        E(selfRemove, nodes.get('p_delirium'), 'results_in', { predicted: true });
      } else if (surgery && surgeryDone && (dementiaItem || (aging && /(?:[89]\d|7[5-9])\s*歳/.test(aging.label)) || findItem(/眠れ(?:ない|なかった|ず)|不眠|睡眠薬|眠剤/))) {

        const brainR = N('brain', 'pathophysiology', '手術・入院による環境の変化（せん妄を起こしやすい）', { source: 'knowledge' });
        if (aging) E(aging, brainR, 'contributes_to', { evidence: '高齢はせん妄の要因' });
        if (dementiaItem) E(N('dementia', 'patient_fact', short(dementiaItem, 30), { items: [dementiaItem] }), brainR, 'contributes_to', { evidence: '認知症はせん妄の要因' });
        if (invasion) E(invasion, brainR, 'contributes_to');
        const delR = N('delirium_risk', 'future_risk', '術後せん妄の可能性', { source: 'knowledge', observed: false });
        E(brainR, delR, 'predicts', { predicted: true });
        E(delR, N('p_delirium', 'nursing_problem', '急性混乱リスク状態（術後せん妄）', { cat: 'fall' }), 'results_in', { predicted: true });
      }

      const bedItem = findLast(/(?:床上|絶対|ベッド上)安静|安静臥床|臥床|ADL[^\n]{0,6}(?:低下|介助|一部)|車椅子|移乗|歩行[^\n]{0,8}(?:介助|困難|不安定)|トイレ[^\n]{0,8}介助|(?:清拭|更衣|入浴)[^\n]{0,6}(?:全?介助)|動くと[^\n]{0,4}息切れ|歩くと[^\n]{0,14}(?:低下|息切れ)/, i => notHist(i) && !/食事|摂取|むせ/.test(i.text));
      if ((pain && painItem) || bedItem || nodes.has('paralysis')) {
        const mob = N('mobility', 'pathophysiology', '体動の制限・活動耐性の低下', { source: 'knowledge' });
        if (bedItem) E(N('bed', 'symptom', short(bedItem, 32, /安静|臥床|介助|車椅子|移乗|歩行|息切れ|低下/), { items: [bedItem] }), mob, 'causes');
        if (pain && painItem) {
          // v.272: a low score or a bare 「疼痛あり」 does not show that pain stops the patient moving — that link is a possibility until movement-related pain, a score of 4+ or a refusal to move is recorded.
          const moveItem = findItem(/(?:動[くけき]|体動|動作|離床|起き上が|歩[くけ]|咳)[^\n。]{0,8}(?:痛[いみ]|疼痛)|痛[いみ][^\n。]{0,10}(?:動け|動かな|動きたくない|動けない|控え)/, i => notHist(i));
          const nrsNum = nrs ? Number(String(nrs).split('/')[0]) : NaN;
          pain.moveRelated = !!moveItem || (Number.isFinite(nrsNum) && nrsNum >= 4);
          E(pain, mob, 'causes', { evidence: pain.moveRelated ? '痛みで動きにくい' : '痛みが動きを妨げているかは、痛みの強さ・動作時の増強・動かない理由の記録がないため確定できない', ...(pain.moveRelated ? {} : { certainty: 'possible', predicted: true }) });
        }
        if (lineItem && nodes.has('lines')) E(nodes.get('lines'), mob, 'contributes_to', { evidence: '管があり動きにくい' });
        if (nodes.has('paralysis')) E(nodes.get('paralysis'), mob, 'causes', { evidence: '麻痺で体を動かしにくい' });

        const adlItem = findLast(/(?:清拭|更衣|入浴|排泄|整容|洗面|トイレ|身の回り)[^\n]{0,10}(?:全?介助|一部介助|できない|手伝|見守り)|ADL[^\n]{0,6}(?:介助|一部)/, i => notHist(i));

        const tolItem = findLast(/息切れ|息が切れ|SpO2[^\n]{0,12}(?:低下|↓|下が)|疲れやす|すぐ疲れ|疲労感|倦怠感/, i => notHist(i));
        const mobOnly = !adlItem && !tolItem && !(nodes.get('lung_hyp') || nodes.get('hypoxia'))
          && items.some(i => notHist(i) && /(?:寝返り|起き上が|立ち上が|起立|端坐位|歩行|移乗)[^\n]{0,10}(?:困難|できない|全?介助)|免荷|荷重(?:制限|不可)|麻痺/.test(i.text));
        // v.265: therapeutic bed rest / activity restriction alone is not an activity-intolerance finding; without exertional dyspnea, fatigue, or ADL limitation it stays a risk state.
        const actDirect = !!(adlItem || tolItem || (bedItem && /動くと[^\n]{0,4}息切れ|歩くと[^\n]{0,14}(?:低下|息切れ)|ADL[^\n]{0,6}(?:低下|介助|一部)|車椅子|移乗|歩行[^\n]{0,8}(?:介助|困難|不安定)|トイレ[^\n]{0,8}介助/.test(String(bedItem.text).normalize('NFKC'))));
        const actFactors = [bedItem && /安静|臥床/.test(bedItem.text) ? '術後安静' : '', gastric || (surgery && surgeryDone) ? '術後侵襲' : '', pain && painItem ? (pain.siteConfirmed ? '創部痛' : '疼痛') : '', lineItem ? 'ライン・ドレーン類' : ''].filter(Boolean);
        const pAct = mobOnly ? null : N('p_act', 'nursing_problem', adlItem ? 'セルフケア不足（活動制限・体力の低下）' : actDirect ? '活動耐性低下（動くと息切れ・体力の低下）' : '活動耐性低下リスク状態（術後安静・侵襲による体力の低下）', actDirect ? { cat: 'act' } : { cat: 'act', evidence: rmRiskEvidence(actFactors, '離床後の息切れ・疲労・活動の中断がなく、ADLが保たれていれば、問題から外す') });

        const adlRe = /清拭|更衣|入浴|排泄|整容|洗面|身の回り|ADL|介助/;
        const adlText = adlItem ? short(adlItem, 30, adlRe) : '';
        const bedNode = nodes.get('bed');
        if (adlItem && adlRe.test(adlText) && !(bedNode && bedNode.label === adlText)) {
          const adl = N('adl', 'symptom', adlText, { items: adlItem === bedItem ? [] : [adlItem] });
          E(mob, adl, 'causes', { evidence: '動ける範囲が限られる' });
          E(adl, pAct, 'results_in');
        } else if (pAct) E(mob, pAct, 'results_in');
        // v.278: it is the bed rest itself (not every cause of limited movement, such as lines or pain) that slows the bowel's recovery.
        if (nodes.has('ileus_path')) E(bedNode && bedNode.observed !== false ? bedNode : mob, nodes.get('ileus_path'), 'contributes_to', { evidence: '動かないと腸の動きも戻りにくい' });

        const mobItem = findLast(/(?:寝返り|起き上が|立ち上が|起立|端坐位|歩行|移乗)[^\n]{0,10}(?:困難|できない|介助|不安定|ふらつ|痛)|免荷|荷重(?:制限|不可)|片麻痺|麻痺[^\n]{0,6}(?:あり|で動かない)|ベッド上安静/, i => notHist(i) && !/食事|摂取/.test(i.text));
        if (mobItem) {
          const mi = [...nodes.values()].find(n => (n.itemIds || []).includes(mobItem.id)) || N('mob_sign', 'symptom', short(mobItem, 30, /寝返り|起き上が|立ち上が|起立|端坐位|歩行|移乗|免荷|荷重|麻痺|安静/), { items: [mobItem] });

          const paraN = nodes.get('paralysis');
          if (paraN && paraN !== mi) E(paraN, mi, 'causes', { evidence: '麻痺で自分では体を動かせない' });
          else if (mi !== nodes.get('bed')) E(mob, mi, 'causes', { evidence: '体を動かす力・範囲が限られる' });
          // v.235: 観察の四角（床上安静・移乗など）が体動の制限の「原因」として既に引かれているときは、その四角から看護問題へ直接つながず、体動の制限（仕組み）を経由する
          if (mi === nodes.get('bed')) E(mob, N('p_mobility', 'nursing_problem', '身体可動性障害', { cat: 'act' }), 'results_in', { evidence: '体動が制限され、自分で動く・歩くことが難しい' });
          else E(mi, N('p_mobility', 'nursing_problem', '身体可動性障害', { cat: 'act' }), 'results_in');
        }
        const hypN = nodes.get('lung_hyp') || nodes.get('hypoxia');
        if (hypN) E(hypN, mob, 'contributes_to', { evidence: '動くと酸素が足りず息切れする' });
      }
      if (nodes.has('mobility') && nodes.has('anemia')) E(nodes.get('anemia'), nodes.get('mobility'), 'contributes_to', { evidence: '貧血で疲れやすく動きにくい' });

      const skinItem = findItem(/褥瘡|(?:仙骨|尾骨|踵|大転子|臀|殿|背)部?[^\n]{0,6}発赤|体位変換[^\n]{0,6}(?:困難|できない|全介助)|骨突出|DESIGN/);
      if (skinItem && !nodes.has('dm_ulcer')) {
        const sk = N('skin_sign', 'symptom', short(skinItem, 34), { items: [skinItem] });
        const press = N('pressure', 'pathophysiology', '同じ部位への長い圧迫・ずれによる皮膚の血流低下', { source: 'knowledge' });
        if (nodes.has('mobility')) E(nodes.get('mobility'), press, 'causes', { evidence: '自分で体の向きを変えにくい' });

        if (albL && albL.flag === 'low') {
          const nu = nodes.get('undernutrition') || N('skin_nutr', 'pathophysiology', '低栄養で皮膚・皮下組織が傷つきやすい', { source: 'knowledge' });
          if (nu.key === 'skin_nutr') E(labNode(albL), nu, 'supports', { evidence: '栄養状態を示す客観データ' });
          E(nu, sk, 'contributes_to', { evidence: '低栄養で皮膚が弱くなる' });
        }
        E(press, sk, 'causes');
        E(sk, N('p_skin', 'nursing_problem', /褥瘡|d\s*[1-4]|D[3-5U]/i.test(skinItem.text) ? '皮膚統合性障害（褥瘡）' : '褥瘡のリスク状態', { cat: 'skin' }), 'results_in');
      }

      // A remote, healed injury ("8歳時に自転車で転倒し骨折。後遺障害なし") or a history entry is not current fall risk.
      const remoteEvent = i => !notHist(i) || /(?:\d+歳|小学|中学|高校|幼少|子ども|子供)[^\n]{0,6}(?:時|の頃|のころ|ごろ|の時)|既往|後遺障害(?:なし|などなし|はない)|\d+年前/.test(String(i.text));
      const fallItem = findItem(/ふらつ|転倒|夜間[^\n]{0,8}トイレ|頻尿/, i => !remoteEvent(i) && (!nodes.get('bed') || !nodes.get('bed').itemIds.includes(i.id))) || findItem(/ふらつ|転倒|せん妄|夜間[^\n]{0,8}トイレ|頻尿/, i => !remoteEvent(i));
      if (fallItem && (elderly || diuretic || /ふらつ|転倒/.test(fallItem.text))) {
        const fs = N('fall_sign', 'symptom', short(fallItem, 32), { items: [fallItem] });
        const fr = N('fall_risk', 'future_risk', '転倒・転落の可能性', { source: 'knowledge', observed: false });
        E(fs, fr, 'predicts', { predicted: true });
        if (aging) E(aging, fr, 'contributes_to', { predicted: true, evidence: '筋力・バランス機能の低下' });
        if (diuretic && nodes.has('diuretic')) E(nodes.get('diuretic'), fs, 'contributes_to', { evidence: '尿量が増え夜間もトイレへ行く' });
        if (nodes.has('delirium')) E(nodes.get('delirium'), fr, 'contributes_to', { predicted: true, evidence: '危険の判断がしにくい' });
        if (nodes.has('paralysis')) E(nodes.get('paralysis'), fr, 'contributes_to', { predicted: true, evidence: '麻痺側に倒れやすい' });
        const callItem = findLast(/ナースコール[^\n]{0,10}(?:押さない|押せない|使わない)|一人で[^\n]{0,8}(?:降り|立ち|歩)/);
        if (callItem && callItem !== fallItem) E(N('nocall', 'symptom', short(callItem, 34), { items: [callItem] }), fr, 'contributes_to', { predicted: true, evidence: '一人で動こうとする' });
        if (nodes.has('anemia')) E(nodes.get('anemia'), fr, 'contributes_to', { predicted: true, evidence: 'ふらつきやすい' });
        if (dislocation) {
          const dis = N('dislocation', 'future_risk', '人工骨頭の脱臼の可能性（脱臼肢位：内転・内旋・過屈曲）', { source: 'knowledge', observed: false });
          E(surgery, dis, 'predicts', { predicted: true, evidence: '術後しばらくは関節が不安定' });
          E(fr, dis, 'contributes_to', { predicted: true, evidence: '転倒で脱臼しやすい' });
        }

        E(fr, N('p_fall', 'nursing_problem', '転倒転落リスク状態', { cat: 'fall' }), 'results_in', { predicted: true });
        if (nodes.has('dislocation')) E(nodes.get('dislocation'), N('p_disloc', 'nursing_problem', '人工骨頭脱臼のリスク（術後の股関節の動き）', { cat: 'disloc' }), 'results_in', { predicted: true });
      } else if (dislocation) {
        const dis = N('dislocation', 'future_risk', '人工骨頭の脱臼の可能性（脱臼肢位：内転・内旋・過屈曲）', { source: 'knowledge', observed: false });
        E(surgery, dis, 'predicts', { predicted: true });
        E(dis, N('p_disloc', 'nursing_problem', '人工骨頭脱臼のリスク（術後の股関節の動き）', { cat: 'disloc' }), 'results_in', { predicted: true });
      }

      if (nodes.has('dehyd')) {

        const urineItem = findItem(/尿量[^\n]{0,12}(?:\d|多|増)/, i => notHist(i)) || findLast(/尿量[^\n]{0,10}(?:\d|多|増)|夜間頻尿|頻尿|夜中に[^\n]{0,6}トイレ|おしっこで[^\n]{0,8}起き/, i => notHist(i));

        if (urineItem) {
          const ex = [...nodes.values()].find(n => (n.itemIds || []).includes(urineItem.id));
          const un = ex || N('urine_obs', 'symptom', short(urineItem, 30, /尿|トイレ|おしっこ/), { items: [urineItem] });
          const du = nodes.get('diuretic');
          if (du && !ex) {
            E(du, un, 'causes', { evidence: '利尿薬で尿が多く出る' });
            const k = edges.findIndex(e => e.source === du.id && e.target === nodes.get('dehyd').id);
            if (k >= 0) edges.splice(k, 1);
          }
          E(un, nodes.get('dehyd'), 'predicts', { predicted: true, evidence: '尿が多く出ている', noBridge: true });
        }
      }

      if (nodes.has('hypok_eff')) {
        const tgt = nodes.get('fall_risk_node') || [...nodes.values()].find(n => n.type === 'future_risk' && /転倒/.test(n.label)) || nodes.get('p_fall') || nodes.get('p_dehyd');
        if (tgt) E(nodes.get('hypok_eff'), tgt, tgt.type === 'nursing_problem' ? 'results_in' : 'contributes_to', { predicted: true, evidence: '力が入りにくく、ふらつきやすい' });
      }

      const constItem = findLast(/便秘|硬便|排便困難|\d日間?排便(?:なし|がない|が無い|がみられない)|排便[^\n]{0,6}(?:なし|が無い|がない|みられない)/, i => notHist(i));
      if (constItem) {
        const cs = N('const_sign', 'symptom', short(constItem, 30, /便/), { items: [constItem] });
        const gut = N('const_path', 'pathophysiology', '活動量・食事量の低下や薬で腸の動きが弱い', { source: 'knowledge' });
        if (nodes.has('mobility')) E(nodes.get('mobility'), gut, 'contributes_to', { evidence: '動かないと腸の動きが弱まる' });
        if (nodes.has('opioid')) E(nodes.get('opioid'), gut, 'contributes_to', { evidence: 'オピオイドで腸の動きが弱まる' });
        if (nodes.has('undernutrition')) E(nodes.get('undernutrition'), gut, 'contributes_to', { evidence: '食べる量・水分が少ない' });
        if (!edges.some(e => e.target === gut.id) && disease) E(disease, gut, 'contributes_to');
        E(gut, cs, 'causes');
        E(cs, N('p_const', 'nursing_problem', '便秘', { cat: 'elim' }), 'results_in');
      }
      const urineRetItem = findLast(/尿閉|排尿(?:困難|できない|が無い|がない|なし)|自尿(?:なし|が出ない|がない)|残尿感?|膀胱(?:膨満|緊満)|導尿/, i => notHist(i));
      if (urineRetItem) {
        const ur = N('urine_ret', 'symptom', short(urineRetItem, 30, /尿|膀胱/), { items: [urineRetItem] });
        const bl = N('bladder', 'pathophysiology', '膀胱の収縮の低下・排尿の反射の抑制（麻酔・鎮痛薬・カテーテル抜去後）', { source: 'knowledge' });
        if (nodes.has('anes')) E(nodes.get('anes'), bl, 'contributes_to', { evidence: '麻酔の影響が残る' });
        if (nodes.has('opioid') || nodes.has('analgesia')) E(nodes.get('opioid') || nodes.get('analgesia'), bl, 'contributes_to', { evidence: '鎮痛薬（とくにオピオイド・硬膜外麻酔）で排尿しにくい' });
        if (!edges.some(e => e.target === bl.id)) E(surgery || disease, bl, 'contributes_to');
        E(bl, ur, 'causes');
        E(ur, N('p_urine', 'nursing_problem', '排尿障害（尿閉）', { cat: 'elim' }), 'results_in');
      }
      // 「気持ちが悪い」は入浴・清潔の不快にも使う語なので、吐き気の文脈（吐・嘔・食・胃・むかむか）が近くにあるときだけ悪心とみなす
      const nauseaItem = findLast(/悪心|嘔気|吐き気|むかむか|ムカムカ|気持ち(?:が)?悪い(?=[^。\n]{0,12}(?:吐|嘔|食|胃|むかむか))|(?<=[吐嘔食胃][^。\n]{0,12})気持ち(?:が)?悪い/, i => notHist(i));
      if (nauseaItem && !(nodes.get('ileus_sign') && (nodes.get('ileus_sign').itemIds || []).includes(nauseaItem.id))) {
        const ns = N('nausea_sign', 'symptom', short(nauseaItem, 30, /悪心|嘔気|吐き気|気持ち|むかむか|ムカムカ/), { items: [nauseaItem] });
        const nsrc = nodes.get('opioid') || nodes.get('analgesia') || nodes.get('anes') || nodes.get('ileus_path') || disease;
        if (nsrc) E(nsrc, ns, nsrc.type === 'treatment' ? 'contributes_to' : 'causes', { evidence: '薬・麻酔・腸の動きの低下で吐き気が出る' });
        E(ns, N('p_nausea', 'nursing_problem', '悪心', { cat: 'nutr' }), 'results_in');
      }

      const sleepItem = findItem(/眠れ(?:ない|なかった|ず|た気がしない)|不眠|中途覚醒|目が覚め|[0-9]回(?:目が)?覚醒|覚醒[0-9]回/, notHist) || findItem(/眠れ(?:ない|なかった|ず)|不眠|中途覚醒/);
      if (sleepItem) {
        const sl = N('sleep', 'symptom', short(sleepItem, 32), { items: [sleepItem] });
        let linked = false;
        if (nodes.has('diuretic') && /トイレ|尿|おしっこ|頻尿/.test(sleepItem.text)) { E(nodes.get('diuretic'), sl, 'contributes_to', { evidence: '夜中もトイレに起きる' }); linked = true; }
        const dysN = nodes.get('dyspnea') || nodes.get('dys_s') || nodes.get('lung_sputum');
        if (dysN && /苦し|息|咳/.test(sleepItem.text)) { E(dysN, sl, 'causes', { evidence: '横になると息苦しい・咳で目が覚める' }); linked = true; }
        if (!linked && nodes.has('fall_sign') && /夜間|トイレ/.test(sleepItem.text + nodes.get('fall_sign').label)) E(nodes.get('fall_sign'), sl, 'causes');
        else if (!linked && pain && painItem) E(pain, sl, 'contributes_to');
        E(sl, N('p_sleep', 'nursing_problem', '睡眠パターン混乱', { cat: 'sleep' }), 'results_in');
      }

      // 病名に依存しない所見由来の看護問題（一般条件: 記録にその所見があり、同じ問題がまだ作られていないとき）。
      // 疼痛（手術以外の原因）・活動耐性・骨髄抑制による感染リスク・家族介護者の負担を、所見から作る。値や言葉は記録にあるものだけを使う。
      {
        const cur = items.filter(notHist);
        const nrsOf = i => { const m = String(i.text).normalize('NFKC').match(/NRS\s*[:：]?\s*([0-9]{1,2})/g); return m ? Math.max(...m.map(x => Number(x.replace(/\D/g, '')))) : null; };
        if (!nodes.has('p_pain')) {
          const pi = cur.filter(i => /疼痛|痛み|背部痛|腰痛|関節痛|NRS/.test(i.text) && !/痛み止め(?:を)?(?:増やす|増量)/.test(i.text)).filter(i => (nrsOf(i) ?? 0) >= 4 || /痛くて|痛みで|疼痛(?:が|あり)|強い痛み/.test(i.text) || (nrsOf(i) !== null));
          const worst = pi.sort((x, y) => (nrsOf(y) ?? 0) - (nrsOf(x) ?? 0))[0];
          if (worst && (nrsOf(worst) ?? 0) >= 4) {
            const pn = N('pain_np', 'symptom', short(worst, 30), { items: [worst] });
            const bone = findItem(/骨転移|骨折|圧迫骨折|変形性|関節炎|神経障害|がん性疼痛/, notDxS) || findItem(/骨転移|がん性疼痛/);
            const chronic = !!bone || /がん性疼痛|慢性疼痛|慢性的な痛み/.test(all) || /がん|癌/.test(String(worst.text));
            if (bone) { const bn = N('pain_cause', 'pathophysiology', short(bone, 30), { items: [bone] }); E(bn, pn, 'causes', { evidence: '骨・神経への刺激による痛み' }); }
            E(pn, N('p_pain', 'nursing_problem', chronic ? '慢性疼痛（がん性疼痛・体動時の増強）' : '急性疼痛（体動・疾患に関連）', { cat: 'pain' }), 'results_in');
            const opi = findItem(/オキシコドン|モルヒネ|フェンタニル|オピオイド|レスキュー|鎮痛薬/);
            if (opi) E(N('analgesic_np', 'treatment', short(opi, 30), { items: [opi] }), pn, 'treats', { evidence: '痛みを和らげる薬' });
            if (sleepItem && nodes.has('p_sleep') === false) { /* 睡眠の節で痛みとの関係を作る */ }
          }
        }
        if (!nodes.has('p_act') && !nodes.has('p_gas') && !nodes.has('p_pattern')) {
          const di = cur.filter(i => /息切れ|修正Borg|労作時[^。]{0,10}(?:息|呼吸)|呼吸困難/.test(i.text) && !/なし|ない/.test(String(i.text).split('。')[0].slice(0, 12)))[0];
          if (di) {
            const dn = N('dysp_np', 'symptom', short(di, 30), { items: [di] });
            const o2i = findItem(/在宅酸素|酸素\s*[0-9.]+\s*L/);
            if (o2i) E(N('o2_np', 'treatment', short(o2i, 30), { items: [o2i] }), dn, 'treats', { evidence: '足りない酸素を補う' });
            E(dn, N('p_act', 'nursing_problem', '活動耐性低下（動くと息切れ・体力の低下）', { cat: 'act' }), 'results_in');
          }
        }
        if (!nodes.has('p_inf')) {
          const lowN = cur.find(i => { const t = String(i.text).normalize('NFKC'); const m = t.match(/好中球(?:数)?\s*([0-9]{2,5})/); const w = t.match(/WBC\s*([0-9]{3,5})/); return (m && Number(m[1]) < 1000) || (w && Number(w[1]) < 3000); });
          if (lowN) {
            const ln = N('lowwbc_np', 'lab', short(lowN, 34), { items: [lowN] });
            const ci = findItem(/化学療法|抗がん|カルボプラチン|ペメトレキセド|シスプラチン|放射線/);
            if (ci) E(N('chemo_np', 'treatment', short(ci, 30), { items: [ci] }), ln, 'causes', { evidence: '薬の作用で白血球をつくる骨髄の働きが下がる' });
            E(ln, N('p_inf', 'nursing_problem', '感染リスク状態（骨髄抑制による白血球・好中球の減少）', { cat: 'inf' }), 'results_in', { predicted: true });
          }
        }
        const stom = cur.find(i => /口内炎|口腔粘膜|口腔内[^。]{0,12}白苔/.test(i.text));
        if (stom && nodes.has('p_nutr')) E(N('stomatitis_np', 'symptom', short(stom, 30), { items: [stom] }), nodes.get('p_nutr'), 'contributes_to', { evidence: 'しみて食べにくい' });
        if (!nodes.has('p_caregiver')) {
          const fi = cur.filter(i => /(?:夫|妻|長女|長男|次女|次男|娘|息子|家族)[^。]{0,24}(?:つらい|負担|仕事があるので|毎日は来られない|疲れ)/.test(i.text));
          if (fi.length) E(N('caregiver_np', 'patient_fact', short(fi[0], 40), { items: fi.slice(0, 2) }), N('p_caregiver', 'nursing_problem', '家族介護者の役割緊張リスク（夜間の対応・面会の負担）', { cat: 'know' }), 'supports', { evidence: '家族の言葉' });
        }
        // 一般条件: 退院後の支援の調整（訪問看護・介護保険・ケアマネ）と、本人・家族の希望・価値観（療養の場・最期の迎え方）は、
        // 原因ではなく計画の前提なので、すでにある看護問題（家族負担・知識・自己管理・不安）に「関連」でつなぐ。問題は新しく作らない。
        const host = ['p_caregiver', 'p_know', 'p_mgmt', 'p_selfmgmt', 'p_anx'].map(k => nodes.get(k)).find(Boolean);
        if (host) {
          const di2 = cur.filter(i => /訪問看護|介護保険|ケアマネ|区分変更|地域包括|デイサービス|退院後の(?:支援|療養)/.test(i.text));
          if (di2.length) E(N('discharge_np', 'patient_fact', short(di2[0], 40), { items: di2.slice(0, 2) }), host, 'related_to', { evidence: '退院後に使える支援の調整' });
          const wi = cur.filter(i => /家で過ごしたい|家で看たい|自宅で過ごしたい|お墓|葬儀|看取り|最期|延命/.test(i.text));
          if (wi.length) E(N('wish_np', 'patient_fact', short(wi[0], 40, /家で過ごしたい|家で看たい|自宅で過ごしたい|お墓|葬儀|看取り|最期|延命/), { items: wi.slice(0, 2) }), host, 'related_to', { evidence: '本人・家族の希望・価値観（計画の前提）' });
        }
      }

      const anxAll = items.filter(i => i.type === 's' && /不安|心配|迷惑|仕事|戻れ|帰れ|怖|どうなる|どうしよう|家族|歩ける|やっていけ|大丈夫か/.test(i.text));
      const anxPatient = anxAll.filter(i => !rmIsFamilySpeech(i.text)), anxFamily = anxAll.filter(i => rmIsFamilySpeech(i.text));
      const anxItems = (anxPatient.length && anxFamily.length ? [anxPatient[0], anxFamily[0]] : [...anxPatient, ...anxFamily]).slice(0, 2);
      const familyOnly = anxItems.length && anxItems.every(i => rmIsFamilySpeech(i.text));
      if (anxItems.length) {

        const complicationFear = i => /麻酔科/.test(i.text) && /説明/.test(i.text) && /手術/.test(i.text) && /合併症/.test(i.text) && /怖/.test(i.text);
        const quote = i => {
          const quotes = [...String(i.text).matchAll(/「([^」]+)」/g)];
          const q = (quotes.find(m => /不安|心配|迷惑|怖|どうなる|どうしよう|歩ける|やっていけ/.test(m[1])) || quotes[0])?.[1] || String(i.text).replace(/[「」]/g, '');
          return `「${rmShorten(q, 90)}」`;
        };
        const mixed = !familyOnly && anxItems.some(i => rmIsFamilySpeech(i.text));
        const words = N('anx_words', 'patient_fact', `S${anxItems.map(i => (rmIsFamilySpeech(i.text) && mixed ? '家族' : '') + quote(i)).join('')}`, { items: anxItems, max: 180, evidence: anxItems.map(i => `[${i.timestamp || '日時不明'}] ${i.text}`).join('\n\n') });
        if (anxItems.every(complicationFear)) {
          // The statement follows a cause path (planned surgery -> explained complication risk), as in textbook maps,
          // instead of linking straight to the nursing problem.
          if (surgery) {
            const risk = N('surg_risk', 'pathophysiology', '手術に伴う合併症の可能性（術前に説明を受けた）', { source: 'knowledge' });
            E(surgery, risk, 'contributes_to', { evidence: '術前の説明（麻酔科）' });
            E(risk, words, 'contributes_to', { evidence: words.evidence });
          }
          E(words, N('p_anx', 'nursing_problem', familyOnly ? '家族の不安（手術の合併症に関連）' : '不安（手術の合併症に関連）', { cat: 'anx' }), 'supports', { evidence: words.evidence, noBridge: true });
        } else {
          const change = N('life_change', 'pathophysiology', `${disease ? '診断・' : ''}${surgery ? '手術・' : ''}入院・今後の生活の変化`, { source: 'knowledge' });
          E(words, change, 'contributes_to', { evidence: '本人の言葉' });
          if (surgery) E(surgery, change, 'contributes_to');
          E(change, N('p_anx', 'nursing_problem', familyOnly ? '家族の不安（退院後の生活の変化に関連）' : `不安（${disease ? '診断・' : ''}${surgery ? '手術・' : ''}生活の変化に関連）`, { cat: 'anx', note: familyOnly ? '' : `${disease ? '病気・' : ''}${surgery ? '手術・' : ''}今後の生活に不安がある` }), 'results_in');
        }
      }

      const knowItem = items.find(i => i.type === 's' && !anxItems.includes(i) && !rmIsFamilySpeech(i.text) && /わからない|分からない|知らなかった|教えて|大丈夫なの|していいの|かけていいの|どうしたら|何に気を付け|気をつければ/.test(i.text));
      if (knowItem) {
        const kw = N('know_words', 'symptom', `S：${short(knowItem, 30)}`, { items: [knowItem] });
        const newInfo = nodes.get('life_change') || N('know_change', 'pathophysiology', `${surgery ? '手術・' : ''}治療・退院後の生活について、初めて知ることが多い`, { source: 'knowledge' });
        if (!edges.some(e => e.target === newInfo.id)) E(surgery || disease, newInfo, 'contributes_to');
        E(newInfo, kw, 'causes', { evidence: '説明を受けても、まだわからないことがある' });
        E(kw, N('p_know', 'nursing_problem', '知識不足（治療・退院後の生活）', { cat: 'anx' }), 'results_in');
      }

      const psychoTarget = () => nodes.get('life_change') || nodes.get('know_change') || null;

      const roleItem = [...items].reverse().find(i => RM_ROLE_RE.test(String(i.text).normalize('NFKC')) && !rmIsFamilySpeech(i.text) && (i.type === 's' || (i.fieldLabel && /職業|生活歴|社会|役割/.test(i.fieldLabel))
        || /^(?:職業|仕事)/.test(String(i.text).normalize('NFKC')) || [...String(i.text).matchAll(/「([^」]*)」/g)].some(m => RM_ROLE_RE.test(m[1]))));

      const disItem = findLast(RM_DISABILITY_RE, i => notHist(i) && i.type !== 's') || findLast(RM_DISABILITY_RE, i => notHist(i));

      const disNode = disItem ? (nodes.get('paralysis') || nodes.get('aphasia')
        || [...nodes.values()].find(n => (n.itemIds || []).includes(disItem.id) && n.type !== 'nursing_problem')) : null;
      let accept = null;
      if (disItem) {
        const speech = items.filter(i => i.type === 's' && !rmIsFamilySpeech(i.text));
        let hit = null;
        for (const st of RM_ACCEPT_STAGES) { const it = speech.find(i => st.re.test(String(i.text).normalize('NFKC'))); if (it) { hit = { st, it }; break; } }
        const what = (String(disItem.text).normalize('NFKC').match(RM_DISABILITY_RE) || ['障害'])[0];

        let src = disNode;
        if (!src) {
          const body = /ストーマ|ストマ|人工肛門/.test(what) ? 'ストーマ（人工肛門）の造設' : /永久気管孔|喉頭摘出/.test(what) ? '永久気管孔（声を失う）' : /切断/.test(what) ? '四肢の切断' : '';
          src = body ? N('dis_body', 'patient_fact', body, { items: [disItem] }) : N('dis_body', 'symptom', short(disItem, 30, RM_DISABILITY_RE), { items: [disItem] });
          if (body && surgery) E(surgery, src, 'results_in', { evidence: '手術で体のつくり・見た目が変わる' });
          else if (disease) E(disease, src, 'causes');
        }
        accept = N('accept', 'pathophysiology', hit ? `障害受容：${hit.st.stage}（コーン）` : '障害受容の過程（段階は言動から確認）', {
          source: 'knowledge', observed: !!hit, items: hit ? [hit.it] : [],
          evidence: hit ? `本人の言葉「${short(hit.it, 24).replace(/[「」]/g, '')}」から（フィンクの危機モデルでは「${hit.st.fink}」）` : `${what}を受け止める過程（ショック期→回復への期待期→悲嘆期→防衛期→適応期。行きつ戻りつする）`
        });
        E(src || disease, accept, 'contributes_to', { evidence: `${what}という体の変化を受け止める過程が始まる`, predicted: !hit });

        const anxW = hit && nodes.get('anx_words') && (nodes.get('anx_words').itemIds || []).includes(hit.it.id) ? nodes.get('anx_words') : null;
        if (anxW) E(anxW, accept, 'supports', { evidence: '段階を判断した本人の言葉・様子' });
        else if (hit) E(N('accept_words', 'patient_fact', (() => { const q = String(hit.it.text).match(/「([^」]{1,40})」/); return q ? `「${q[1]}」` : short(hit.it, 34); })(), { items: [hit.it] }), accept, 'supports', { evidence: '段階を判断した本人の言葉・様子' });
        const pAnx = nodes.get('p_anx');

        if (hit && ['shock', 'hope', 'grief'].includes(hit.st.key)) {
          E(accept, N('p_body', 'nursing_problem', 'ボディイメージ混乱', { cat: 'anx', note: `${/ストーマ|ストマ|人工肛門/.test(what) ? 'ストーマ' : what}による体の変化を、まだ受け止めきれずにいる` }), 'results_in');
        } else if (pAnx && psychoTarget()) E(accept, psychoTarget(), 'contributes_to', { evidence: '障害の受け止めが、今後の生活への見通しに影響する', predicted: !hit });
        else {
          const rehab = nodes.get('p_mobility') || nodes.get('p_act');
          if (rehab) E(accept, rehab, 'contributes_to', { predicted: true, evidence: '受け止め方が、リハビリ・自分で動く意欲に影響する' });
        }
      }
      const target = psychoTarget() || (nodes.get('p_body') ? accept : null);
      // Patient background (age / sex) is shown beside the disease: it decides lab reference ranges and the life stage, so it must not be missing from the map. Background only; no causal claim.
      {
        const sexWord = basics.sex === 'male' ? '男性' : basics.sex === 'female' ? '女性' : '';
        const ageWord = Number.isFinite(age) && age > 0 ? `${age}歳` : '';
        const anchor = disease || surgery;
        // v.291: 年齢・性別（氏名があれば「A氏 58歳男性」）は、病名・手術がない記録でも必ず関連図に置く
        if ((ageWord || sexWord) && !aging) {
          const basicItems = items.filter(i => !i.deleted && /年齢|性別/.test(String(i.fieldLabel || '')) || /^\s*\S{0,6}氏\s*[•・]?\s*\d+\s*[歳歲]/.test(String(i.text || '').normalize('NFKC')));
          const nameM = String(items.map(i => i.text).find(t => /^\s*\S{0,6}氏\s*[•・,，、]?\s*\d+\s*[歳歲]/.test(String(t).normalize('NFKC'))) || '').normalize('NFKC').match(/^\s*([^\s、。:：•・]{1,6}氏)/);
          // 年齢・性別は独立した四角にする（同じカードから作られた家族歴などの四角に吸収させない）
          const bn = N('patient_basic', 'patient_fact', `${nameM ? nameM[1] + ' ' : ''}${ageWord}${sexWord}`, { items: basicItems, distinctEvidence: true });
          bn.basic = true;
          if (anchor) E(bn, anchor, 'related_to', { evidence: '年齢・性別は検査値の基準や発達段階の判断に使う背景情報（原因とは断定しない）' });
        }
      }
      const stage = rmLifeStage(age);
      if (stage && target) {
        const dev = N('dev_task', 'pathophysiology', `${stage.stage}の発達課題：${stage.crisis}（エリクソン）`, { source: 'knowledge',
          evidence: `${age}歳。ハヴィガーストの発達課題：${stage.task}` });
        const ageSrc = aging || null;
        if (ageSrc) E(ageSrc, dev, 'results_in', { evidence: '年齢から見たライフサイクルの時期' });
        else if (!roleItem) E(disease || surgery, dev, 'contributes_to', { evidence: `${age}歳の${stage.stage}に入院・治療が重なる` });
        if (roleItem) {
          const w = (String(roleItem.text).normalize('NFKC').match(RM_ROLE_RE) || ['仕事'])[0];
          const roleWord = { '畑': '畑仕事', '店を': '店', '介護して': '家族の介護', '世話をして': '家族の世話', '職場': '仕事', '復職': '仕事', '会社': '仕事', '自営': '仕事', '役員': '地域の役員', '大学': '学業', '高校': '学業', '中学': '学業', '学校': '学業', '部活': '部活動' }[w] || w;
          const role = N('role', 'pathophysiology', `入院で${roleWord}などの役割を果たせない（ロイ：役割機能）`, { source: 'knowledge', items: [roleItem],
            evidence: `記録：${short(roleItem, 30)}` });

          const words = [...nodes.values()].find(x => ['patient_fact', 'symptom'].includes(x.type) && x.itemIds && x.itemIds.includes(roleItem.id));
          if (words) E(words, role, 'causes', { evidence: '本人の言葉' });
          E(dev, role, 'contributes_to', { predicted: true, evidence: '補足：その時期に担っている役割（仕事・家庭）' });
          E(role, target, 'contributes_to', { evidence: '入院で仕事・家庭での役割を果たせなくなる' });
        } else E(dev, target, 'contributes_to', { evidence: `${stage.stage}の課題（${stage.task}）が、入院・生活の変化でおびやかされる` });
      }

      if (disease && !surgery) {
        const chief = items.find(i => i.fieldLabel === '主訴');
        if (chief && !nodes.has('dyspnea')) { const c = N('chief', 'symptom', `主訴：${short(chief, 34)}`, { items: [chief] }); E(disease, c, 'causes'); }
      }

      {
        const low = nodes.get('undernutrition');
        const sw = [...nodes.values()].find(n => /嚥下反射|嚥下機能/.test(n.label) && n.type === 'pathophysiology');
        if (low && sw && disease && intakeItem && /絶食|禁食/.test(intakeItem.text)) {
          const k = edges.findIndex(e => e.source === disease.id && e.target === low.id);
          if (k >= 0) { edges.splice(k, 1); E(sw, low, 'contributes_to', { evidence: '誤嚥を防ぐため食事を止めている' }); }
        }
      }

      const userProblems = (() => {
        // v.273: 自動作成のまま手を入れていない計画の看護問題名は使わない（関連図から作った名前が、作り直した関連図に逆戻りして古い名前が残るため）。手で作った・直した計画だけを反映する。
        const plans = typeof carePlanList === 'function' ? carePlanList(cp).filter(p => String(p.problem || '').trim() && !(typeof cpIsAutoPlan === 'function' && cpIsAutoPlan(p))) : [];
        if (plans.length) return plans.map(p => ({ label: rmCleanProblemLabel(p.problem), needs: p.relatedNeeds || [] }));
        const sel = new Set(cp.selectedDiagnosisIds || []);
        return (cp.diagnosisCandidates || []).filter(c => sel.has(c.id) && String(c.name || '').trim()).map(c => ({ label: rmCleanProblemLabel(c.name), needs: [] }));
      })().filter(up => up.label);

      const isBasicInfo = i => (i.fieldLabel && /氏名|基本情報|患者情報|プロフィール|血液型|性別|年齢/.test(i.fieldLabel))
        || /血液型|Rh\s*[+\-]|^\s*\S{0,6}氏\s*\d+\s*歳|\d+\s*歳\s*(?:男|女)/.test(normalizeAgeGlyphs(String(i.text).normalize('NFKC')));
      const usedEv = new Set();
      const pendingUser = [];
      const tplProblems = [...nodes.values()].filter(n => n.type === 'nursing_problem');
      const usedTpl = new Set();
      const ordered = [];
      userProblems.forEach(up => {
        const cat = rmProblemCategory(up.label).key;
        // An identical problem name (ignoring width and brackets) always wins over a same-category guess, so one problem is never drawn twice.
        const nameKey = x => String(x || '').normalize('NFKC').replace(/[\s()（）]/g, '');
        const match = tplProblems.find(t => !usedTpl.has(t) && nameKey(t.label) === nameKey(up.label))
          || tplProblems.find(t => !usedTpl.has(t) && (t.cat === cat || (cat === 'resp' && t.cat === 'resp')));
        if (match) {

          const plainNote = rmPlainNote(up.label);
          if (plainNote) match.note = plainNote;
          else if (rmProblemSimKey(up.label) !== rmProblemSimKey(match.label)) delete match.note;
          usedTpl.add(match); match.label = rmShorten(up.label, 60); match.source = 'plan'; ordered.push(match); return;
        }

        const p = N(`p_user_${ordered.length}`, 'nursing_problem', up.label, { source: 'plan', max: 60 });
        pendingUser.push({ p, cat, up });
        ordered.push(p);
      });

      pendingUser.forEach(({ p, cat, up }) => {
        const same = tplProblems.filter(t => t !== p && t.cat === cat);
        const preds = [];
        same.forEach(t => edges.filter(e => e.target === t.id).forEach(e => {
          const src = [...nodes.values()].find(n => n.id === e.source);
          if (src && !['patient_fact', 'lab', 'nursing_problem'].includes(src.type) && !preds.includes(src)) preds.push(src);
        }));
        if (cat !== 'other' && preds.length) { preds.slice(0, 2).forEach(src => E(src, p, 'results_in', { evidence: `「${rmShorten(same[0].label, 20)}」と同じ病態から` })); return; }
        const needs = new Set((up.needs || []).map(Number));
        const kw = RM_PROBLEM_EVIDENCE[cat];
        const past = i => /していた|以前は|入院前|もともと|元々/.test(String(i.text)) || i.admissionPhase === 'preadmission';
        const score = i => (kw && rmPositiveMatch(kw, i.text) ? 2 : 0) + ((i.hendersonIds || []).some(h => needs.has(Number(h))) ? 1 : 0) - (usedEv.has(i) ? 0.5 : 0) - (past(i) ? 1.5 : 0);
        const cands = items.filter(i => !isBasicInfo(i) && notDxS(i) && (i.type === 's' || rmPositiveMatch(/なし|ない/, i.text) === null) && score(i) >= 1);
        const ev = cands.sort((a, b) => score(b) - score(a))[0];
        const mechLabel = RM_PROBLEM_MECHANISM[cat];
        const mech = mechLabel ? N(`mech_${cat}`, 'pathophysiology', mechLabel, { source: 'knowledge' }) : null;
        if (mech) mech.added = true;
        if (ev) {
          usedEv.add(ev);

          const exist = [...nodes.values()].find(n => n.type !== 'nursing_problem' && (n.itemIds || []).includes(ev.id));
          const evNode = exist || N(`evn_${p.id}`, 'symptom', `${ev.type === 's' ? 'S：' : ''}${short(ev, 34, kw)}`, { items: [ev] });

          if (mech) { if (disease && !edges.some(e => e.target === mech.id)) E(disease, mech, 'contributes_to'); E(mech, evNode, 'causes'); }
          E(evNode, p, 'results_in', { evidence: '看護計画の根拠になる記録' });
        } else if (disease) {
          if (mech) { E(disease, mech, 'contributes_to', { evidence: '看護計画の看護問題（つながりを確かめてください）' }); E(mech, p, 'results_in'); }
          else E(disease, p, 'contributes_to', { evidence: '看護計画の看護問題（つながりを確かめてください）' });
        }
      });

      const rest = tplProblems.filter(t => !usedTpl.has(t)).sort((a, b) => rmProblemCategory(a.label).rank - rmProblemCategory(b.label).rank);
      const plannedKeys = new Set(typeof carePlanList === 'function' && typeof cpPlanKey === 'function' ? carePlanList(cp).map(p => cpPlanKey(p)) : []);
      rest.forEach(t => { if (userProblems.length && !plannedKeys.has(typeof cpPlanKey === 'function' ? cpPlanKey({ problem: t.label }) : '')) { t.label = `${t.label}（候補）`; t.evidence = '記録から考えられる候補（看護計画には未登録）'; } ordered.push(t); });


      // v.203: 診断に対応する病態知識で、診断ノードから治療・所見・リスクへの線を作る。記録にない所見は作らない。
      if (disease) {
        if (!RM_DISEASE_KNOWLEDGE.some(dk => dk.dx.test(dxLabel))) { disease.knowledgeStatus = 'unregistered'; disease.evidence = disease.evidence || '病態の知識がこのアプリに未登録のため、診断から先の線は記録に書かれた内容に限る'; }
        RM_DISEASE_KNOWLEDGE.filter(dk => dk.dx.test(dxLabel)).forEach(dk => {
          const made = { dx: disease };
          const recItems = items.filter(i => !rmIsFamilySpeech(i.text));
          dk.nodes.forEach(def => {
            if (def.kind === 'general') { made[def.k] = N(`dk_${dk.id}_${def.k}`, 'pathophysiology', def.label, { source: 'knowledge' }); made[def.k].evidence = dk.source; return; }
            if (def.kind === 'risk') { made[def.k] = null; return; }
            let hit = null, sent = '';
            for (const i of recItems) {
              if (i.id === (dxText[0] || {}).id) continue;
              const st = String(i.text).normalize('NFKC').split(/(?<=[。\n])/).find(x => rmPositiveMatch(def.match, x));
              if (st) { hit = i; sent = st.trim(); break; }
            }
            if (!hit) return;
            // 汎用の名前のノードを作り、根拠の文は evidence に残す（記録にある所見だけ。否定された所見は使わない）
            made[def.k] = N(`dk_${dk.id}_${def.k}`, def.kind === 'treatment' ? 'treatment' : 'symptom', def.label, { items: [hit], evidence: sent, distinctEvidence: true });
          });
          const riskNode = k => { const def = dk.nodes.find(x => x.k === k); if (!def) return null; if (!made[k]) { made[k] = N(`dk_${dk.id}_${k}`, 'future_risk', def.label, { source: 'knowledge', observed: false }); made[k].evidence = dk.source; made[k].epistemicStatus = 'predicted'; } return made[k]; };
          const edgesToMake = dk.edges.slice();
          // リスクは、それにつながる線の相手（原因・治療）が揃ったときだけ作る
          edgesToMake.forEach(([a, b, rel, ev]) => {
            const defA = dk.nodes.find(x => x.k === a), defB = dk.nodes.find(x => x.k === b);
            const A = defA && defA.kind === 'risk' ? riskNode(a) : made[a], B = defB && defB.kind === 'risk' ? riskNode(b) : made[b];
            if (A && B) E(A, B, rel, { evidence: ev, predicted: rel === 'predicts' });
          });
          dk.chains.forEach(ch => {
            const needNodes = ch.need.map(k => { const d = dk.nodes.find(x => x.k === k); return d && d.kind === 'risk' ? riskNode(k) : made[k]; });
            if (needNodes.some(x => !x)) return;
            if (ch.mid) { made[ch.mid.k] = N(`dk_${dk.id}_${ch.mid.k}`, 'symptom', ch.mid.label, { source: 'knowledge' }); made[ch.mid.k].evidence = 'この患者の記録の所見の組合せから（診断ではなく観察の結果）'; }
            ch.edges.forEach(([a, b, rel]) => {
              const d = k => { const df = dk.nodes.find(x => x.k === k); return df && df.kind === 'risk' ? riskNode(k) : made[k]; };
              const A = d(a), B = d(b); if (A && B) E(A, B, rel, { evidence: '記録に一致した所見どうしのつながり', predicted: rel === 'predicts' });
            });
            const pn = N(`dk_${dk.id}_prob_${ch.from}`, 'nursing_problem', ch.problem, { source: 'knowledge' });
            pn.evidence = '記録の所見と疾患の一般的な理解から導いた候補（確認してください）';
            const src = made[ch.from] || (dk.nodes.find(x => x.k === ch.from) && riskNode(ch.from));
            if (src) { E(src, pn, 'results_in', { evidence: pn.evidence }); ordered.unshift(pn); }
          });
        });
      }

      const nandaLike = lb => /障害|不足|リスク状態|状態$|過剰|混乱|浄化/.test(lb);
      const simGroups = new Map();
      ordered.filter(p => p.source === 'plan').forEach(p => { const k = rmProblemSimKey(p.label); if (!k) return; if (!simGroups.has(k)) simGroups.set(k, []); simGroups.get(k).push(p); });
      simGroups.forEach(ps => {
        if (ps.length < 2) return;
        const keeper = ps.find(p => nandaLike(p.label)) || ps[0];
        ps.filter(p => p !== keeper).forEach(p => {
          p.type = 'pathophysiology'; p.cat = undefined; p.priority = 0;
          p.evidence = `看護計画の「${p.label}」は「${keeper.label}」と同じことを指すため、そこへ至る途中の状態として置いた`;

          const intoP = new Set(edges.filter(e => e.target === p.id).map(e => e.source));
          for (let i = edges.length - 1; i >= 0; i--) if (edges[i].target === keeper.id && intoP.has(edges[i].source)) edges.splice(i, 1);
          E(p, keeper, 'results_in', { evidence: '同じことを指す看護問題をまとめた' });
          ordered.splice(ordered.indexOf(p), 1);
        });
      });
      const MAX_PROBLEMS = Math.max(12, ordered.filter(p => p.source === 'plan').length);
      const kept = ordered.slice(0, MAX_PROBLEMS);
      kept.forEach((p, i) => { p.priority = i + 1; });

      const uniqNodes = [...new Set(nodes.values())];
      const keepIds = new Set(kept.map(p => p.id));
      uniqNodes.filter(n => n.type === 'disease').forEach(n => keepIds.add(n.id));
      // 診断の病態知識から作ったノード（記録に一致した所見・治療・リスク）は、看護問題に届かなくても診断につながる形で残す
      uniqNodes.filter(n => /^dk_/.test(n.key || '')).forEach(n => keepIds.add(n.id));

      uniqNodes.filter(n => n.key === 'dx_stage' || n.key === 'dx_aim').forEach(n => keepIds.add(n.id));
      let grew = true;
      while (grew) {
        grew = false;
        edges.forEach(e => {

          if (keepIds.has(e.target) && !keepIds.has(e.source) && !uniqNodes.find(n => n.id === e.source && n.type === 'nursing_problem')) { keepIds.add(e.source); grew = true; }

          if (e.relation === 'treats' && keepIds.has(e.source) && !keepIds.has(e.target)) { keepIds.add(e.target); grew = true; }
          // A procedure performed within a kept operation, and the condition it treats, stay on the map.
          if (e.relation === 'related_to' && keepIds.has(e.source) && !keepIds.has(e.target) && uniqNodes.some(n => n.id === e.source && n.type === 'treatment') && uniqNodes.some(n => n.id === e.target && n.type === 'treatment')) { keepIds.add(e.target); grew = true; }
        });
      }

      const list = uniqNodes.filter(n => (n.basic && n.label) || (keepIds.has(n.id) && n.label && edges.some(e => (e.source === n.id && keepIds.has(e.target)) || (e.target === n.id && keepIds.has(e.source)))));
      const ids = new Set([...list.filter(n => n.basic), ...list.filter(n => !n.basic)].slice(0, RM_MAX_NODES).map(n => n.id));
      const map = {
        version: 2,
        // 年齢・性別の四角は、四角の数の上限で切り落とされないよう先頭に置く
        nodes: [...list.filter(n => n.basic), ...list.filter(n => !n.basic)].slice(0, RM_MAX_NODES).map(({ key, cat, ...n }) => n),
        edges: edges.filter(e => ids.has(e.source) && ids.has(e.target)).slice(0, RM_MAX_EDGES),
        headers: [], source: 'rules', buildVersion: RM_BUILD_VERSION, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
      };
      rmApplyBridges(map);
      map.edges.forEach(e => { delete e.noBridge; });
      rmLabsAsEvidence(map);
      rmMergeDuplicateProblems(map);
      rmMergeRedundantForecasts(map);
      rmReduceShortcuts(map);
      layoutRelationMap(map);
      rmAutoFixBuilt(map);
      rmImportClinicalEntities(map, cp, { includeUnlinked: false });
      rmPrepareClinicalMap(map, cp);
      // Projected S/O pieces of a mixed card point back to the saved card.
      map.nodes.forEach(n => { if (n.itemIds && n.itemIds.some(id => /#[so]$/.test(String(id)))) n.itemIds = Array.from(new Set(n.itemIds.map(id => String(id).replace(/#[so]$/, '')))); });
      return map;
    }

    function rmLabsAsEvidence(map) {
      const byId = new Map(map.nodes.map(n => [n.id, n]));
      let n = 0;
      map.edges.forEach(e => {
        const a = byId.get(e.source);
        if (a && ['lab', 'vital'].includes(a.type) && e.relation !== 'supports') { e.relation = 'supports'; n++; }
      });
      return n;
    }

    // v.294: 「〜の可能性」の四角が、そのまま同じ内容の看護問題（〜リスク状態）だけにつながっているときは、
    // 看護問題の四角にまとめる（同じことを2つの四角で言わず、図を小さく読みやすくする）。内容は看護問題の補足文に残す。
    function rmMergeRedundantForecasts(map) {
      const grams = t => { const s = String(t || '').replace(/[・、。（）()「」\s]/g, ''); const g = []; for (let i = 0; i + 1 < s.length; i++) g.push(s.slice(i, i + 2)); return g; };
      const byId = new Map(map.nodes.map(n => [n.id, n]));
      const drop = new Set();
      map.nodes.filter(n => n.type === 'future_risk').forEach(fr => {
        const outs = map.edges.filter(e => e.source === fr.id);
        if (outs.length !== 1) return;
        const prob = byId.get(outs[0].target);
        if (!prob || prob.type !== 'nursing_problem' || !/リスク/.test(prob.label || '')) return;
        const core = String(fr.label || '').replace(/の可能性$/, '');
        const g = grams(core).filter(x => !/^[のをにはがでと]/.test(x) && !/[のをにはがでと]$/.test(x));
        const hay = `${prob.label || ''}${prob.note || ''}`;
        if (!g.length || g.filter(x => hay.includes(x)).length / g.length < 0.4) return;
        drop.add(fr.id);
        if (!prob.note) prob.note = `${core}を起こすおそれがある`;
        if (Array.isArray(fr.itemIds) && fr.itemIds.length) prob.itemIds = [...new Set([...(prob.itemIds || []), ...fr.itemIds])];
        map.edges.forEach(e => { if (e.target === fr.id) e.target = prob.id; });
      });
      if (!drop.size) return map;
      const seen = new Set();
      map.edges = map.edges.filter(e => {
        if (drop.has(e.source) || e.source === e.target) return false;
        const k = `${e.source}>${e.target}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
      map.nodes = map.nodes.filter(n => !drop.has(n.id));
      return map;
    }
    function rmMergeDuplicateProblems(map) {
      const byId = new Map(map.nodes.map(n => [n.id, n]));
      const facts = p => {
        const seen = new Set([p.id]), stack = [p.id];
        while (stack.length) { const id = stack.pop(); map.edges.forEach(e => { if (e.target === id && !seen.has(e.source)) { seen.add(e.source); stack.push(e.source); } }); }
        return [...seen].map(id => byId.get(id)).filter(n => n && n.observed !== false && n.source !== 'knowledge' && ['symptom', 'lab', 'vital', 'medication', 'patient_fact'].includes(n.type)).map(n => n.id).sort().join('|');
      };

      const kind = p => (/^(?:活動耐性低下|身体可動性障害)/.test(p.label) ? 'act-move' : `x:${p.id}`);
      const probs = map.nodes.filter(n => n.type === 'nursing_problem' && n.source !== 'plan').sort((a, b) => (a.priority || 99) - (b.priority || 99));
      const drop = new Set();
      probs.forEach((p, i) => probs.slice(i + 1).forEach(q => {
        if (drop.has(p.id) || drop.has(q.id) || kind(p) !== kind(q)) return;
        const fp = facts(p);
        if (!fp || fp !== facts(q)) return;
        map.edges.filter(e => e.target === q.id).forEach(e => {
          if (map.edges.some(x => x.source === e.source && x.target === p.id)) e._drop = true; else e.target = p.id;
        });
        drop.add(q.id);
      }));
      if (!drop.size) return 0;
      map.edges = map.edges.filter(e => !e._drop && !drop.has(e.source) && !drop.has(e.target));
      map.nodes = map.nodes.filter(n => !drop.has(n.id));
      return drop.size;
    }

    function rmReduceShortcuts(map) {
      const byId = new Map(map.nodes.map(n => [n.id, n]));
      let removed = 0;
      const outOf = id => map.edges.filter(e => e.source === id && e.relation !== 'treats');
      const altPath = (e) => {

        const seen = new Set([e.source]);
        const queue = outOf(e.source).filter(x => x !== e && (e.predicted || !x.predicted)).map(x => ({ id: x.target, len: 1 }));
        while (queue.length) {
          const { id, len } = queue.shift();
          if (id === e.target) { if (len >= 2) return true; continue; }
          if (seen.has(id)) continue;
          seen.add(id);
          const n = byId.get(id);
          if (!n || n.type === 'nursing_problem') continue;
          outOf(id).forEach(x => { if (x !== e && (e.predicted || !x.predicted)) queue.push({ id: x.target, len: len + 1 }); });
        }
        return false;
      };
      [...map.edges].forEach(e => {
        const a = byId.get(e.source), b = byId.get(e.target);
        if (!a || !b || e.relation === 'treats' || e.relation === 'supports' || ['lab', 'vital'].includes(a.type) || b.type === 'nursing_problem') return;
        if (altPath(e)) { map.edges = map.edges.filter(x => x !== e); removed++; }
      });
      return removed;
    }

    const RM_AUTOFIX_CODES = ['lab-in-chain', 'isolated', 'duplicate', 'mutual', 'treat-source', 'treat-direction', 'treat-reverse', 'from-problem', 'risk-solid', 'risk-observed', 'edge-to-pred', 'numbering'];
    function rmAutoFixBuilt(map) {
      let total = 0;
      for (let k = 0; k < 3; k++) {
        const fixes = validateRelationMap(map).filter(i => i.fix && RM_AUTOFIX_CODES.includes(i.code));
        if (!fixes.length) break;
        const n = rmApplyFixes(map, fixes);
        total += n;
        if (!n) break;
      }
      return total;
    }

    function rmInsertBetween(map, edge, label, { why = '', soft = false } = {}) {
      if (!edge || map.nodes.length >= RM_MAX_NODES || map.edges.length >= RM_MAX_EDGES) return null;
      const a = map.nodes.find(n => n.id === edge.source), b = map.nodes.find(n => n.id === edge.target);
      if (!a || !b) return null;

      const factTarget = b.observed !== false && !['future_risk', 'nursing_problem'].includes(b.type);
      const pred = (!!edge.predicted && !factTarget) || soft;
      const node = { id: rmNewId('n'), type: 'pathophysiology', label: rmShorten(String(label || '').trim(), RM_TEXT_MAX), evidence: rmShorten(why, 120), observed: !pred, source: 'knowledge', added: true, ...(soft ? { certainty: 'possible' } : {}), priority: 0, x: Math.round((a.x + b.x) / 2), y: Math.round((a.y + b.y) / 2), itemIds: [] };
      if (!node.label) return null;
      map.nodes.push(node);
      if (!pred) edge.predicted = false;
      map.edges.push({ id: rmNewId('e'), source: node.id, target: b.id, relation: edge.relation === 'treats' ? 'causes' : edge.relation, predicted: pred, evidence: edge.evidence || '', ...((soft || edge.certainty === 'possible') ? { certainty: 'possible' } : {}) });
      edge.target = node.id;
      edge.relation = 'causes';
      edge.evidence = why || '';
      if (soft) { edge.certainty = 'possible'; edge.predicted = true; } else if (edge.certainty === 'possible') delete edge.certainty;
      return node;
    }

    function rmApplyBridges(map) {
      if (!map || !Array.isArray(map.edges)) return 0;
      const norm = t => String(t || '').replace(/[\s・、（）()]/g, '');
      let added = 0;
      const ctx = map.nodes.filter(n => n.type === 'disease' || n.type === 'treatment').map(n => n.label).join(' ');
      map.edges.slice().forEach(e => {
        if (e.relation === 'treats' || e.noBridge) return;
        const a = map.nodes.find(n => n.id === e.source), b = map.nodes.find(n => n.id === e.target);
        if (!a || !b || a.added || b.added) return;
        const rule = RM_BRIDGE_RULES.find(r => r.s.test(a.label) && r.t.test(b.label) && (!r.ctx || r.ctx.test(ctx)));
        if (!rule) return;
        const key = norm(rule.step);
        const same = map.nodes.find(n => norm(n.label) === key);
        if (same) {

          if (same.added && map.edges.some(x => x.source === a.id && x.target === same.id) && !map.edges.some(x => x.source === same.id && x.target === b.id)) {
            e.source = same.id; e.relation = e.relation === 'treats' ? 'causes' : e.relation;

            if (b.observed !== false && !['future_risk', 'nursing_problem'].includes(b.type) && same.observed === false) {
              same.observed = true; e.predicted = false;
              map.edges.forEach(x => { if (x.source === a.id && x.target === same.id) x.predicted = false; });
            }
          }
          return;
        }
        if (rmInsertBetween(map, e, rule.step, { why: rule.why, soft: !!rule.soft && !a.moveRelated })) added++;
      });
      return added;
    }

    function rmHideAdded(map) {
      const added = map.nodes.filter(n => n.added);
      if (!added.length) return 0;
      const old = map.addedStash && typeof map.addedStash === 'object' ? map.addedStash : null;
      const stash = { nodes: old ? old.nodes.slice() : [], edges: old ? old.edges.slice() : [], created: old ? old.created.slice() : [],
        positions: Object.fromEntries(map.nodes.map(n => [n.id, { x: n.x, y: n.y, attachTo: n.attachTo || null }])), bands: map.bands || [], headers: map.headers || [] };
      const created = new Set(stash.created);
      added.forEach(x => {
        const ins = map.edges.filter(e => e.target === x.id), outs = map.edges.filter(e => e.source === x.id);
        ins.forEach(i => outs.forEach(o => {
          if (i.source === o.target || map.edges.some(e => e.source === i.source && e.target === o.target)) return;
          const ne = { id: rmNewId('e'), source: i.source, target: o.target, relation: o.relation, predicted: !!(i.predicted || o.predicted), evidence: o.evidence || i.evidence || '' };
          map.edges.push(ne); created.add(ne.id);
        }));
        [...ins, ...outs].forEach(e => { if (created.has(e.id)) created.delete(e.id); else stash.edges.push(e); });
        map.edges = map.edges.filter(e => e.source !== x.id && e.target !== x.id);
        map.nodes = map.nodes.filter(n => n !== x);
        stash.nodes.push(x);
      });
      stash.created = [...created];
      map.addedStash = stash;
      layoutRelationMap(map);
      return added.length;
    }

    function rmShowAdded(map) {
      const st = map.addedStash;
      delete map.addedStash;
      if (!st || !Array.isArray(st.nodes) || !st.nodes.length) return 0;
      const created = new Set(st.created || []);
      map.edges = map.edges.filter(e => !created.has(e.id));
      const ids = new Set(map.nodes.map(n => n.id));
      st.nodes.forEach(n => { if (n && !ids.has(n.id)) { map.nodes.push(n); ids.add(n.id); } });
      (st.edges || []).forEach(e => { if (e && ids.has(e.source) && ids.has(e.target) && !map.edges.some(x => x.id === e.id || (x.source === e.source && x.target === e.target))) map.edges.push(e); });

      let changed = true;
      while (changed) {
        changed = false;
        map.nodes.filter(n => n.added).forEach(n => {
          if (map.edges.some(e => e.target === n.id) && map.edges.some(e => e.source === n.id)) return;
          map.nodes = map.nodes.filter(x => x !== n); map.edges = map.edges.filter(e => e.source !== n.id && e.target !== n.id); changed = true;
        });
      }
      const clean = normalizeRelationMap({ ...map, version: 2 });
      map.nodes = clean.nodes; map.edges = clean.edges;

      const pos = st.positions || {};
      if (map.nodes.every(n => pos[n.id])) {
        map.nodes.forEach(n => { n.x = pos[n.id].x; n.y = pos[n.id].y; if (pos[n.id].attachTo) n.attachTo = pos[n.id].attachTo; else delete n.attachTo; });
        map.bands = st.bands || []; map.headers = st.headers || [];
      } else layoutRelationMap(map);
      return map.nodes.filter(n => n.added).length;
    }

    function rmToggleAdded() {
      const map = rmMap();
      if (!map || !map.nodes.length) return;
      if (map.nodes.some(n => n.added)) { let n = 0; rmMutate(m => { n = rmHideAdded(m); }); showToast(`＋補足を隠しました（${n}個）。もう一度押すと戻ります`, 'info'); }
      else if (map.addedStash) { let n = 0; rmMutate(m => { n = rmShowAdded(m); }); showToast(`＋補足を表示しました（${n}個）`, 'success'); }
      else rmBridgeAll();
      rmRenderToolbarState();
    }

    function rmBridgeAll() {
      const map = rmMap();
      if (!map || !map.edges.length) return;
      let n = 0;
      rmMutate(m => { n = rmApplyBridges(m); if (n) layoutRelationMap(m); }, { render: true });
      if (n) showToast(`矢印の間に${n}個の過程を補いました（紫の「＋補足」の四角）。合っているか確かめてください。「元に戻す」で戻せます`, 'success', 7000);
      else showToast('決まった知識で補える所は見つかりませんでした。手で四角を足すこともできます', 'info', 6000);
    }

    async function rmBridgeEdgeManual(edgeId) {
      const map = rmMap();
      const e = map && map.edges.find(x => x.id === edgeId);
      if (!e) return;
      const a = rmNodeById(map, e.source), b = rmNodeById(map, e.target);
      const v = await openDialog({ title: '矢印の間に過程を入れる', message: `「${rmDisplayLabel(a)}」→［ここ］→「${rmDisplayLabel(b)}」`, inputValue: '', placeholder: '例：発痛物質の放出', confirmLabel: '入れる' });
      if (v === null || v === undefined || !String(v).trim()) return;
      let node = null;
      rmMutate(m => { const x = m.edges.find(y => y.id === edgeId); node = rmInsertBetween(m, x, String(v).trim()); if (node) { node.source = 'user'; layoutRelationMap(m); } });
      if (!node) showToast('これ以上四角を増やせません（上限です）', 'warn');
      else rmSelect({ type: 'node', id: node.id });
    }

    const rmState = { patientId: null, selected: null, connectFrom: null, zoom: 1, undo: [], redo: [], drag: null, lastTap: null, problemsOpen: false, moreOpen: false, focusProblem: null, textView: false };
    function rmMap(cp = getCurrentPatient()) {
      if (!cp) return null;
      if (cp.relationMap?.patientId && cp.relationMap.patientId !== cp.id) return null;
      if (cp.relationMap && !cp.relationMap.__normalized) {
        const m = normalizeRelationMap(cp.relationMap);
        if (!m || (m.patientId && m.patientId !== cp.id)) {
          showToast('この関連図は現在の形式または患者情報と一致しません。元のデータは保持しています', 'error');
          return null;
        }
        rmPrepareClinicalMap(m, cp);
        if (m.nodes.length && m.layoutStyle !== RM_LAYOUT_STYLE) layoutRelationMap(m);
        Object.defineProperty(m, '__normalized', { value: true, enumerable: false, configurable: true });
        cp.relationMap = m;

      }
      return cp.relationMap || null;
    }
    // Histories remain separate for each patient for the lifetime of this page.
    const rmPatientHistories = new Map();
    function rmSelectHistory(cp) {
      if (rmState.patientId === cp.id) return;
      if (rmState.patientId) rmPatientHistories.set(rmState.patientId, { undo: rmState.undo, redo: rmState.redo, expected: rmState.historyExpected });
      const history = rmPatientHistories.get(cp.id);
      rmState.patientId = cp.id;
      rmState.undo = history?.undo || [];
      rmState.redo = history?.redo || [];
      rmState.historyExpected = history?.expected ?? rmSnapshot(cp);
    }
    function rmSnapshot(cp) { return JSON.stringify(cp.relationMap || null); }
    function rmPushUndo(cp) {
      rmSelectHistory(cp);
      if (rmState.historyExpected !== rmSnapshot(cp)) { rmState.undo = []; rmState.redo = []; }
      rmState.undo.push(rmSnapshot(cp));
      if (rmState.undo.length > RM_UNDO_MAX) rmState.undo.shift();
      rmState.redo = [];
    }
    function rmCommit(cp, map, { pushUndo = false, render = true } = {}) {

      if (cp.id === rmState.patientId) rmState.focusProblem = null;

      if (pushUndo && cp.id === rmState.patientId && cp.id === getCurrentPatient().id) rmPushUndo(cp);
      if (map) {
        rmPrepareClinicalMap(map, cp);
        map.updatedAt = new Date().toISOString();
        Object.defineProperty(map, '__normalized', { value: true, enumerable: false, configurable: true });
      }
      cp.relationMap = map;
      if (cp.id === rmState.patientId) rmState.historyExpected = rmSnapshot(cp);
      if (cp.id === getCurrentPatient().id) persistData();
      else { cp.updatedAt = new Date().toISOString(); if (typeof schedulePatientSync === 'function') schedulePatientSync(cp.id); if (typeof savePatientsLocally === 'function') savePatientsLocally(); }
      if (render && cp.id === getCurrentPatient().id) renderRelationMap();
    }
    async function rmConfirmReplace(cp) {
      const m = rmMap(cp);
      if (!m || !m.nodes.length) return true;
      const ok = await openDialog({ title: '今の関連図を作り直しますか？', message: '今の関連図（手で直した所も含む）は、新しく作った図に置き換わります。作ったあとも「元に戻す」で前の図に戻せます。', confirmLabel: '作り直す' });
      return ok === true;
    }
    async function rmBuild() {
      const cp = getCurrentPatient();
      if (!(cp.items || []).some(i => i.type !== 'unnecessary')) { showToast('先に「分類開始」で記録をカードに分けてください', 'warn'); return; }
      if (!(await rmConfirmReplace(cp))) return;
      const map = buildRelationMapFromRecord(cp);
      if (!map.nodes.length) { showToast('記録から関連図に使える情報が見つかりませんでした。「追加」で手で作ってください', 'warn'); return; }
      rmCommit(cp, map, { pushUndo: true });
      // v.273: 作り直した関連図に、古い自動作成の看護計画をそろえる（手で書いた・直した計画と実施記録のある計画は変えない）
      try { if (typeof autoBuildCarePlans === 'function') autoBuildCarePlans(cp); } catch (e) { console.warn(e); }
      rmZoom('fit-readable');
      const nAdded = map.nodes.filter(n => n.added).length;
      showToast(`記録から関連図を作りました（${map.nodes.length}個${nAdded ? `・うち紫の「＋補足」${nAdded}個は矢印の間に補った過程` : ''}）。病態のつながりを確かめて直してください`, 'success', 8000);
    }

    // v.134: build the relation map / genogram / map-derived care plans automatically when a view opens (no button press needed)
    window.autoPrepareFromRecord = function(view) {
      try {
        const cp = getCurrentPatient();
        if (!cp || !(cp.items || []).some(i => i.type !== 'unnecessary')) return;
        if ((view === 'relation' || view === 'careplan') && !(cp.relationMap && cp.relationMap.nodes && cp.relationMap.nodes.length)) {
          const map = buildRelationMapFromRecord(cp);
          if (map && map.nodes.length) { try { rmImportClinicalEntities(map, cp, { looseDrugs: false }); } catch (e) { /* keep the base map */ } rmCommit(cp, map, { pushUndo: false, render: false }); }
        }
        if (view === 'careplan' && cp.relationMap && typeof importCarePlansFromMap === 'function') {
          if (typeof autoBuildCarePlans === 'function') autoBuildCarePlans(cp, { notify: false });
        }
        if (view === 'genogram' && !cp.genogram) {
          const g = ggBuild(cp);
          if (ggLive(g).length > 1) ggCommit(cp, g, { push: false });
        }
      } catch (e) { console.warn('auto prepare failed', e); }
    };

    function rmNodeById(map, id) { return map.nodes.find(n => n.id === id) || null; }
    function renderRelationMap() {
      const view = document.getElementById('view-relation');
      if (!view) return;
      const cp = getCurrentPatient();
      if (rmState.textDefault === undefined) { rmState.textDefault = true; try { if (window.matchMedia('(max-width:640px)').matches) rmState.textView = true; } catch (e) {} }
      if (rmState.patientId !== cp.id) { rmSelectHistory(cp); rmState.selected = null; rmState.connectFrom = null; rmState.focusProblem = null; }
      const map = rmMap(cp);
      const wrap = document.getElementById('rm-canvas-wrap');
      const empty = document.getElementById('rm-empty');
      const has = !!(map && map.nodes.length);
      if (empty) empty.classList.toggle('hidden', has);
      if (wrap) {
        wrap.classList.toggle('hidden', !has || rmState.textView);
        const keep = { left: wrap.scrollLeft, top: wrap.scrollTop };
        const fresh = !wrap.querySelector('svg');

        const focusSub = has && rmState.focusProblem ? rmProblemSubmap(map, rmState.focusProblem) : null;
        if (has && rmState.focusProblem && !focusSub) rmState.focusProblem = null;
        view.classList.toggle('rm-focus-view', !!focusSub);
        wrap.innerHTML = has ? `<div class="rm-stage">${focusSub ? relationMapSvg(focusSub, { interactive: false, screen: true, zoom: rmState.zoom, title: `${cp.title || ''}の関連図（看護問題ごと）` }).replace('<svg ', '<svg data-focus="1" class="rm-svg rm-svg-focus" ').replace('class="rm-svg" ', '') : relationMapSvg(map, { interactive: true, zoom: rmState.zoom, title: `${cp.title || ''}の関連図` })}</div>` : '';
        if (has && fresh) rmScrollToMapStart(wrap);
        else { wrap.scrollLeft = keep.left; wrap.scrollTop = keep.top; }
        wrap.classList.toggle('is-connecting', !!rmState.connectFrom);
        if (has) rmApplySelectionClasses();
      }
      const textView = document.getElementById('rm-text-view');
      if (textView) { textView.classList.toggle('hidden', !has || !rmState.textView); textView.innerHTML = has && rmState.textView ? relationMapTextHtml(map, cp) : ''; /* v.234: 一覧表示を開いていないときは作らない（重い） */ }
      const textToggle = view.querySelector('[data-rm-action="toggle-text"]');
      if (textToggle) { textToggle.setAttribute('aria-pressed', String(rmState.textView)); textToggle.textContent = rmState.textView ? '図で表示' : '一覧表示'; }
      rmRenderProblemList(map);
      const legend = document.getElementById('rm-legend');
      if (legend && !legend.dataset.ready) { legend.innerHTML = rmLegendHtml(); legend.dataset.ready = '1'; }
      const info = document.getElementById('rm-info');
      if (info) info.textContent = has ? `${map.nodes.length}個の四角・${map.edges.length}本の矢印・看護問題${map.nodes.filter(n => n.type === 'nursing_problem').length}個${map.updatedAt ? `（最終更新 ${new Date(map.updatedAt).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}）` : ''}` : '';
      rmRenderSelectionBar();
      rmRenderToolbarState();
      const conflictBtn = document.getElementById('rm-conflict-button');
      if (conflictBtn) conflictBtn.classList.toggle('hidden', !(typeof hasRelationMapConflict === 'function' && hasRelationMapConflict(cp.id)));
      const backupBtn = document.getElementById('rm-backup-button');
      if (backupBtn) { try { backupBtn.classList.toggle('hidden', !localStorage.getItem(`nursing_relation_map_conflict_${cp.id}`)); } catch (e) { backupBtn.classList.add('hidden'); } }
    }

    function rmRenderProblemList(map) {
      const box = document.getElementById('rm-problems');
      if (!box) return;
      const probs = map ? map.nodes.filter(n => n.type === 'nursing_problem').sort((a, b) => (a.priority || 999) - (b.priority || 999)) : [];
      if (!probs.length) rmState.problemsOpen = false;
      const open = !!rmState.problemsOpen;
      box.classList.toggle('hidden', !open);
      document.querySelectorAll('#view-relation [data-rm-action="toggle-problems"]').forEach(b => {
        b.setAttribute('aria-expanded', open ? 'true' : 'false');
        b.disabled = !probs.length;
        const c = b.querySelector('.rm-prob-count');
        if (c) c.textContent = probs.length ? String(probs.length) : '';
      });

      box.innerHTML = open ? `<span class="rm-problems-title">看護問題を選ぶ（複数選択できます）</span>`
        + `<button type="button" role="menuitem" class="rm-prob-all${rmState.focusProblem ? '' : ' is-on'}" data-rm-action="focus-all">すべての流れ（全体の図）</button>`
        + `<button type="button" role="menuitem" class="rm-prob-apply btn btn-outline text-[11px] py-1" data-rm-action="focus-apply" ${rmPendingIds().size ? '' : 'disabled'}>選んだ ${rmPendingIds().size} 件の図を表示</button>`
        + probs.map(n => `<button type="button" role="menuitem" class="rm-prob-btn${/リスク|可能性|おそれ|危険/.test(n.label) ? ' is-risk' : ''}${rmPendingIds().has(n.id) ? ' is-on' : ''}" data-rm-action="focus-problem" aria-pressed="${rmPendingIds().has(n.id)}" data-node-id="${escapeHtml(n.id)}" title="${escapeHtml(n.note ? `${n.note}（この看護問題へつながる流れだけを表示します）` : 'この看護問題へつながる流れだけを表示します')}"><span aria-hidden="true">${Array.isArray(rmState.focusProblem) && rmState.focusProblem.includes(n.id) ? '✓ ' : ''}</span>${escapeHtml(rmDisplayLabel(n))}${n.note ? `<small class="rm-prob-note">${escapeHtml(n.note)}</small>` : ''}</button>`).join('') + '<button type="button" class="btn btn-primary" data-rm-action="focus-apply">選択した問題の図を表示</button>' : '';
    }

    function rmShowCtx(e) {
      const box = document.getElementById('rm-ctx');
      const map = rmMap();
      if (!box) return;
      const g = e.target.closest('.rm-node'), l = !g && e.target.closest('.rm-link');
      const item = (act, html, extra = '') => `<button type="button" role="menuitem" class="rm-ctx-item${extra}" data-rm-action="${act}">${html}</button>`;
      let html = '';
      if (g && map) {
        const n = rmNodeById(map, g.dataset.nodeId);
        if (!n) return;
        rmSelect({ type: 'node', id: n.id });
        const prob = n.type === 'nursing_problem';
        html = `<div class="rm-ctx-title">${escapeHtml(rmShorten(rmDisplayLabel(n), 22))}</div>`
          + item('edit-node', '<i class="fa-solid fa-pen"></i> 文字を編集')
          + (prob ? item('edit-note', '<i class="fa-solid fa-comment-dots"></i> 補足（説明）を編集') : '')
          + item('connect', '<i class="fa-solid fa-arrow-right-long"></i> ここから矢印でつなぐ')
          + item('toggle-observed', n.observed === false ? '<i class="fa-solid fa-check"></i> 事実にする' : '<i class="fa-solid fa-ellipsis"></i> 予測にする（破線）')
          + (prob ? item('priority-up', '<i class="fa-solid fa-arrow-up"></i> 優先度を上げる') + item('priority-down', '<i class="fa-solid fa-arrow-down"></i> 優先度を下げる') : '')
          + (n.evidence ? item('node-evidence', '<i class="fa-solid fa-circle-info"></i> 根拠') : '')
          + item('delete', '<i class="fa-solid fa-trash"></i> 削除', ' rm-danger');
      } else if (l && map) {
        const ed = map.edges.find(x => x.id === l.dataset.linkId);
        if (!ed) return;
        rmSelect({ type: 'edge', id: ed.id });
        html = '<div class="rm-ctx-title">矢印</div>'
          + item('reverse', '<i class="fa-solid fa-right-left"></i> 向きを逆にする')
          + item('toggle-predicted', ed.predicted ? '<i class="fa-solid fa-check"></i> 事実にする（実線）' : '<i class="fa-solid fa-ellipsis"></i> 予測にする（破線）')
          + item('mid-add', '<i class="fa-solid fa-plus"></i> 間に四角を入れる')
          + item('delete', '<i class="fa-solid fa-trash"></i> 削除', ' rm-danger');
      } else {
        rmSelect(null);
        rmState.ctxPoint = rmClientToMap(e);
        html = '<div class="rm-ctx-title">ここに四角を追加</div>' + RM_TYPES.map(t => `<button type="button" role="menuitem" class="rm-ctx-item" data-rm-action="ctx-add" data-kind="${t.key}"><span class="rm-ctx-swatch${t.shape === 'ellipse' ? ' is-ellipse' : ''}" style="background:${t.fill};border-color:${t.stroke}"></span>${escapeHtml(t.label)}</button>`).join('');
      }
      box.innerHTML = html;
      box.classList.remove('hidden');
      const w = box.offsetWidth, h = box.offsetHeight;
      box.style.left = `${Math.max(6, Math.min(e.clientX, window.innerWidth - w - 6))}px`;
      box.style.top = `${Math.max(6, Math.min(e.clientY, window.innerHeight - h - 6))}px`;
      box.querySelector('.rm-ctx-item')?.focus({ preventScroll: true });
    }
    function rmHideCtx() { const box = document.getElementById('rm-ctx'); if (box && !box.classList.contains('hidden')) { box.classList.add('hidden'); box.innerHTML = ''; } }

    function rmSetMoreOpen(open, returnFocus = false) {
      rmState.moreOpen = !!open;
      const box = document.getElementById('rm-more');
      if (box) box.classList.toggle('hidden', !rmState.moreOpen);
      document.querySelectorAll('#view-relation [data-rm-action="toggle-more"]').forEach(b => b.setAttribute('aria-expanded', rmState.moreOpen ? 'true' : 'false'));
      if (open) box?.querySelector('button:not([disabled])')?.focus();
      else if (returnFocus) document.querySelector('#view-relation [data-rm-action="toggle-more"]')?.focus();
    }
    function rmSetProblemsOpen(open) {
      rmState.problemsOpen = !!open; if (!open) rmState.pendingFocus = null;
      rmRenderProblemList(rmMap());
    }
    function rmScrollToNode(id) {
      const wrap = document.getElementById('rm-canvas-wrap');
      const g = wrap && wrap.querySelector(`.rm-node[data-node-id="${rmCssEsc(id)}"]`);
      if (!g) return;
      const r = g.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
      wrap.scrollLeft += (r.left + r.width / 2) - (wr.left + wrap.clientWidth / 2);
      wrap.scrollTop += (r.top + r.height / 2) - (wr.top + wrap.clientHeight / 2);
    }
    function rmDragRoutes(map) {
      const rects = new Map(map.nodes.map(n => [n.id, rmRect(n)]));
      return map.edges.flatMap(edge => {
        const a = rects.get(edge.source), b = rects.get(edge.target);
        if (!a || !b) return [];
        const right = b.cx >= a.cx;
        const sx = right ? a.x2 : a.x1, tx = right ? b.x1 : b.x2;
        const mid = (sx + tx) / 2;
        const pts = [[sx, a.cy], [mid, a.cy], [mid, b.cy], [tx, b.cy]];
        const segs = pts.slice(1).map((p, k) => ({ x1: pts[k][0], y1: pts[k][1], x2: p[0], y2: p[1], cross: [] }));
        return [{ edge, pts, segs }];
      });
    }
    function rmRenderEdgesOnly(map, fast = false) {
      const g = document.querySelector('#rm-canvas-wrap .rm-links');
      if (g) g.innerHTML = rmEdgesSvg(map, { interactive: true, markerPrefix: g.closest('svg').dataset.markerPrefix, zoom: rmState.zoom, fast });
    }
    function rmRenderToolbarState() {
      const set = (act, dis) => { const b = document.querySelector(`[data-rm-action="${act}"]`); if (b) b.disabled = dis; };
      set('undo', !rmState.undo.length);
      set('redo', !rmState.redo.length);
      const map = rmMap();
      const has = !!(map && map.nodes.length);
      document.querySelectorAll('[data-rm-needs-map]').forEach(b => { b.disabled = !has; });
      const tg = document.querySelector('[data-rm-action="toggle-added"]');
      if (tg) {
        const on = !!(map && map.nodes.some(n => n.added)), hidden = !!(map && map.addedStash);
        tg.setAttribute('aria-pressed', on ? 'true' : 'false');
        tg.classList.toggle('is-on', on);
        tg.innerHTML = `<i class="fa-solid ${on ? 'fa-eye' : 'fa-eye-slash'}"></i> 補足：${on ? 'あり' : 'なし'}`;
        tg.title = `矢印の間に補った過程の表示を切り替えます${hidden && !on ? `（${map.addedStash.nodes.length}個を隠しています）` : ''}`;
      }
    }
    function rmCssEsc(id) { return (typeof CSS !== 'undefined' && CSS.escape) ? CSS.escape(String(id)) : String(id).replace(/["\\]/g, '\\$&'); }
    function rmApplySelectionClasses() {
      const wrap = document.getElementById('rm-canvas-wrap');
      if (!wrap) return;
      const sel = rmState.selected;
      wrap.querySelectorAll('.rm-node').forEach(g => {
        g.classList.toggle('is-selected', !!sel && sel.type === 'node' && sel.id === g.dataset.nodeId);
        g.classList.toggle('is-connect-from', rmState.connectFrom === g.dataset.nodeId);
      });
      wrap.querySelectorAll('.rm-link').forEach(g => g.classList.toggle('is-selected', !!sel && sel.type === 'edge' && sel.id === g.dataset.linkId));
      wrap.classList.toggle('is-connecting', !!rmState.connectFrom);

      const map = rmMap();
      const svg = wrap.querySelector('svg');
      if (!svg || !map) return;
      const path = new Set();
      const pathEdges = new Set();
      if (sel && sel.type === 'node' && !rmState.connectFrom) {
        const walk = (start, up) => {
          const st = [start]; const seen = new Set([start]);
          while (st.length) {
            const id = st.pop(); path.add(id);
            map.edges.forEach(e => {
              // 原因側へたどるとき、治療・手術はその治療の対象（疾患など）とその原因側も一連として見せる
              const next = up ? (e.target === id ? e.source : (e.relation === 'treats' && e.source === id ? e.target : null)) : (e.source === id ? e.target : null);
              if (!next) return;
              pathEdges.add(e.id);
              if (!seen.has(next)) { seen.add(next); st.push(next); }
            });
          }
        };
        // v.295: 矢印の向きで途切れないよう、押した四角から先（結果・看護問題）へたどり、
        // たどり着いた先それぞれの原因側もすべて表示する（同じ看護問題へつながる一連の流れを全部見せる）
        walk(sel.id, false);
        const down = [...path];
        down.forEach(id => walk(id, true));
        map.nodes.forEach(n => { if (n.attachTo && path.has(n.attachTo)) path.add(n.id); });
        map.edges.forEach(e => { if (path.has(e.source) && path.has(e.target)) pathEdges.add(e.id); });
      } else if (sel && sel.type === 'edge') {
        const e = map.edges.find(x => x.id === sel.id);
        if (e) { path.add(e.source); path.add(e.target); pathEdges.add(e.id); }
      }
      svg.classList.toggle('rm-focus', path.size > 0);
      wrap.querySelectorAll('.rm-node').forEach(g => g.classList.toggle('is-path', path.has(g.dataset.nodeId)));
      wrap.querySelectorAll('.rm-link').forEach(g => g.classList.toggle('is-path', pathEdges.has(g.dataset.linkId)));
    }
    function rmSelect(sel) { rmState.selected = sel; rmApplySelectionClasses(); rmRenderSelectionBar(); }
    // v.232: 看護問題を複数選ぶとき、1つ選ぶたびに図全体を描き直すと重い。選択は「仮の選択」として一覧の表示だけ更新し、「図を表示」で1回だけ描く。
    function rmPendingIds() {
      if (rmState.pendingFocus) return rmState.pendingFocus;
      const cur = rmState.focusProblem;
      return new Set(Array.isArray(cur) ? cur : cur ? [cur] : []);
    }
    function rmFocusProblems(ids) {
      rmState.pendingFocus = null;
      rmState.focusProblem = ids && ids.length ? [...new Set(ids)] : null;
      rmState.selected = null; rmState.connectFrom = null; rmState.lastTap = null;
      renderRelationMap(); rmZoom('fit-readable');
    }
    function rmBtn(act, html, cls = 'btn-outline') { return `<button type="button" class="btn ${cls} text-[11px] py-1" data-rm-action="${act}">${html}</button>`; }
    function rmRenderSelectionBar() {
      const bar = document.getElementById('rm-selection-bar');
      if (!bar) return;
      const map = rmMap();
      const sel = rmState.selected;
      if (rmState.focusProblem && map) {
        const ids = Array.isArray(rmState.focusProblem) ? rmState.focusProblem : [rmState.focusProblem];
        const labels = ids.map(id => rmNodeById(map, id)).filter(Boolean).map(rmDisplayLabel);
        bar.innerHTML = `<span class="rm-sel-label"><i class="fa-solid fa-filter"></i> ${escapeHtml(labels.join('・'))} の関連図</span>${rmBtn('focus-all', '<i class="fa-solid fa-diagram-project"></i> 全体の図に戻す', 'btn-primary')}`;
        return;
      }
      if (rmState.connectFrom) {
        bar.innerHTML = `<span class="rm-sel-label"><i class="fa-solid fa-arrow-right-long"></i> 矢印の行き先の四角を押してください（治療からなら「治療 → 対象」になります）</span>${rmBtn('cancel-connect', 'やめる（Esc）')}`;
        return;
      }

      if (!map || !sel) { bar.innerHTML = '<span class="rm-sel-hint"><details class="rm-help"><summary>図の操作方法</summary><div>看護問題を押すと、発症要因・疾患・治療を含む流れを表示します。看護問題を編集するには右クリック（スマホは長押し）してください。その他の四角を押すと、文字の編集・種類・事実／予測・矢印でつなぐ・削除ができます（2回続けて押すと文字の編集）。矢印（線）を押すと、<b>向きを逆にする</b>・種類・事実／予測・「なぜ？」が選べます。<br><b>図を動かす</b>：何もない所をドラッグ（スマホは指でスワイプ）。<b>拡大・縮小</b>：右下の ＋・－、2本指で広げる・つまむ、または左クリックを押したまま（または Ctrl を押しながら）ホイール。スマホで四角を動かすときは、一度タップして選んでからドラッグします。</div></details></span>'; return; }
      if (sel.type === 'node') {
        const n = rmNodeById(map, sel.id);
        if (!n) { rmState.selected = null; return rmRenderSelectionBar(); }
        const prob = n.type === 'nursing_problem';
        bar.innerHTML = `<span class="rm-sel-label">選んだ四角</span>
          ${rmBtn('edit-node', '<i class="fa-solid fa-pen"></i> 文字を編集')}
          ${prob ? rmBtn('edit-note', '<i class="fa-solid fa-comment-dots"></i> 補足（説明）') : ''}
          <label class="rm-kind-select"><span class="sr-only">種類</span><select class="field text-[11px] py-1" data-rm-action="kind">${RM_TYPES.map(t => `<option value="${t.key}"${t.key === n.type ? ' selected' : ''}>${escapeHtml(t.label)}</option>`).join('')}</select></label>
          <label class="rm-kind-select">情報の状態<select class="field" data-rm-action="status">${Object.entries(RM_STATUSES).map(([key, label]) => `<option value="${key}"${key === rmEpistemicStatus(n) ? ' selected' : ''}${(n.source === 'knowledge' || n.added) && key !== 'inferred' || n.type === 'future_risk' && key !== 'predicted' ? ' disabled' : ''}>${label}</option>`).join('')}</select></label>
          <label class="rm-kind-select">確からしさ<select class="field" data-rm-action="certainty">${Object.entries(RM_CERTAINTIES).map(([key, label]) => `<option value="${key}"${key === n.certainty ? ' selected' : ''}>${label}</option>`).join('')}</select></label>
          ${n.type === 'medication' ? `<label class="rm-kind-select">薬剤の状態<select class="field" data-rm-action="medication-event">${Object.entries({ unknown: '状態未確認', order: '処方・指示', administered: '投与済み', reported: '申告', stopped: '中止' }).map(([key, label]) => `<option value="${key}"${key === n.medication?.eventType ? ' selected' : ''}>${label}</option>`).join('')}</select></label>` : ''}
          ${prob ? rmBtn('open-focus', '<i class="fa-solid fa-table-list"></i> 重点アセスメント') : ''}
          ${prob ? `${rmBtn('priority-up', '<i class="fa-solid fa-arrow-up"></i> 優先度を上げる')}${rmBtn('priority-down', '<i class="fa-solid fa-arrow-down"></i> 下げる')}` : ''}
          ${rmBtn('connect', '<i class="fa-solid fa-arrow-right-long"></i> ここから矢印でつなぐ', 'btn-primary')}
          ${n.evidence ? rmBtn('node-evidence', '<i class="fa-solid fa-circle-info"></i> 根拠') : ''}
          ${n.itemIds && n.itemIds.length ? rmBtn('show-card', '<i class="fa-solid fa-table-cells-large"></i> 元のカード') : ''}
          ${rmBtn('delete', '<i class="fa-solid fa-trash"></i> 削除', 'btn-outline rm-danger')}`;
      } else {
        const e = map.edges.find(x => x.id === sel.id);
        if (!e) { rmState.selected = null; return rmRenderSelectionBar(); }
        bar.innerHTML = `<span class="rm-sel-label">選んだ矢印</span>
          <label class="rm-kind-select"><span class="sr-only">矢印の意味</span><select class="field text-[11px] py-1" data-rm-action="relation">${RM_RELATIONS.map(r => `<option value="${r.key}"${r.key === e.relation ? ' selected' : ''}>${escapeHtml(r.label)}</option>`).join('')}</select></label>
          <label class="rm-kind-select">確からしさ<select class="field" data-rm-action="certainty">${Object.entries(RM_CERTAINTIES).map(([key, label]) => `<option value="${key}"${key === e.certainty ? ' selected' : ''}>${label}</option>`).join('')}</select></label>
          ${rmBtn('toggle-predicted', e.predicted ? '事実にする（実線）' : '予測にする（破線）')}
          ${rmBtn('mid-add', '<i class="fa-solid fa-plus"></i> 間に四角を入れる')}
          ${rmBtn('reverse', '<i class="fa-solid fa-right-left"></i> 向きを逆にする', 'btn-primary')}
          ${rmBtn('delete', '<i class="fa-solid fa-trash"></i> 削除', 'btn-outline rm-danger')}`;
      }
    }

    function rmMutate(fn, { message, render = true } = {}) {
      const cp = getCurrentPatient();
      const map = rmMap(cp);
      if (!map) return;
      rmPushUndo(cp);
      fn(map);
      rmCommit(cp, map, { render });
      if (message) showToast(message, 'success');
    }
    async function rmEditNodeText(id) {
      const map = rmMap();
      const n = map && rmNodeById(map, id);
      if (!n) return;
      const v = await openDialog({ title: '四角の文字を編集', inputValue: n.label, placeholder: '例：深呼吸・咳嗽の抑制', confirmLabel: '更新する' });
      if (v === null || v === undefined) return;
      const t = String(v).trim().replace(/^#\s*\d+\s*/, '');
      if (!t) { showToast('空にはできません。消すときは「削除」を使ってください', 'warn'); return; }
      rmMutate(m => { const x = rmNodeById(m, id); if (x) {
        x.label = t.slice(0, RM_TEXT_MAX * 2); if (x.source === 'knowledge' || x.source === 'ai') x.source = 'user';

        if (x.type === 'nursing_problem' && rmPlainNote(x.label)) x.note = rmPlainNote(x.label);
      } });
    }

    async function rmEditNodeNote(id) {
      const map = rmMap();
      const n = map && rmNodeById(map, id);
      if (!n || n.type !== 'nursing_problem') return;
      const v = await openDialog({ title: '看護問題の補足（患者の状態をそのまま書いた説明）', inputValue: n.note || '', placeholder: '例：痰をうまく出せず、気道に分泌物がたまっている（空にすると補足を消します）', confirmLabel: '更新する' });
      if (v === null || v === undefined) return;
      const t = String(v).trim().slice(0, RM_NOTE_MAX);
      rmMutate(m => { const x = rmNodeById(m, id); if (x) { if (t) x.note = t; else delete x.note; } });
    }
    async function rmAddNode(type, at = null) {
      const t = RM_TYPE_BY_KEY.get(type) || RM_TYPE_BY_KEY.get('pathophysiology');
      const v = await openDialog({ title: `「${t.label}」の四角を追加`, inputValue: '', placeholder: type === 'nursing_problem' ? '例：非効果的気道浄化' : type === 'lab' ? '例：WBC 11600/μL' : type === 'treatment' ? '例：酸素投与' : '文字を入力', confirmLabel: '追加する' });
      if (v === null || v === undefined || !String(v).trim()) return;
      const cp = getCurrentPatient();
      const map = rmMap(cp) || { version: 2, nodes: [], edges: [], headers: [], source: 'manual', createdAt: new Date().toISOString() };
      if (map.nodes.length >= RM_MAX_NODES) { showToast(`四角は${RM_MAX_NODES}個までです`, 'warn'); return; }
      rmPushUndo(cp);
      const wrap = document.getElementById('rm-canvas-wrap');
      let x = 0, y = 0;
      if (map.nodes.length && wrap && !wrap.classList.contains('hidden')) {
        const b = rmBounds(map);
        x = b.x + (wrap.scrollLeft + wrap.clientWidth / 2) / rmState.zoom - RM_RECT_W / 2;
        y = b.y + (wrap.scrollTop + 60) / rmState.zoom;
        if (type === 'nursing_problem') { const probs = map.nodes.filter(n => n.type === 'nursing_problem'); if (probs.length) { x = probs[0].x; y = Math.max(...probs.map(n => n.y + rmNodeSize(n).h)) + RM_ROW_GAP; } }
      }

      if (at && Number.isFinite(at.x) && Number.isFinite(at.y)) { x = at.x - RM_RECT_W / 2; y = at.y - 20; }
      const priority = type === 'nursing_problem' ? map.nodes.filter(n => n.type === 'nursing_problem').length + 1 : 0;
      const node = { id: rmNewId('n'), type: t.key, label: String(v).trim().replace(/^#\s*\d+\s*/, '').slice(0, RM_TEXT_MAX * 2), evidence: '', observed: type !== 'future_risk', source: 'user', priority, x: Math.round(x), y: Math.round(y), itemIds: [] };
      map.nodes.push(node);
      rmState.selected = { type: 'node', id: node.id };
      rmCommit(cp, map);
      showToast('追加しました。「ここから矢印でつなぐ」で原因・結果につないでください（つながらない四角は浮島になります）', 'info');
    }
    function rmDeleteSelected() {
      const sel = rmState.selected;
      if (!sel) return;
      rmMutate(map => {
        if (sel.type === 'node') {
          map.nodes = map.nodes.filter(n => n.id !== sel.id);
          map.edges = map.edges.filter(e => e.source !== sel.id && e.target !== sel.id);
          rmRenumberProblems(map);
        } else map.edges = map.edges.filter(e => e.id !== sel.id);
      });
      rmState.selected = null;
      renderRelationMap();
      showToast('削除しました（「元に戻す」で戻せます）', 'info');
    }
    function rmConnectTo(targetId) {
      const from = rmState.connectFrom;
      rmState.connectFrom = null;
      if (!from || from === targetId) { rmApplySelectionClasses(); rmRenderSelectionBar(); return; }
      const map = rmMap();
      if (map.edges.some(e => (e.source === from && e.target === targetId) || (e.source === targetId && e.target === from))) { showToast('この2つの間にはもう矢印があります（両向きの矢印は作りません。向きは「向きを逆に」で変えられます）', 'info'); rmApplySelectionClasses(); rmRenderSelectionBar(); return; }
      if (map.edges.length >= RM_MAX_EDGES) { showToast(`矢印は${RM_MAX_EDGES}本までです`, 'warn'); return; }
      const a = rmNodeById(map, from), b = rmNodeById(map, targetId);
      const id = rmNewId('e');
      rmMutate(m => { m.edges.push({ id, source: from, target: targetId, relation: ['treatment', 'medication'].includes(a.type) && !['treatment', 'medication'].includes(b.type) && b.type !== 'nursing_problem' ? 'treats' : ['lab', 'vital'].includes(a.type) ? 'supports' : 'related_to', predicted: b.observed === false, evidence: '' }); });
      rmState.selected = { type: 'edge', id };
      renderRelationMap();
    }
    function rmUndoRedo(redo) {
      const cp = getCurrentPatient();
      rmSelectHistory(cp);
      const from = redo ? rmState.redo : rmState.undo, to = redo ? rmState.undo : rmState.redo;
      if (!from.length) return;
      if (rmState.historyExpected !== rmSnapshot(cp)) {
        showToast('関連図が別の操作で更新されています。現在の図を保護するため元に戻しません', 'warn');
        return;
      }
      const snap = from[from.length - 1];
      let map;
      try {
        const parsed = JSON.parse(snap);
        map = normalizeRelationMap(parsed);
        if (parsed !== null && !map) throw new Error('Invalid history');
      } catch (e) { showToast('履歴を読み込めません。現在の関連図を保持しました', 'warn'); return; }
      to.push(rmSnapshot(cp));
      if (to.length > RM_UNDO_MAX) to.shift();
      from.pop();
      rmState.selected = null; rmState.connectFrom = null;
      rmCommit(cp, map);
      showToast(redo ? 'やり直しました' : '元に戻しました', 'info');
    }
    function rmZoom(factor) {
      if (factor === 'fit' || factor === 'fit-readable') {
        const wrap = document.getElementById('rm-canvas-wrap');
        const map = rmMap();

        if (wrap && map && map.nodes.length) { const b = rmBounds((rmState.focusProblem && rmProblemSubmap(map, rmState.focusProblem)) || map); rmState.zoom = Math.max(factor === 'fit' ? 0.25 : 1.15, Math.min(1.7, Math.min((wrap.clientWidth - 8) / b.w, (wrap.clientHeight - 8) / b.h))); }
        else rmState.zoom = 1;
      } else rmState.zoom = Math.max(0.25, Math.min(2, Math.round(rmState.zoom * factor * 100) / 100));
      renderRelationMap();
      if (factor === 'fit' || factor === 'fit-readable') rmScrollToMapStart(document.getElementById('rm-canvas-wrap'), factor === 'fit');
    }

    function rmScrollToMapStart(wrap, center = false) {
      const svg = wrap && wrap.querySelector('svg');
      if (!svg) return;
      const dx = center ? Math.max(0, (wrap.clientWidth - svg.clientWidth) / 2) : 8;
      const dy = center ? Math.max(0, (wrap.clientHeight - svg.clientHeight) / 2) : 8;
      const r = svg.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
      wrap.scrollLeft = Math.max(0, r.left - wr.left + wrap.scrollLeft - dx);
      wrap.scrollTop = Math.max(0, r.top - wr.top + wrap.scrollTop - dy);

    }

    async function rmClearAll() {
      const map = rmMap();
      if (!map || !map.nodes.length) return;
      const ok = await openDialog({ title: '関連図をすべて消しますか？', message: 'この患者の関連図の四角と矢印をすべて消します。消したあとも「元に戻す」で戻せます（ページを開き直すと戻せなくなります）。', confirmLabel: 'すべて消す', danger: true });
      if (ok !== true) return;
      rmState.selected = null; rmState.connectFrom = null;
      rmCommit(getCurrentPatient(), null, { pushUndo: true });
      showToast('関連図を消しました（「元に戻す」で戻せます）', 'info');
    }
    function rmMoveProblem(id, dir) {
      rmMutate(map => {
        const probs = map.nodes.filter(n => n.type === 'nursing_problem').sort((a, b) => a.priority - b.priority);
        const k = probs.findIndex(n => n.id === id);
        const j = k + dir;
        if (k < 0 || j < 0 || j >= probs.length) return;
        [probs[k], probs[j]] = [probs[j], probs[k]];
        probs.forEach((p, i) => { p.priority = i + 1; });

        const ys = probs.map(p => p.y).sort((a, b) => a - b);
        probs.forEach((p, i) => { p.y = ys[i]; });
      });
    }

    function relationMapPrintHtml(cp, map, { perProblem = false } = {}) {
      const now = new Date().toLocaleString('ja-JP');
      const probs = map.nodes.filter(n => n.type === 'nursing_problem').sort((a, b) => a.priority - b.priority);
      return `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><title>${escapeHtml(`${cp.title || '患者'}_関連図`)}</title><style>
  @page { size: A4 landscape; margin: 8mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  html, body { margin: 0; background: #fff; }
  body { font-family: "Hiragino Kaku Gothic ProN", "Yu Gothic", "Meiryo", sans-serif; color: #1f1d1a; font-size: 9pt; }
  .head { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2pt solid #2c4a3e; padding-bottom: 3pt; margin-bottom: 4pt; }
  .head h1 { font-size: 14pt; margin: 0; }
  .meta { font-size: 8pt; color: #4a463f; text-align: right; }
  .fig svg { display: block; width: 100%; height: auto; max-height: 160mm; }
  .legend { margin-top: 3pt; font-size: 7.5pt; color: #4a463f; display: flex; flex-wrap: wrap; gap: 3pt 10pt; align-items: center; }
  .rm-legend-item { display: inline-flex; align-items: center; gap: 3pt; }
  .rm-legend-swatch { display: inline-block; width: 12pt; height: 8pt; border: 1pt solid; border-radius: 2pt; }
  .rm-legend-swatch.is-ellipse { border-radius: 50%; }
  .probs { font-size: 8pt; margin-top: 2pt; }
  /* 看護問題ごとの図は1問題1ページ（A4に大きく出せる） */
  .page { break-before: page; page-break-before: always; }
</style></head><body>
<div class="head"><h1>関連図</h1><div class="meta">患者：${escapeHtml(cp.title || '')}<br>出力日時：${escapeHtml(now)}</div></div>
<div class="fig">${relationMapSvg(map, { interactive: false, title: `${cp.title || ''}の関連図` })}</div>
<div class="legend">${rmLegendHtml()}</div>
${probs.length ? `<div class="probs">看護問題：${probs.map(p => escapeHtml(rmDisplayLabel(p))).join('　')}</div>` : ''}
${perProblem ? probs.map(p => { const sub = rmProblemSubmap(map, p.id); return sub ? `<section class="page"><div class="head"><h1>${escapeHtml(rmDisplayLabel(p))} の関連図</h1><div class="meta">患者：${escapeHtml(cp.title || '')}</div></div><div class="fig">${relationMapSvg(sub, { interactive: false, title: `${rmDisplayLabel(p)}の関連図` })}</div></section>` : ''; }).join('') : ''}
</body></html>`;
    }

    function rmProblemSubmap(map, problemId) {
      const selected = new Set(Array.isArray(problemId) ? problemId : [problemId]);
      const problems = map && map.nodes.filter(n => selected.has(n.id) && n.type === 'nursing_problem');
      if (!problems || !problems.length) return null;
      const keep = new Set(problems.map(p => p.id));
      const stack = [...keep];
      const nodes = new Map(map.nodes.map(n => [n.id, n]));
      const incoming = new Map();
      const indications = new Map();
      map.edges.forEach(e => {
        if (!incoming.has(e.target)) incoming.set(e.target, []);
        incoming.get(e.target).push(e.source);
        if (e.relation === 'treats' && ['disease', 'symptom', 'pathophysiology', 'patient_fact'].includes(nodes.get(e.target)?.type)) {
          if (!indications.has(e.source)) indications.set(e.source, []);
          indications.get(e.source).push(e.target);
        }
      });
      while (stack.length) {
        const id = stack.pop();
        // Treatment arrows point to their indication, opposite to causal ancestry.
        [...(incoming.get(id) || []), ...(indications.get(id) || [])].forEach(source => {
          const node = nodes.get(source);
          if (!node || keep.has(source) || (node.type === 'nursing_problem' && !selected.has(source))) return;
          keep.add(source);
          stack.push(source);
        });
        // Other procedures of the same operation, and the conditions they treat, stay with it.
        if (nodes.get(id)?.type === 'treatment') map.edges.forEach(e => {
          const t = nodes.get(e.target);
          if (e.source === id && e.relation === 'related_to' && t?.type === 'treatment' && !keep.has(t.id)) { keep.add(t.id); stack.push(t.id); }
          if (e.source === id && e.relation === 'treats' && t?.type === 'patient_fact' && !keep.has(t.id)) keep.add(t.id);
        });
      }
      const sub = JSON.parse(JSON.stringify({ ...map, nodes: map.nodes.filter(n => keep.has(n.id)), edges: map.edges.filter(e => keep.has(e.source) && keep.has(e.target)) }));
      delete sub.addedStash;
      layoutRelationMap(sub);
      return sub;
    }
    function rmPrint(perProblem = false) {
      const cp = getCurrentPatient();
      const full = rmMap(cp);
      const map = !perProblem && rmState.focusProblem ? rmProblemSubmap(full, rmState.focusProblem) : full;
      if (!map || !map.nodes.length) { showToast('印刷する関連図がありません', 'warn'); return; }
      printHtmlDocument(relationMapPrintHtml(cp, map, { perProblem }), { keepSvg: true });
      showToast(isMobilePrintTarget() ? '印刷用の見本を開きました。上の「印刷・PDFに保存」を押してください' : '印刷画面を開きます。「送信先」で「PDFに保存」を選ぶとPDFになります（A4横）', 'info');
    }
    function rmSavePng() {
      const cp = getCurrentPatient();
      const full = rmMap(cp);
      const map = rmState.focusProblem ? rmProblemSubmap(full, rmState.focusProblem) : full;
      if (!map || !map.nodes.length) { showToast('保存する関連図がありません', 'warn'); return; }
      const svg = relationMapSvg(map, { interactive: false, zoom: 2, title: `${cp.title || ''}の関連図` });
      const filename = `${String(cp.title || '患者').replace(/[\\/:*?"<>|]/g, '_')}_関連図.png`;
      const handlePromise = typeof window.showSaveFilePicker === 'function' ? chooseExportFile(filename).catch(error => { if (error.name !== 'AbortError') showToast('保存先を開けませんでした', 'error'); return null; }) : null;
      const img = new Image();
      const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
      const fail = () => showToast('画像を作れませんでした。「印刷 / PDF」を使ってください', 'error');
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || img.width; canvas.height = img.naturalHeight || img.height;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0);
          canvas.toBlob(async blob => {
            if (!blob) return fail();
            if (await downloadTextBlob(blob, filename, handlePromise)) showToast('関連図を画像（PNG）で保存しました', 'success');
          }, 'image/png');
        } catch (e) { fail(); } finally { URL.revokeObjectURL(url); }
      };
      img.onerror = () => { URL.revokeObjectURL(url); fail(); };
      img.src = url;
    }

    function rmZoomAt(z, clientX, clientY) {
      const wrap = document.getElementById('rm-canvas-wrap');
      const svg = wrap && wrap.querySelector('svg.rm-svg');
      if (!svg) return;
      z = Math.max(0.25, Math.min(2, z));
      const old = rmState.zoom;
      if (Math.abs(z - old) < 0.001) return;
      const r = svg.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
      const mx = (clientX - r.left) / old, my = (clientY - r.top) / old;
      const left = r.left - wr.left + wrap.scrollLeft, top = r.top - wr.top + wrap.scrollTop;
      const vb = svg.viewBox.baseVal;
      rmState.zoom = Math.round(z * 1000) / 1000;
      svg.setAttribute('width', Math.round(vb.width * rmState.zoom));
      svg.setAttribute('height', Math.round(vb.height * rmState.zoom));
      svg.querySelectorAll('marker').forEach(marker => { marker.setAttribute('markerWidth', 8 / rmState.zoom); marker.setAttribute('markerHeight', 8 / rmState.zoom); });
      svg.querySelectorAll('.rm-bridge-clearance').forEach(path => path.setAttribute('stroke-width', 3.2 / rmState.zoom));
      wrap.scrollLeft = left + mx * rmState.zoom - (clientX - wr.left);
      wrap.scrollTop = top + my * rmState.zoom - (clientY - wr.top);
    }
    function rmClientToMap(e) {
      const svg = document.querySelector('#rm-canvas-wrap svg');
      if (!svg) return { x: 0, y: 0 };
      const r = svg.getBoundingClientRect();
      const vb = svg.viewBox.baseVal;
      return { x: vb.x + (e.clientX - r.left) / rmState.zoom, y: vb.y + (e.clientY - r.top) / rmState.zoom };
    }

    function rmSetFullscreen(force) {
      const view = document.getElementById('view-relation');
      if (!view) return false;
      const on = typeof force === 'boolean' ? force : !view.classList.contains('rm-fullscreen');
      view.classList.toggle('rm-fullscreen', on);
      document.body.classList.toggle('rm-fs-open', on);
      const b = document.querySelector('.rm-zoom-pad [data-rm-action="fullscreen"]');
      if (b) b.setAttribute('aria-pressed', on ? 'true' : 'false');

      document.getElementById('rm-canvas-wrap')?.focus({ preventScroll: true });
      return on;
    }
    window.rmSetFullscreen = rmSetFullscreen;
    function initRelationMapUi() {
      const view = document.getElementById('view-relation');
      if (!view || view.dataset.ready) return;
      view.dataset.ready = '1';
      document.getElementById('rm-more')?.addEventListener('keydown', e => {
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
        const buttons = Array.from(document.querySelectorAll('#rm-more button:not([disabled])'));
        if (!buttons.length) return;
        const index = buttons.indexOf(document.activeElement);
        const next = e.key === 'Home' ? 0 : e.key === 'End' ? buttons.length - 1 :
          (index + (e.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
        e.preventDefault();
        buttons[next].focus();
      });
      view.addEventListener('click', e => {
        const btn = e.target.closest('[data-rm-action]');
        if (!btn || btn.tagName === 'SELECT') return;
        const act = btn.dataset.rmAction;
        if (btn.closest('#rm-more')) rmSetMoreOpen(false, true);
        const sel = rmState.selected;
        if (btn.closest('#rm-ctx')) rmHideCtx();
        if (act === 'ctx-add') rmAddNode(btn.dataset.kind || 'pathophysiology', rmState.ctxPoint);
        else if (act === 'toggle-text') { rmState.textView = !rmState.textView; renderRelationMap(); }
        else if (act === 'resolve-conflict' && typeof resolveRelationMapConflict === 'function') resolveRelationMapConflict();
        else if (act === 'export-conflict-backup') {
          try { const text = localStorage.getItem(`nursing_relation_map_conflict_${getCurrentPatient().id}`); if (text) downloadTextBlob(new Blob([text], { type: 'application/json' }), '関連図_競合時の控え.json'); }
          catch (err) { showToast('控えを保存できませんでした', 'error'); }
        }
        else if (act === 'select-node') { if (rmState.connectFrom) rmConnectTo(btn.dataset.nodeId); else rmSelect({ type: 'node', id: btn.dataset.nodeId }); }
        else if (act === 'select-edge') rmSelect({ type: 'edge', id: btn.dataset.edgeId });
        else if (act === 'import-clinical') rmMutate(map => { rmImportClinicalEntities(map, getCurrentPatient()); rmPrepareClinicalMap(map, getCurrentPatient()); });
        else if (act === 'build-rules') rmBuild();
        else if (act === 'add') rmAddNode('pathophysiology');
        else if (act === 'relayout') rmMutate(map => layoutRelationMap(map), { message: '並べ直しました（重要な看護問題ほど上・看護問題は右端）' });
        else if (act === 'undo') rmUndoRedo(false);
        else if (act === 'redo') rmUndoRedo(true);
        else if (act === 'zoom-in') rmZoom(1.2);
        else if (act === 'zoom-out') rmZoom(1 / 1.2);
        else if (act === 'zoom-fit') rmZoom('fit');
        else if (act === 'map-start') rmScrollToMapStart(document.getElementById('rm-canvas-wrap'));
        else if (act === 'zoom-100') { rmState.zoom = 1; renderRelationMap(); }
        else if (act === 'bridge') rmBridgeAll();
        else if (act === 'toggle-added') rmToggleAdded();
        else if (act === 'fullscreen') rmSetFullscreen();
        else if (act === 'toggle-problems') { rmSetMoreOpen(false); rmSetProblemsOpen(!rmState.problemsOpen); }
        else if (act === 'toggle-more') { rmSetProblemsOpen(false); rmSetMoreOpen(!rmState.moreOpen); }
        else if (act === 'goto-problem') { const id = btn.dataset.nodeId; rmSetProblemsOpen(false); if (rmNodeById(rmMap(), id)) { rmSelect({ type: 'node', id }); rmScrollToNode(id); } }
        else if (act === 'print') { rmSetMoreOpen(false); rmPrint(); }
        else if (act === 'print-per-problem') { rmSetMoreOpen(false); rmPrint(true); }
        else if (act === 'focus-problem') {
          const ids = new Set(rmPendingIds());
          const id = btn.dataset.nodeId;
          if (ids.has(id)) ids.delete(id); else ids.add(id);
          rmState.pendingFocus = ids;
          // 図は描き直さず、一覧のボタンの表示だけを更新する
          btn.classList.toggle('is-on', ids.has(id)); btn.setAttribute('aria-pressed', String(ids.has(id)));
          const ap = btn.parentElement && btn.parentElement.querySelector('.rm-prob-apply');
          if (ap) { ap.disabled = !ids.size; ap.textContent = `選んだ ${ids.size} 件の図を表示`; }
        }
        else if (act === 'focus-apply') { const ids = [...rmPendingIds()]; rmSetProblemsOpen(false); if (ids.length) rmFocusProblems(ids); }
        else if (act === 'focus-all') { rmSetProblemsOpen(false); rmFocusProblems(null); }
        else if (act === 'png') { rmSetMoreOpen(false); rmSavePng(); }
        else if (act === 'clear') { rmSetMoreOpen(false); rmClearAll(); }
        else if (!sel) return;
        else if (act === 'edit-node') rmEditNodeText(sel.id);
        else if (act === 'edit-note') rmEditNodeNote(sel.id);
        else if (act === 'connect') { rmState.connectFrom = sel.id; rmApplySelectionClasses(); rmRenderSelectionBar(); }
        else if (act === 'cancel-connect') { rmState.connectFrom = null; rmApplySelectionClasses(); rmRenderSelectionBar(); }
        else if (act === 'delete') rmDeleteSelected();
        else if (act === 'toggle-observed') rmMutate(m => { const n = rmNodeById(m, sel.id); if (n) { n.observed = n.observed === false; delete n.epistemicStatus; } });
        else if (act === 'open-focus') { const pn = rmNodeById(rmMap(), sel.id); if (pn && typeof openFocusForProblem === 'function') openFocusForProblem(pn.label); }
        else if (act === 'priority-up') rmMoveProblem(sel.id, -1);
        else if (act === 'priority-down') rmMoveProblem(sel.id, 1);
        else if (act === 'node-evidence') { const n = rmNodeById(rmMap(), sel.id); if (n) openDialog({ title: 'この四角の根拠', message: `${rmDisplayLabel(n)}\n\n${n.evidence}`, confirmLabel: '閉じる' }); }
        else if (act === 'show-card') {
          const n = rmNodeById(rmMap(), sel.id);
          const id = n && n.itemIds && n.itemIds.find(x => (getCurrentPatient().items || []).some(i => i.id === x));
          if (id && typeof jumpToBoardCard === 'function') jumpToBoardCard(id); else showToast('元のカードが見つかりません（消したか、分類し直した可能性があります）', 'warn');
        }
        else if (act === 'toggle-predicted') rmMutate(m => { const x = m.edges.find(y => y.id === sel.id); if (x) x.predicted = !x.predicted; });
        else if (act === 'mid-add') rmBridgeEdgeManual(sel.id);
        else if (act === 'reverse') {

          rmMutate(m => { const x = m.edges.find(y => y.id === sel.id); if (x) { const t = x.source; x.source = x.target; x.target = t; const src = m.nodes.find(n => n.id === x.source); if (x.relation === 'treats' && (!src || !['treatment', 'medication'].includes(src.type))) x.relation = 'causes'; layoutRelationMap(m); } });
          showToast('矢印の向きを逆にして、左から右へ並べ直しました（「元に戻す」で戻せます）', 'success');
        }
      });
      view.addEventListener('change', e => {
        const s = e.target.closest('select[data-rm-action]');
        if (!s || !rmState.selected) return;
        const id = rmState.selected.id;
        if (s.dataset.rmAction === 'kind') rmMutate(m => { const n = rmNodeById(m, id); if (n && RM_TYPE_BY_KEY.has(s.value)) { n.type = s.value; delete n.epistemicStatus; if (s.value === 'future_risk') n.observed = false; rmRenumberProblems(m); } });
        else if (s.dataset.rmAction === 'status') rmMutate(m => { const n = rmNodeById(m, id); if (n && Object.hasOwn(RM_STATUSES, s.value)) { n.epistemicStatus = s.value; n.observed = !['predicted', 'planned'].includes(s.value); } });
        else if (s.dataset.rmAction === 'certainty') rmMutate(m => { const n = rmState.selected.type === 'node' ? rmNodeById(m, id) : m.edges.find(x => x.id === id); if (n && Object.hasOwn(RM_CERTAINTIES, s.value)) n.certainty = s.value; });
        else if (s.dataset.rmAction === 'medication-event') rmMutate(m => { const n = rmNodeById(m, id); if (n && ['order', 'administered', 'reported', 'stopped', 'unknown'].includes(s.value)) { n.medication = { name: n.medication?.name || n.label, eventType: s.value }; n.epistemicStatus = s.value === 'order' ? 'planned' : s.value === 'reported' ? 'reported' : 'observed'; n.observed = s.value !== 'order'; } });
        else if (s.dataset.rmAction === 'relation') rmMutate(m => { const x = m.edges.find(y => y.id === id); if (x && RM_RELATION_KEYS.has(s.value)) { x.relation = s.value; if (s.value === 'predicts') x.predicted = true; } });
      });
      const wrap = document.getElementById('rm-canvas-wrap');
      if (!wrap) return;
      let raf = 0;

      const pointers = new Map();
      let pan = null, pinch = null;
      const longPress = { timer: 0, fired: false, sx: 0, sy: 0 };
      const nodeTap = id => {
        if (rmState.connectFrom) { rmConnectTo(id); return; }
        // v.148: tapping a problem in the diagram only highlights its route; narrowing the diagram is done from the 看護問題 list.
        if (rmNodeById(rmMap(), id)?.type === 'nursing_problem' && !(rmState.selected && rmState.selected.type === 'node' && rmState.selected.id === id)) {
          rmSelect({ type: 'node', id }); return;
        }

        const now = Date.now();
        const last = rmState.lastTap;
        rmState.lastTap = { id, at: now };
        if (last && last.id === id && now - last.at < 450) { rmState.lastTap = null; rmSelect({ type: 'node', id }); rmEditNodeText(id); }
        else rmSelect({ type: 'node', id });
      };
      const startPinch = () => {
        const [a, b] = [...pointers.values()];
        pinch = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: rmState.zoom };
        pan = null;
        if (rmState.drag) { const d = rmState.drag; rmState.drag = null; if (d.moved) { rmState.undo.push(d.before); rmState.redo = []; rmCommit(getCurrentPatient(), rmMap()); } }
      };
      wrap.addEventListener('pointerdown', e => {
        if (e.button !== undefined && e.button !== 0) return;
        if (!wrap.querySelector('svg')) return;
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        try { wrap.setPointerCapture(e.pointerId); } catch (err) {   }
        if (pointers.size === 2) { startPinch(); e.preventDefault(); return; }
        if (pointers.size > 2) return;
        const touch = e.pointerType === 'touch' || e.pointerType === 'pen';

        const g = rmState.focusProblem ? null : e.target.closest('.rm-node');
        const lg = rmState.focusProblem ? null : e.target.closest('.rm-link');

        clearTimeout(longPress.timer);
        longPress.fired = false;
        if (touch) {
          const tgt = e.target, cx = e.clientX, cy = e.clientY, pid = e.pointerId;
          longPress.sx = cx; longPress.sy = cy;
          longPress.timer = setTimeout(() => {
            if (rmState.focusProblem) return;
            if (pointers.size !== 1 || (pan && pan.moved) || (rmState.drag && rmState.drag.moved)) return;
            if (pan && pan.pointerId === pid) { pan = null; wrap.classList.remove('is-panning'); }
            if (rmState.drag && rmState.drag.pointerId === pid) rmState.drag = null;
            longPress.fired = true;
            rmShowCtx({ target: tgt, clientX: cx, clientY: cy });
          }, 550);
        }
        const startPan = tap => { pan = { pointerId: e.pointerId, sx: e.clientX, sy: e.clientY, sl: wrap.scrollLeft, st: wrap.scrollTop, moved: false, tap }; };
        if (g) {
          const map = rmMap();
          const node = map && rmNodeById(map, g.dataset.nodeId);
          if (!node) return;
          const selectedHere = rmState.selected && rmState.selected.type === 'node' && rmState.selected.id === node.id;

          if (touch && !selectedHere && !rmState.connectFrom) { startPan({ type: 'node', id: node.id }); e.preventDefault(); return; }
          const p = rmClientToMap(e);
          rmState.drag = { id: node.id, dx: p.x - node.x, dy: p.y - node.y, sx: e.clientX, sy: e.clientY, moved: false, before: rmSnapshot(getCurrentPatient()), pointerId: e.pointerId };
          e.preventDefault();
        } else if (lg) { startPan({ type: 'edge', id: lg.dataset.linkId }); e.preventDefault(); }
        else { startPan({ type: 'bg' }); e.preventDefault(); }
      });
      wrap.addEventListener('pointermove', e => {
        if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (longPress.timer && Math.hypot(e.clientX - longPress.sx, e.clientY - longPress.sy) > 8) { clearTimeout(longPress.timer); longPress.timer = 0; }
        if (pinch && pointers.size >= 2) {
          const [a, b] = [...pointers.values()];
          const z = pinch.z0 * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d0;
          rmZoomAt(z, (a.x + b.x) / 2, (a.y + b.y) / 2);
          return;
        }
        if (pan && pan.pointerId === e.pointerId) {
          if (!pan.moved && Math.hypot(e.clientX - pan.sx, e.clientY - pan.sy) < 5) return;
          pan.moved = true;
          wrap.classList.add('is-panning');
          wrap.scrollLeft = pan.sl - (e.clientX - pan.sx);
          wrap.scrollTop = pan.st - (e.clientY - pan.sy);
          return;
        }
        const d = rmState.drag;
        if (!d || d.pointerId !== e.pointerId) return;
        if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 4) return;
        d.moved = true;
        wrap.classList.add('is-dragging');
        const map = rmMap();
        const node = map && rmNodeById(map, d.id);
        if (!node) return;
        const p = rmClientToMap(e);
        const nx = Math.round(p.x - d.dx), ny = Math.round(p.y - d.dy), mx = nx - node.x, my = ny - node.y;
        node.x = nx; node.y = ny;
        if (node.attachTo) delete node.attachTo;
        const moveG = n => { const g = wrap.querySelector(`.rm-node[data-node-id="${rmCssEsc(n.id)}"]`); if (g) g.setAttribute('transform', `translate(${n.x},${n.y})`); };
        moveG(node);
        map.nodes.forEach(l => { if (l.attachTo === node.id) { l.x += mx; l.y += my; moveG(l); } });
        if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (rmState.drag) rmRenderEdgesOnly(map, true); });
      });
      const endDrag = e => {
        pointers.delete(e.pointerId);
        clearTimeout(longPress.timer); longPress.timer = 0;
        if (longPress.fired) { longPress.fired = false; return; }
        if (pinch) { if (pointers.size < 2) pinch = null; return; }
        if (pan && pan.pointerId === e.pointerId) {
          const p = pan;
          pan = null;
          wrap.classList.remove('is-panning');
          if (p.moved || e.type !== 'pointerup') return;

          if (p.tap.type === 'node') nodeTap(p.tap.id);
          else if (p.tap.type === 'edge') { if (!rmState.connectFrom) rmSelect({ type: 'edge', id: p.tap.id }); }
          else if (rmState.connectFrom) { rmState.connectFrom = null; rmApplySelectionClasses(); rmRenderSelectionBar(); }
          else if (rmState.selected) rmSelect(null);
          return;
        }
        const d = rmState.drag;
        if (!d || d.pointerId !== e.pointerId) return;
        rmState.drag = null;
        wrap.classList.remove('is-dragging');
        const cp = getCurrentPatient();
        if (d.moved) {
          rmState.undo.push(d.before);
          if (rmState.undo.length > RM_UNDO_MAX) rmState.undo.shift();
          rmState.redo = [];
          rmCommit(cp, rmMap(cp));
        } else if (e.type === 'pointerup') nodeTap(d.id);
      };
      wrap.addEventListener('pointerup', endDrag);
      wrap.addEventListener('pointercancel', endDrag);

      let mouseLeftDown = false;
      wrap.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0) mouseLeftDown = true; });
      ['pointerup', 'pointercancel', 'blur'].forEach(t => window.addEventListener(t, () => { mouseLeftDown = false; }));
      wrap.addEventListener('wheel', e => {
        const leftHeld = ((e.buttons & 1) === 1 || mouseLeftDown) && !rmState.drag;
        if (!(e.ctrlKey || e.metaKey || leftHeld) || !rmMap()) return;
        e.preventDefault();
        rmZoomAt(rmState.zoom * Math.exp(-e.deltaY * 0.0025), e.clientX, e.clientY);
        if (pan) { pan.sx = e.clientX; pan.sy = e.clientY; pan.sl = wrap.scrollLeft; pan.st = wrap.scrollTop; pan.moved = true; }
      }, { passive: false });
      wrap.addEventListener('contextmenu', e => { if (!rmMap()) return; e.preventDefault(); if (!rmState.focusProblem) rmShowCtx(e); });
      document.addEventListener('pointerdown', e => { if (!(e.target.closest && e.target.closest('#rm-ctx'))) rmHideCtx(); }, true);
      wrap.addEventListener('scroll', rmHideCtx, { passive: true });

      document.addEventListener('click', e => {
        const inside = selector => e.composedPath().some(node => node.matches?.(selector));
        if (rmState.moreOpen && !inside('#rm-more, [data-rm-action="toggle-more"]')) rmSetMoreOpen(false);
        if (!rmState.problemsOpen) return;
        if (inside('#rm-problems, [data-rm-action="toggle-problems"]')) return;
        rmSetProblemsOpen(false);
      });
      document.addEventListener('keydown', e => {
        if (e.key !== 'Escape' || e.defaultPrevented) return;
        const ctx = document.getElementById('rm-ctx');
        if (ctx && !ctx.classList.contains('hidden')) { rmHideCtx(); return; }
        if (rmState.problemsOpen) { rmSetProblemsOpen(false); return; }
        if (rmState.moreOpen) { e.preventDefault(); rmSetMoreOpen(false, true); return; }
        const view = document.getElementById('view-relation');
        if (!view || !view.classList.contains('rm-fullscreen')) return;
        if (rmState.connectFrom || rmState.selected) return;
        rmSetFullscreen(false);
      });
      wrap.addEventListener('keydown', e => {
        const g = e.target.closest('.rm-node');
        if (e.key === 'Escape' && (rmState.connectFrom || rmState.selected)) { e.stopPropagation(); rmState.connectFrom = null; rmSelect(null); return; }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); rmUndoRedo(e.shiftKey); return; }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); rmUndoRedo(true); return; }
        if (!g || !rmMap()) return;
        const id = g.dataset.nodeId;
        const refocus = () => requestAnimationFrame(() => document.querySelector(`#rm-canvas-wrap .rm-node[data-node-id="${rmCssEsc(id)}"]`)?.focus());
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (rmState.connectFrom) rmConnectTo(id);
          else if (rmNodeById(rmMap(), id)?.type === 'nursing_problem' && !(rmState.selected && rmState.selected.type === 'node' && rmState.selected.id === id)) rmSelect({ type: 'node', id });
          else if (rmState.selected && rmState.selected.type === 'node' && rmState.selected.id === id) rmEditNodeText(id);
          else rmSelect({ type: 'node', id });
          refocus();
        } else if (e.key === 'Delete' || e.key === 'Backspace') {
          e.preventDefault();
          rmState.selected = { type: 'node', id };
          rmDeleteSelected();
        } else if (/^Arrow/.test(e.key)) {
          e.preventDefault();
          const step = e.shiftKey ? 40 : 10;
          rmMutate(m => { const n = rmNodeById(m, id); if (!n) return; if (e.key === 'ArrowLeft') n.x -= step; if (e.key === 'ArrowRight') n.x += step; if (e.key === 'ArrowUp') n.y -= step; if (e.key === 'ArrowDown') n.y += step; });
          rmState.selected = { type: 'node', id };
          refocus();
        }
      });
    }

    // ---- 書き出し（印刷／PDF・テキスト）：関連図の内容 ----
    // 看護問題ごとに「原因 → … → 問題」の順で流れを書き、どの問題にもつながっていない項目は最後にまとめる。
    // v.272: an observation that only supports a judgement is not a cause, and a link whose cause is not confirmed is a possibility — the arrow says which.
    function rmChainConnector(map, a, b) {
      const e = (map.edges || []).find(x => x.source === a.id && x.target === b.id);
      // v.274: 「根拠として参照」の線は、向かう先が看護問題でも原因とは書かない（検査値の低下などは、問題の原因ではなく根拠として参照する所見）。
      if (e && e.relation === 'supports') return ' ―根拠として参照→ ';
      // 年齢・性別などの背景からの線は、原因ではなく背景として書く
      if (e && e.relation === 'related_to' && a.type === 'patient_fact' && /歳|男性|女性/.test(String(a.label))) return ' ―背景→ ';
      if (e && e.certainty === 'possible') return ' ―可能性→ ';
      return ' → ';
    }
    function rmExportChains(map) {
      const probs = map.nodes.filter(n => n.type === 'nursing_problem').sort((a, b) => (a.priority || 999) - (b.priority || 999));
      const used = new Set();
      const rows = probs.map(p => {
        used.add(p.id);
        const chains = rmCauseChains(map, p.id).map(ch => ch.slice().reverse().concat([p]));
        chains.forEach(ch => ch.forEach(n => used.add(n.id)));
        return { problem: p, chains };
      });
      // v.278: "not connected" means no line of any kind leads to a nursing problem — nodes dropped from the cause chains (shortened routes, treatment/management links, the 8-chain cap) are still connected.
      const adj = new Map();
      (map.edges || []).forEach(e => { [[e.source, e.target], [e.target, e.source]].forEach(([a, b]) => { if (!adj.has(a)) adj.set(a, []); adj.get(a).push(b); }); });
      const reached = new Set(probs.map(p => p.id)), queue = probs.map(p => p.id);
      while (queue.length) { const id = queue.pop(); (adj.get(id) || []).forEach(x => { if (!reached.has(x)) { reached.add(x); queue.push(x); } }); }
      const loose = map.nodes.filter(n => !used.has(n.id) && !reached.has(n.id));
      return { rows, loose };
    }
    function relationMapExportText(cp) {
      const map = typeof rmMap === 'function' ? rmMap(cp) : null;
      if (!map || !Array.isArray(map.nodes) || !map.nodes.length) return '';
      const { rows, loose } = rmExportChains(map);
      const name = n => `${rmType(n).label}：${rmDisplayLabel(n)}`;
      const lines = [];
      rows.forEach(r => {
        lines.push(`看護問題 ${rmDisplayLabel(r.problem)}`);
        if (/^危険因子：/.test(r.problem.evidence || '')) lines.push(`　${r.problem.evidence}`);
        if (!r.chains.length) lines.push('　（つながる原因の記載なし）');
        // v.292: 出発点だけが違い、その先の経路が同じ流れは一つにまとめる（「（A／B／C） → 共通の経路」）。総当たりで同じ文を繰り返さない
        const lab = n => rmDisplayLabel(n).replace(/^#\d+\s*/, '');
        const groups = [];
        r.chains.forEach(ch => {
          const key = ch.slice(1).map(n => n.id).join('>') + '|' + (ch.length > 1 ? rmChainConnector(map, ch[0], ch[1]) : '');
          const g = groups.find(x => x.key === key);
          if (g && ch.length > 1) { if (!g.starts.some(n => n.id === ch[0].id)) g.starts.push(ch[0]); } else groups.push({ key, starts: [ch[0]], ch });
        });
        groups.forEach((g, k) => {
          const ch = g.ch;
          const head = g.starts.length > 1 ? `（${g.starts.map(lab).join('／')}）` : lab(ch[0]);
          lines.push(`　流れ${k + 1}：${head}${ch.slice(1).map((n, idx) => rmChainConnector(map, ch[idx], n) + lab(n)).join('')}`);
        });
      });
      if (loose.length) lines.push('', 'どの看護問題ともつながっていない項目', ...loose.map(n => `　・${name(n)}`));
      return lines.join('\n');
    }
    function relationMapPrintSection(cp, n) {
      const map = typeof rmMap === 'function' ? rmMap(cp) : null;
      if (!map || !Array.isArray(map.nodes) || !map.nodes.length) return '';
      const esc = escapeHtml;
      const text = relationMapExportText(cp);
      return `<h2>${n}. 関連図</h2><div class="ai"><div style="max-width:100%;">${relationMapSvg(map, { interactive: false, title: `${cp.title || ''}の関連図` })}</div><p style="white-space:pre-wrap;margin:4pt 0 0;">${esc(text)}</p></div>`;
    }
    window.relationMapExportText = relationMapExportText;
    window.relationMapPrintSection = relationMapPrintSection;

    function onRelationMapPatientReloaded() {
      const view = document.getElementById('view-relation');
      if (view && !view.classList.contains('hidden')) renderRelationMap();
    }
    window.renderRelationMap = renderRelationMap;
    if (typeof document !== 'undefined' && document.getElementById && document.getElementById('view-relation')) initRelationMapUi();

if (typeof module !== 'undefined' && module.exports) {
  Object.assign(module.exports, { rmChainConnector, relationMapExportText, relationMapPrintSection, rmChainReport, RM_TYPES, RM_RELATIONS, rmWrapText, rmDisplayLabel, normalizeRelationMap, rmClinicalFields, rmEpistemicStatus, rmPrepareClinicalMap, findRelationEvidence, relationMapTextHtml, rmImportClinicalEntities, layoutRelationMap, buildRelationMapFromRecord, rmSufficiencyLineHtml, relationMapSvg, relationMapPrintHtml, rmRouteEdges, rmDragRoutes, rmRoutePath, rmRect, rmApplyBridges, rmInsertBetween, RM_BRIDGE_RULES, rmZoomAt, rmHideAdded, rmShowAdded, rmLabAttachments, validateRelationMap, rmApplyFixes, rmProblemCategory, rmSetFullscreen, rmPhaseOfItems, rmCleanProblemLabel, rmShorten, rmProblemSubmap, rmCauseChains, rmReduceShortcuts, rmNodeSize, RM_PROBLEM_NOTES, rmPlainNote, rmLifeStage, rmMergeDuplicateProblems, rmLabsAsEvidence, layoutRelationMapOnce });
}
