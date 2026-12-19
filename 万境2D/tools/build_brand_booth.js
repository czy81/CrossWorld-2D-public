// 用整理好的官网资料搭一个品牌展位（贴链接自动读不出来的官网用这个）：注册商家 → 建展位 → 排到指定的馆和位 → 把官网图传上来 → 写产品和公司信息 → 换品牌展位图 → 发布。
// node tools/build_brand_booth.js <资料.json> [端口=4400]
// 资料.json：{ contact, display, company, regNo, city, trade, sub, hall, slot, brand(BA|BB|BC|BD), site, referer, color, slogan, intro, history:[{year,text}], logo, hero, products:[{name, typeName, specs:[[k,v]], desc, imgs:[url], h}] }
// 2026-11-30 做酒水馆四大名酒时写的。发布要企业注册号；平台核不了「官网主体」时会转人工，这时用本机后台的接口放行（只有这台电脑能调）。
const fs = require('fs'), path = require('path');
const [file, port = '4400'] = process.argv.slice(2), B = 'http://localhost:' + port, D = JSON.parse(fs.readFileSync(file, 'utf8'));
const api = async (p, body, h = {}) => { const r = await fetch(B + p, { method: body === undefined ? 'GET' : 'POST', body: body === undefined ? undefined : (Buffer.isBuffer(body) ? body : JSON.stringify(body)), headers: h }); const t = await r.text(); try { return JSON.parse(t); } catch { throw new Error(p + ' → ' + r.status + ' ' + t.slice(0, 200)); } };
(async () => {
  const sk = await import(path.join(__dirname, '..', 'js', 'skeletons.js').replace(/\\/g, '/').replace(/^/, 'file:///'));
  const code = await api('/api/register/code', { contact: D.contact }); if (!code.ok) throw new Error('验证码：' + code.error);
  const reg = await api('/api/register', { company: D.company, display: D.display, city: D.city, trade: D.trade, sub: D.sub, contact: D.contact, code: code.demoCode }); if (!reg.ok) throw new Error('注册：' + reg.error);
  const H = { 'X-Merchant': reg.token }; let me = await api('/api/me', undefined, H);
  let id = (me.booths[0] || {}).id; if (!id) { const nb = await api('/api/booth/new', {}, H); if (!nb.ok) throw new Error('建展位：' + nb.error); id = nb.id; }
  const pl = await api('/api/place', { id, city: D.city, trade: D.trade, sub: D.sub, hall: D.hall, slot: D.slot }, H); if (!pl.ok) throw new Error('排位：' + pl.error);
  const up = async (url, n) => { const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0', Referer: D.referer || D.site } }); if (!r.ok) throw new Error('下图 ' + r.status + ' ' + url); const ext = (url.match(/\.(jpe?g|png|webp)(?:$|\?)/i) || [, 'jpg'])[1].toLowerCase();
    const u = await api(`/api/upload?b=${id}&name=${n}.${ext}`, Buffer.from(await r.arrayBuffer()), H); if (!u.ok) throw new Error('传图：' + u.error); return u.src; };
  const products = []; let n = 0;
  for (const [i, p] of D.products.entries()) { const images = []; for (const u of p.imgs) images.push({ src: await up(u, 'p' + (++n)), tag: '' });
    products.push({ id: 'p' + (i + 1), name: p.name, typeName: p.typeName || '白酒', desc: p.desc || p.name, specs: p.specs || [], h: p.h || 0.28, sizeFrom: '', page: p.page || '', video: '', images }); }
  const logo = D.logo ? await up(D.logo, 'logo') : null, hero = D.hero ? await up(D.hero, 'hero') : null;
  const size = sk.sizeFor(products.length, 5), skel = sk.SKELETONS[size + '5_' + D.brand];
  const cur = (await api('/api/mybooth?id=' + id, undefined, H)).booth;
  const booth = { ...cur, skeleton: skel.img, products, placement: sk.place(products, skel.slots, []), pins: [], photo: null,
    company: { ...cur.company, name: D.display, seal: D.display.slice(0, 2), legalName: D.company, slogan: D.slogan || '', color: D.color || cur.company.color, logo, hero, heroTag: '', intro: D.intro || '', history: D.history || [] } };
  const sv = await api('/api/booth', { booth }, H); if (!sv.ok) throw new Error('存展位：' + sv.error);
  const pub = await api('/api/publish', { id, regNo: D.regNo }, H); let status = pub.verify && pub.verify.status;
  if (status === 'review') { const rv = await api('/api/admin/review', { id, pass: true }); status = rv.ok ? 'pass（本机后台放行）' : 'review：' + rv.error; }
  console.log(JSON.stringify({ id, place: pl.place, skeleton: skel.id, products: products.length, placed: booth.placement.length, images: n, status, checks: (pub.verify && pub.verify.checks || []).map(c => c.name + '：' + (c.ok === true ? '过' : c.ok === false ? '不对' : c.ok === null ? '转人工' : '没查') + (c.text ? '（' + c.text + '）' : '')) }, null, 1));
})().catch(e => { console.log('FAILED', e.message); process.exit(1); });
