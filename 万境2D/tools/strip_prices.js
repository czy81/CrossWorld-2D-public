// 总规则：所有布展内容不带产品金额。把已有展位数据里的金额清掉：价格字段、带金额的规格行、介绍里的金额、「价格待确认」的提示。
// 清之前把 booths.json、booth.json、custom.json 备份到 备份\去金额前-时间\。
// node tools/strip_prices.js        只统计，不动
// node tools/strip_prices.js go     备份并清掉（要先停掉 4400，不然商家这时候保存的展位会被覆盖掉；没有变化的文件不会重写）
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), D = f => path.join(root, 'data', f), GO = process.argv[2] === 'go';
const MONEY = /(?:US\$|CN¥|JP¥|RMB|USD|KRW|CNY|JPY|EUR|GBP|[¥￥₩$€£₹฿])\s?\d[\d,]*(?:\.\d+)?(?:\s?[万萬千천만]?[元원円])?|\d[\d,]*(?:\.\d+)?\s?(?:[万萬千천만]\s?(?:日元|韩元|美元|元|원|円)|万元|萬元|元(?!素)|원|円|美元|달러|欧元|韩元|日元|(?:KRW|USD|RMB|CNY|JPY|EUR|GBP|yuan|won|dollars?|yen|euros?)\b)/gi;
const PRICE_KEY = /(?<!性)价(?!比)|售(?!后)|折扣|优惠|运费|price|cost|discount|shipping|가격|금액|판매가|소비자가|할인|렌탈|적립|구매(?!처)|배송|価格|割引|送料/i;
const hasMoney = s => { MONEY.lastIndex = 0; return MONEY.test(String(s || '')); };
const n = { price: 0, specs: 0, desc: 0, issues: 0 }, dropped = new Set();
function strip(b) {
  if (!b || !Array.isArray(b.products)) return;
  for (const p of b.products) {
    if (p.price !== undefined && p.price !== null) n.price++; delete p.price; delete p.priceConfirmed;
    if (Array.isArray(p.specs)) p.specs = p.specs.filter(s => { const k = String((s && s[0]) || ''), v = String((s && s[1]) || ''), bad = PRICE_KEY.test(k) || hasMoney(k + ' ' + v) || /할인|折扣|优惠|discount|割引/i.test(v); if (bad) { n.specs++; dropped.add(k); } return !bad; });
    if (typeof p.desc === 'string' && hasMoney(p.desc)) { n.desc++; p.desc = String(p.desc).split(/(?<=[。！？!?；;，,、\n])/).filter(x => !hasMoney(x)).join('').replace(/[，,、；;]\s*$/, '').replace(/[ \t]{2,}/g, ' ').trim(); } }
  if (Array.isArray(b.issues)) { const k = b.issues.length; b.issues = b.issues.filter(i => !(i && (i.id === 'price' || /价格/.test(i.text || '')))); n.issues += k - b.issues.length; }
}
const files = {}; for (const f of ['booths.json', 'booth.json', 'custom.json']) if (fs.existsSync(D(f))) files[f] = JSON.parse(fs.readFileSync(D(f), 'utf8'));
const before = Object.fromEntries(Object.entries(files).map(([f, o]) => [f, JSON.stringify(o)]));
if (files['booths.json']) files['booths.json'].forEach(strip);
if (files['booth.json']) strip(files['booth.json']);
if (files['custom.json']) Object.values(files['custom.json'].booths || {}).forEach(strip);
console.log('价格字段 ' + n.price + ' 个；带金额的规格行 ' + n.specs + ' 行（' + [...dropped].join('、') + '）；介绍里有金额的 ' + n.desc + ' 件；价格提示 ' + n.issues + ' 条');
if (!GO) { console.log('只是统计，没有动。要清掉：node tools/strip_prices.js go'); process.exit(0); }
const bak = path.join(root, '..', '备份', '去金额前-' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 13)); fs.mkdirSync(bak, { recursive: true });
for (const f of Object.keys(files)) { fs.copyFileSync(D(f), path.join(bak, f)); if (JSON.stringify(files[f]) !== before[f]) fs.writeFileSync(D(f), JSON.stringify(files[f], null, 1)); }
console.log('已清掉。备份在 ' + bak);
