    // ---- v.319 Numeric calculation: values in the record are compared and calculated, not only quoted ----
    // BMI, energy intake (diet kcal x intake ratio) against an estimated requirement, urine volume per kg per hour,
    // fluid in/out, and oxygen-carrying capacity (Hb together with SpO2). Recorded values keep their original wording
    // and S/O label; calculated values are written as estimates (推定) and never presented as recorded facts.
    // When an input is missing, nothing is calculated (no guessed numbers).

    (window.APP_FILE_VERSIONS = window.APP_FILE_VERSIONS || {})['26'] = 'v.319'; // Version stamp (scripts/stamp-version.js)

    const CALC_NUM = s => Number(String(s).replace(/,/g, ''));
    function calcItems(cp) {
      return (cp && cp.items || []).filter(i => i && !i.deleted && !i.aiSuggested && i.type !== 'unnecessary' && i.text && (i.type === 's' || i.type === 'o'));
    }
    function calcDay(i) { const d = typeof suffDayOf === 'function' ? suffDayOf(i) : null; return d === null || d === undefined ? -999 : d; }
    // Every match of re in the record, with the item, its day, the raw matched text and the number(s)
    function calcFind(items, re, pick = m => m[1]) {
      const out = [];
      items.forEach((i, k) => {
        const t = String(i.text).normalize('NFKC');
        const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
        let m; while ((m = g.exec(t))) out.push({ item: i, order: k, day: calcDay(i), raw: m[0], value: CALC_NUM(pick(m)), m });
      });
      return out.filter(x => Number.isFinite(x.value));
    }
    function calcFacts(cp) {
      const items = calcItems(cp);
      const prof = typeof kwProfileFromText === 'function' ? kwProfileFromText(items.map(i => i.text).join('\n')) : {};
      const latest = list => list.slice().sort((a, b) => b.day - a.day || b.order - a.order)[0] || null;
      const height = latest(calcFind(items, /身長\s*[:：]?\s*(\d{3}(?:\.\d)?)\s*cm/));
      const weights = calcFind(items, /体重\s*[:：]?\s*(\d{2,3}(?:\.\d)?)\s*kg/).filter(x => !/増加|減少|前日比|[+-]\s*\d/.test(x.raw));
      const weight = latest(weights);
      // Diet energy as provided (not an intake report)
      const diet = latest(calcFind(items, /(\d{1,2},?\d{3})\s*kcal/).filter(x => !/摂取(?:量)?[^。]{0,4}$/.test(String(x.item.text).normalize('NFKC').slice(0, x.m.index))));
      // Intake ratio per meal: n割, 全量, 半量
      const ratios = [
        ...calcFind(items, /(朝食|昼食|夕食|主食|副食|食事|摂取(?:量)?)[^。、]{0,8}?(?<!\d)(\d{1,2})\s*割/, m => m[2]).map(x => ({ ...x, value: x.value / 10, meal: x.m[1] })),
        ...calcFind(items, /(朝食|昼食|夕食|食事)[^。、]{0,6}?(全量|半量|半分)/, m => (m[2] === '全量' ? '10' : '5')).map(x => ({ ...x, value: x.value / 10, meal: x.m[1] }))
      ].filter(x => x.value > 0 && x.value <= 1);
      const lastDay = ratios.length ? Math.max(...ratios.map(r => r.day)) : null;
      const ratioNow = ratios.filter(r => r.day === lastDay);
      const urineDay = latest(calcFind(items, /尿量\s*[:：]?\s*(\d{1,2},?\d{3}|\d{3})\s*m[lL](?!\s*[/／]\s*h|\s*[(（]\s*\d\s*時間)/));
      const urineHour = latest(calcFind(items, /尿量\s*[:：]?\s*(\d{2,4})\s*m[lL]\s*(?:[/／]\s*h|[(（]\s*(\d)\s*時間)/, m => (m[2] ? CALC_NUM(m[1]) / Number(m[2]) : m[1])));
      const drink = latest(calcFind(items, /(?:水分|飲水)(?:摂取)?(?:量)?\s*[:：]?\s*(\d{1,2},?\d{3}|\d{3})\s*m[lL]/));
      const infusion = latest(calcFind(items, /(?<!術中)(?:輸液|点滴)(?:量)?\s*[:：]?\s*(\d{1,2},?\d{3}|\d{3})\s*m[lL]/));
      const hbs = calcFind(items, /Hb\s*[:：]?\s*(\d{1,2}(?:\.\d)?)\s*(?:g|→|$|\s|[。、)）])/).sort((a, b) => a.day - b.day || a.order - b.order);
      // "Hb 11.8→11.5" in one record: the arrow gives the course; the value after the arrow is the current one
      calcFind(items, /Hb\s*[:：]?\s*(\d{1,2}(?:\.\d)?)\s*(?:g\/dL)?\s*(?:→|⇒|から)\s*(\d{1,2}(?:\.\d)?)/, m => m[2]).forEach(x => { const i = hbs.findIndex(h => h.item === x.item && h.value === CALC_NUM(x.m[1])); if (i >= 0) hbs.splice(i, 1); hbs.push({ ...x, order: x.order + 0.5 }, ); hbs.unshift({ ...x, value: CALC_NUM(x.m[1]), order: x.order - 0.5 }); });
      hbs.sort((a, b) => a.day - b.day || a.order - b.order);
      const spo2Rest = latest(calcFind(items, /SpO2\s*[:：]?\s*(\d{2,3})\s*%?/).filter(x => !/歩行|動作|労作|体動|リハビリ|移動|清拭|トイレ/.test(String(x.item.text)) && x.value <= 100));
      return { prof, height, weight, weights, diet, ratioNow, urineDay, urineHour, drink, infusion, hbs, spo2Rest };
    }
    // Sentences for one need. labels: the need's S/O numbering (records of other needs are cited by wording only)
    function calcSentences(cp, needId, labels = {}) {
      const f = calcFacts(cp);
      const L = x => (x && labels[x.item.id] ? `（${labels[x.item.id]}）` : '');
      const out = [];
      const surgical = typeof isSurgicalPatient === 'function' && isSurgicalPatient(cp);
      if (needId === 2) {
        if (f.height && f.weight) {
          const h = f.height.value / 100, bmi = Math.round((f.weight.value / (h * h)) * 10) / 10;
          const cat = bmi < 18.5 ? '低体重（やせ）' : bmi < 25 ? '普通体重' : bmi < 30 ? '肥満（1度）' : '肥満（2度以上）';
          out.push(`${f.height.raw}${L(f.height)}、${f.weight.raw}${L(f.weight)}からBMIを計算すると約${bmi}で、${cat}にあたる。`);
        }
        if (f.diet && f.ratioNow.length) {
          const avg = f.ratioNow.reduce((s, r) => s + r.value, 0) / f.ratioNow.length;
          const est = Math.round(f.diet.value * avg / 10) * 10;
          const meals = [...new Set(f.ratioNow.map(r => r.meal))].join('・');
          let t = `提供されている食事は${f.diet.raw}${L(f.diet)}で、${f.ratioNow.slice(0, 2).map(r => `${r.raw}${L(r)}`).join('、')}である。記録のある食事（${meals}）の摂取率で1日分を見積もると約${est}kcalとなり、提供量の約${Math.round(avg * 100)}%にとどまる（推定値）。`;
          if (f.weight) {
            const lo = Math.round(f.weight.value * 25 / 10) * 10, hi = Math.round(f.weight.value * 30 / 10) * 10;
            if (est < lo) t += `体重から一般的な目安（体重1kgあたり25〜30kcal）で必要量を見積もると約${lo}〜${hi}kcalで、約${lo - est}kcal以上不足している可能性がある。${surgical ? '手術の後は体のたんぱく質の分解が進み必要量がさらに増えるため、創の治癒の遅れや筋力の低下、感染しやすさにつながるおそれがある。' : '不足が続くと、筋力の低下や感染しやすさにつながるおそれがある。'}`;
          }
          out.push(t);
        }
      }
      if (needId === 3 || needId === 2) {
        if (f.urineHour && f.weight && needId === 3) {
          const perKg = Math.round(f.urineHour.value / f.weight.value * 100) / 100;
          // An hourly value far above any plausible output is a cumulative amount, not a rate; do not calculate
          if (perKg <= 5) out.push(`尿量${f.urineHour.value}mL/時${L(f.urineHour)}は、体重1kgあたり約${perKg}mL/時である。${perKg < 0.5 ? '目安の0.5mL/kg/時を下回っており、体の水分や腎臓への血流が足りていない可能性がある。' : '目安の0.5mL/kg/時を上回っており、尿は保たれている。'}`);
        } else if (f.urineDay && f.weight && needId === 3) {
          const perKgH = Math.round(f.urineDay.value / 24 / f.weight.value * 100) / 100;
          out.push(`${f.urineDay.raw}${L(f.urineDay)}を1日分とすると、体重1kgあたり約${perKgH}mL/時である。${perKgH < 0.5 ? '目安の0.5mL/kg/時を下回っており、体の水分や腎臓への血流が足りていない可能性がある。' : '目安の0.5mL/kg/時を上回っており、尿は保たれている。'}`);
        }
        if (needId === 2 && (f.drink || f.infusion) && f.urineDay && Math.abs((f.drink || f.infusion).day - f.urineDay.day) <= 0) {
          const inV = (f.drink ? f.drink.value : 0) + (f.infusion && f.infusion.day === f.urineDay.day ? f.infusion.value : 0);
          const parts = [f.drink ? `${f.drink.raw}${L(f.drink)}` : '', f.infusion && f.infusion.day === f.urineDay.day ? `${f.infusion.raw}${L(f.infusion)}` : ''].filter(Boolean);
          const diff = inV - f.urineDay.value;
          out.push(`同じ日の水分の出入りは、${parts.join('、')}に対し${f.urineDay.raw}${L(f.urineDay)}で、尿だけで見ると約${Math.abs(diff)}mLの${diff >= 0 ? '入りが多い' : '出が多い'}（不感蒸泄や便の水分は含まない）。`);
        }
      }
      if (needId === 1 && f.hbs.length) {
        const female = f.prof && f.prof.female, lim = female ? 12 : 13;
        const last = f.hbs[f.hbs.length - 1], first = f.hbs[0];
        if (last.value < lim) {
          const drop = first !== last && first.value - last.value >= 0.5;
          const body = drop ? `${first.value}g/dL${L(first)}から${last.value}g/dL${L(last)}へ低下し、基準（${female ? '女性' : '男性'}${lim}g/dL）より低い` : `${last.value}g/dL${L(last)}と基準（${female ? '女性' : '男性'}${lim}g/dL）より低い`;
          const sp = f.spo2Rest && f.spo2Rest.value >= 94 ? `SpO2は${f.spo2Rest.value}%${L(f.spo2Rest)}と酸素の取り込みは保たれているが、` : '';
          // Strength of the claim follows the size of the deficit: below 10 g/dL is a clear reduction, a mild one is a possibility
          const claim = last.value < 10 ? '血液が全身に運べる酸素の量は少なくなっていると考える' : '血液が全身に運べる酸素の量がやや少なくなっている可能性がある';
          out.push(`${sp}Hbは${body}ため、${claim}。動いたときの息切れや動悸、ふらつきの有無を観察する必要がある。`);
        }
      }
      return out;
    }

if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, { calcFacts, calcSentences });
