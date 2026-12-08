'use strict';
// 知識の索引（タイトルだけ）を docs/knowledge-index.md と docs/knowledge-index.json に書き出す。
// 知識を足したあとに `node scripts/knowledge-index.js` で作り直す。照合はタイトルだけで行う（本文の語は使わない）。
const fs = require('fs');
const path = require('path');
const { loadApp } = require('../tests/app-helpers');
const app = loadApp();
const idx = app.knowledgeIndex();
const root = path.join(__dirname, '..');
fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
fs.writeFileSync(path.join(root, 'docs', 'knowledge-index.md'), app.knowledgeIndexText(idx) + '\n');
fs.writeFileSync(path.join(root, 'docs', 'knowledge-index.json'), JSON.stringify(idx.map(({ title, head, terms, kind, source, key }) => ({ title, head, terms, kind, source, key })), null, 1) + '\n');
console.log(`knowledge index: ${idx.length} titles`);
