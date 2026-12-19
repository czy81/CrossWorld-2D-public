// 把界面上要翻的句子从代码里抽出来，列出 js/lang/ui.js 里还没有的。用法：node tools/i18n_keys.js
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..');
const rd = f => fs.readFileSync(path.join(R, f), 'utf8'), keys = new Set(), places = new Set();
for (const f of ['js/main.js', 'js/stage.js', 'js/booth.js', 'js/flight.js', 'js/i18n.js']) {
  const s = rd(f).replace(/^\s*\/\/.*$/gm, ''); for (const m of s.matchAll(/\btx\(\s*(['`])((?:\.|(?!\1).)*?)\1/g)) if (!m[2].includes('${')) keys.add(m[2].replace(/\'/g, "'"));
  for (const m of s.matchAll(/\[\s*'(?:booth|product|ad)',\s*'([^']+)'/g)) keys.add(m[1]);      // 任务名
  for (const m of s.matchAll(/\['(?:name|company|title|contact)', '([^']+)'\]/g)) keys.add(m[1]);      // 名片的几项
}
['‹ 上一馆', '下一馆 ›', '询价', '预约洽谈'].forEach(k => keys.add(k));
const data = rd('js/data.js').replace(/\/\/.*$/gm, '');
for (const m of data.matchAll(/\b(label|name|todo): '([^']*[一-龥][^']*)'/g)) keys.add(m[2]);
const html = rd('index.html');
for (const m of html.matchAll(/data-i18n[^>]*>([\s\S]*?)<\/(?:span|button|p|div|a|h1)>/g)) keys.add(m[1].trim());
for (const m of html.matchAll(/(?:placeholder|title)="([^"]*[一-龥][^"]*)"\s+data-t(?:ph|tl)/g)) keys.add(m[1]);
keys.add('万境 · 2D 版');
const cap = rd('js/capitals.js').replace(/^\s*\/\/.*$/gm, ''); for (const m of cap.matchAll(/'([^']+)': '/g)) places.add(m[1]); for (const m of cap.matchAll(/[^\s':]+:([^\s']+)/g)) places.add(m[1]);
const srv = rd('server.js'); for (const m of srv.matchAll(/const TRADES20 = \[([^\]]+)\]/g)) m[1].split(',').forEach(x => places.add(x.trim().replace(/'/g, '')));
for (const m of srv.matchAll(/const SUBS = \{([^}]+)\}/g)) for (const x of m[1].matchAll(/'([^']+)'/g)) places.add(x[1]);      // 小项名（食品、饮料、酒水）
places.add('民俗特色产品'); places.add('北京'); places.add('首尔');
let UI = {}, PL = {}; try { const u = rd('js/lang/ui.js'); UI = eval('(' + u.slice(u.indexOf('{'), u.lastIndexOf('}') + 1) + ')'); } catch (e) { }
try { const g = rd('js/lang/geo.js'); const a = g.indexOf('PLACES = ') + 9; PL = eval('(' + g.slice(a, g.indexOf('\n};', a) + 2) + ')'); } catch (e) { }
const miss = [...keys].filter(k => !UI[k]), pmiss = [...places].filter(k => !PL[k] && !UI[k]);
console.log(`界面句子 ${keys.size} 条，缺 ${miss.length}；地名行业 ${places.size} 个，缺 ${pmiss.length}`);
if (process.argv[2] === 'print') { miss.forEach(k => console.log('  ' + JSON.stringify(k))); console.log('--- 地名'); console.log(pmiss.join(' ')); }
