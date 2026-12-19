// 列出商家内容里要翻的字（去重）→ tools/_i18n_src.json，每条一个编号。翻好的写进 tools/_i18n_tr.json（编号 → [英, 韩, 日]），再跑 i18n_build.js。
// 只列还没翻过的：data/i18n/tm.json 里已有的原文不再列。加 all 连翻过的一起列（改了译文要重新核对时用，编号和第一次一样）。
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), rd = f => JSON.parse(fs.readFileSync(path.join(R, f), 'utf8'));
const base = rd('data/booths.json'), custom = Object.values(rd('data/custom.json').booths).filter(b => !b.draft);
let tm = []; try { tm = rd('data/i18n/tm.json'); } catch { }
const have = new Set(process.argv.includes('all') ? [] : tm.map(x => x.zh)), seen = new Set(), out = [];
const add = s => { if (typeof s !== 'string' || !/[一-龥]/.test(s) || have.has(s) || seen.has(s)) return; seen.add(s); out.push(s); };
for (const b of [...base, ...custom]) { const c = b.company; add(b.trade); add(c.name); add(c.slogan); add(c.intro); add(c.site); add(c.heroTag); (c.history || []).forEach(h => add(h.text));
  for (const p of b.products) { add(p.name); add(p.typeName); add(p.desc); add(p.sizeFrom); (p.specs || []).forEach(([k, v]) => { add(k); add(v); }); (p.images || []).forEach(i => add(i.tag)); } }
const list = out.map((zh, i) => ({ id: 's' + String(i + 1).padStart(3, '0'), zh }));
fs.writeFileSync(path.join(__dirname, '_i18n_src.json'), JSON.stringify(list, null, 1));
console.log(list.length + ' 条，' + out.join('').length + ' 字');
if (process.argv[2] === 'print') for (const x of list) console.log(x.id + '\t' + x.zh.replace(/\n/g, '⏎'));
