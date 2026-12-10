'use strict';
// v.329 The relation map shows the recorded causes the reasoning found (cause of the cause), inside a flow
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./app-helpers');
const app = loadApp();
const load = name => {
  const f = fs.readdirSync(path.join(__dirname, 'golden/cases')).find(x => x.includes(name));
  const text = fs.readFileSync(path.join(__dirname, 'golden/cases', f), 'utf8').replace(/\r\n?/g, '\n');
  const cp = { id: 'p1', title: 'T', sourceText: text, items: Array.from(app.classifyTextByRules(text)).map((c, i) => ({ id: 'c' + i, text: c.text, type: c.type, timestamp: c.timestamp, hendersonIds: Array.from(c.hendersonIds) })) };
  app.cpEnsureBuilt(cp);
  return cp.relationMap;
};
const up = (m, id) => { const s = new Set([id]), st = [id]; while (st.length) { const x = st.pop(); m.edges.forEach(e => { if (e.target === x && !s.has(e.source)) { s.add(e.source); st.push(e.source); } }); } return s; };

test('脳梗塞の記録は、嚥下障害の手前の流れに入る（神経の障害による飲み込む機能の低下を通して）', () => {
  const m = load('脳梗塞_架空');
  const p = m.nodes.find(n => n.type === 'nursing_problem' && /嚥下障害/.test(n.label));
  const byId = new Map(m.nodes.map(n => [n.id, n]));
  assert.ok([...up(m, p.id)].some(id => /脳梗塞/.test(byId.get(id).label)));
});

test('足した線は、観察の四角から看護問題へ直接は結ばず、手前に流れのある四角か仕組みの四角を通す', () => {
  ['事例1_肺炎', '認知症大腿骨骨折', '膵がん'].forEach(name => {
    const m = load(name);
    const byId = new Map(m.nodes.map(n => [n.id, n]));
    m.edges.filter(e => e.origin === 'reasoning' && byId.get(e.target).type === 'nursing_problem').forEach(e => {
      assert.ok(m.edges.some(x => x.target === e.source), `${name}: ${byId.get(e.source).label}`);
    });
  });
});

test('v.330 結論では、足した仕組みの四角を原因の語で言う（「痛みによる食事量の低下により、食事が…」と重ねない）', () => {
  const fsx = require('fs');
  const f = fsx.readdirSync(path.join(__dirname, 'golden/cases')).find(x => x.includes('膵がん'));
  const text = fsx.readFileSync(path.join(__dirname, 'golden/cases', f), 'utf8').replace(/\r\n?/g, '\n');
  const cp = { id: 'p1', title: 'T', sourceText: text, items: Array.from(app.classifyTextByRules(text)).map((c, i) => ({ id: 'c' + i, text: c.text, type: c.type, timestamp: c.timestamp, hendersonIds: Array.from(c.hendersonIds) })) };
  app.cpEnsureBuilt(cp);
  for (let n = 1; n <= 14; n++) assert.doesNotMatch(app.buildFocusDraft(cp, n).focusProblem, /による食事量の低下により/);
});
