// 把布展台读回来的示例商家数据，整理成 2D 展位用的 data/booth.json
// 已作废：它读的 布展系统/published/ 目录已经不存在（pricesShown 也只在这里用），data/booth.json 已经生成过，再跑会直接退出。
const fs = require('fs'), path = require('path');
const src = path.join(__dirname, '..', '..', '布展系统');
const job = '20261124142526-76a328';
const r = JSON.parse(fs.readFileSync(path.join(src, 'cache', job, 'result.json'), 'utf8'));
if (!fs.existsSync(path.join(src, 'published', job + '.json'))) { console.error('这个脚本已作废：布展系统/published/' + job + '.json 不存在。'); process.exit(1); }
const pub = JSON.parse(fs.readFileSync(path.join(src, 'published', job + '.json'), 'utf8'));
const loc = u => u ? 'assets/products/' + u.split('/').pop() : null;
const c = r.company;
const out = {
  company: { name: pub.company.name || c.name.value, legalName: c.legalName.value, slogan: pub.company.slogan || c.slogan.value,
    color: c.color.value, logo: loc(c.logo.local), intro: c.intro.value, history: c.history.map(h => ({ year: h.year, text: h.text })),
    hero: loc(c.hero.local), heroTag: c.hero.tag, site: '示例商家官网（本机，虚构品牌）' },
  products: r.products.map(p => ({ id: p.id, name: p.name, type: p.type, typeName: p.typeName, desc: p.desc, specs: p.specs,
    price: p.price && p.price.text, priceConfirmed: pub.pricesShown.includes(p.id), h: p.size.h, sizeFrom: p.size.from, rank: p.rank,
    page: p.url.replace(/^https?:\/\/[^/]+/, ''), images: p.images.map(i => ({ src: loc(i.local), tag: i.tag })) })),
  placement: pub.placement,
};
fs.writeFileSync(path.join(__dirname, '..', 'data', 'booth.json'), JSON.stringify(out, null, 1));
console.log('products', out.products.length, 'placed', out.placement.length);
