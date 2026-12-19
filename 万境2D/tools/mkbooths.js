// 生成 data/booths.json：10 个示例展位的商家、产品和摆放。覆盖前会把原来的备份到 备份\。
// 茶具展位沿用布展台读回来的结果（data/booth.json）；另外 9 家来自 tools/merchants.js，摆放按下面的规则自动算。
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const tea = JSON.parse(fs.readFileSync(path.join(root, 'data', 'booth.json'), 'utf8'));
const { M } = require('./merchants.js');

// 摆放规则（同样的清单，每次摆出来都一样）：
// 1. 最高的一件如果不低于 30 厘米，当镇店大件放 F1。
// 2. 其余按官网顺序，前 5 件上中岛台主推位（I1 正中）。
// 3. 高度不超过 26 厘米的上后墙柜：一层码同一件 4 个，先放和眼睛一样高的两层，左右柜交替；不够 8 种就从头再码一遍。
// 4. 不超过 16 厘米的小件，一件一个位置放两侧柜台，先放中间。
function place(products) {
  const out = [], rest = products.slice();
  const tallest = rest.slice().sort((a, b) => b.h - a.h)[0];
  if (tallest && tallest.h >= 0.30) { out.push({ slot: 'F1', pid: tallest.id }); rest.splice(rest.indexOf(tallest), 1); }
  rest.slice(0, 5).forEach((p, i) => out.push({ slot: 'I' + (i + 1), pid: p.id }));
  const shelf = rest.filter(p => p.h <= 0.26), rows = [3, 2, 4, 1], sides = ['SL', 'SR'];
  let k = 0;
  for (const r of rows) for (const s of sides) { if (!shelf.length) break; const p = shelf[k % shelf.length]; for (let c = 1; c <= 4; c++) out.push({ slot: `${s}${r}${c}`, pid: p.id, repeat: k >= shelf.length }); k++; }
  const small = rest.filter(p => p.h <= 0.16), cs = ['CL3', 'CR3', 'CL4', 'CR2', 'CL2', 'CR4'];
  cs.forEach((s, i) => { if (small.length) out.push({ slot: s, pid: small[i % small.length].id, repeat: i >= small.length }); });
  return out;
}

const booths = [{ id: 'tea', trade: '茶具', skeleton: 'assets/booth/tea_f.jpg', company: { ...tea.company, signColor: '#8a3a1c', seal: '听岚' }, products: tea.products, placement: tea.placement }];
for (const m of M) {
  const dir = `assets/merchants/${m.id}`;
  const products = m.products.map(([id, name, typeName, h, desc, specs], i) => ({ id, name, typeName, desc, specs, h: h / 100, sizeFrom: `官网：高约${h}厘米`, rank: i + 1,
    price: null, priceConfirmed: false, page: `/product/${id}.html`, images: [{ src: `${dir}/${id}.jpg`, tag: '示例图·AI生成' }] }));
  const missing = products.filter(p => !fs.existsSync(path.join(root, p.images[0].src))).map(p => p.id);
  if (missing.length) console.log(m.id, '缺图:', missing.join(','));
  booths.push({ id: m.id, trade: m.trade, skeleton: fs.existsSync(path.join(root, dir, 'skeleton_f.jpg')) ? `${dir}/skeleton_f.jpg` : 'assets/booth/tea_f.jpg',
    company: { name: m.name, seal: m.seal, legalName: m.name + '（虚构的示例商家）', slogan: m.slogan, color: m.color, signColor: m.signColor, sealBg: m.sealBg, sealColor: m.sealColor, intro: m.intro, history: m.history.map(([year, text]) => ({ year, text })),
      hero: fs.existsSync(path.join(root, dir, 'hero.jpg')) ? `${dir}/hero.jpg` : null, heroTag: '示例图·AI生成', site: '示例商家，虚构品牌' },
    products, placement: place(products) });
}
const bf = path.join(root, 'data', 'booths.json'); if (fs.existsSync(bf)) { const bk = path.join(root, '..', '备份'); fs.mkdirSync(bk, { recursive: true }); fs.copyFileSync(bf, path.join(bk, 'booths-' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 13) + '.json')); }
fs.writeFileSync(bf, JSON.stringify(booths, null, 1));
console.log(booths.map(b => `${b.id}: ${b.products.length} 件, 摆 ${b.placement.length} 个位`).join('\n'));
