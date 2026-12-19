// 把翻好的商家内容并进译文表 data/i18n/tm.json，并做「程序核对」（不靠模型，规则写死）：
//   1 原文里的每个数字，译文里都要有（一个不少）；译文多出来的数字只提醒（中文的「三足」「一对」翻成数字是正常的）
//   2 不能是空的；不能和原文一模一样（日文用汉字的名词除外）
//   3 「官网：」开头的，译文要用界面里同一个前缀开头（展位上的小牌子要把它去掉）
//   4 长度不离谱：译文不超过原文的 6 倍（英文按字母算本来就长）
// 没过核对的那一条不进表，访客那边先看原文。
// 用法：node tools/i18n_src.js（列出没翻的）→ 翻好写进 tools/_i18n_tr*.json → node tools/i18n_build.js
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), TM = path.join(R, 'data', 'i18n', 'tm.json');
const src = JSON.parse(fs.readFileSync(path.join(__dirname, '_i18n_src.json'), 'utf8'));
const tr = {}; for (const f of fs.readdirSync(__dirname).filter(f => /^_i18n_tr.*\.json$/.test(f))) Object.assign(tr, JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8')));
let tm = []; try { tm = JSON.parse(fs.readFileSync(TM, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') { console.error('译文表 ' + TM + ' 读不了（可能坏了）：' + e.message + '。没有动它，请先处理好再跑。'); process.exit(1); } }      // 只有「文件不存在」才当空表
const PREFIX = { en: 'Website: ', ko: '웹사이트: ', ja: '公式サイト：' }, LANGS = ['en', 'ko', 'ja'];
const nums = s => (String(s).match(/\d+(?:\.\d+)?/g) || []);
const bad = [], warn = [], have = new Map(tm.map(x => [x.zh, x]));
for (const { id, zh } of src) {
  const t = tr[id]; if (!t) { bad.push(`${id} 没有译文：${zh}`); continue; }
  const row = { zh, by: 'Claude 示例译文 2026-11-30' }; let ok = true;
  LANGS.forEach((l, i) => { const s = t[i];
    if (!s || !s.trim()) { bad.push(`${id} ${l} 是空的`); ok = false; return; }
    const miss = nums(zh).filter(n => !nums(s).includes(n)); if (miss.length) { bad.push(`${id} ${l} 少了数字 ${miss.join(',')}：${zh} → ${s}`); ok = false; }
    const extra = nums(s).filter(n => !nums(zh).includes(n)); if (extra.length) warn.push(`${id} ${l} 多了数字 ${extra.join(',')}：${zh} → ${s}`);
    if (zh.startsWith('官网：') && !s.startsWith(PREFIX[l])) { bad.push(`${id} ${l} 没用统一前缀「${PREFIX[l]}」：${s}`); ok = false; }
    if (s.length > zh.length * 6 + 20) { bad.push(`${id} ${l} 太长（${s.length} 字 / 原文 ${zh.length}）`); ok = false; }
    if (l !== 'ja' && s === zh) { bad.push(`${id} ${l} 和原文一样`); ok = false; }
    row[l] = s; });
  if (ok) have.set(zh, row);
}
fs.mkdirSync(path.dirname(TM), { recursive: true });
if (fs.existsSync(TM)) fs.copyFileSync(TM, TM + '.bak');      // 覆盖前留一份
fs.writeFileSync(TM, JSON.stringify([...have.values()], null, 1));
console.log(`译文表 ${have.size} 条；本次 ${src.length} 条里没过核对 ${bad.length} 条，提醒 ${warn.length} 条`);
bad.forEach(x => console.log('  ✗ ' + x)); if (process.argv[2] === 'v') warn.forEach(x => console.log('  · ' + x));
