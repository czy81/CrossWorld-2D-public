// 万境 2D 版 · 本机服务：发静态文件 + 几个接口（广告视频、展位数据、上传、贴链接自动布展）
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = __dirname, PORT = +process.env.PORT || 4400, DATA = path.join(ROOT, 'data');
const BUILDER = path.join(ROOT, '..', '布展系统'), BUILDER_PORT = +process.env.BUILDER_PORT || 4300;      // 读官网的程序在「布展系统」里，另起在 4300
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.map': 'application/json', '.mp4': 'video/mp4', '.webm': 'video/webm', '.avif': 'image/avif', '.gif': 'image/gif' };
const UPLOAD_OK = { '.jpg': 1, '.jpeg': 1, '.png': 1, '.webp': 1, '.mp4': 1, '.webm': 1 }, UPLOAD_MAX = 80 * 1024 * 1024;

const send = (res, o, c = 200) => { res.writeHead(c, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { if (e && e.code === 'ENOENT') return d; throw e; } };      // 只有「文件不存在」才当空；读坏了、解析错了就抛出去，别拿空值覆盖整份数据
const writeJson = (f, s) => { const t = f + '.tmp'; fs.writeFileSync(t, s); fs.renameSync(t, f); };      // 先写临时文件再换名，写到一半断了也不会留下残缺文件
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const stripTags = v => typeof v === 'string' ? v.replace(/[<>]/g, '') : Array.isArray(v) ? v.map(stripTags) : (v && typeof v === 'object') ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, stripTags(x)])) : v;
const SAFE_URL = s => typeof s === 'string' && s.length < 1500 && !s.includes('..') && /^(?:assets\/[^\s"'<>()\\:]+|https?:\/\/[^\s"'<>()\\]+)$/.test(s);
const COLOR_OK = /^(?:#[0-9a-f]{3,8}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\))$/i;
// 商家提交或官网读来的展位：文字里的尖括号去掉；颜色、图片、视频只收规定的写法（前端显示时另外还会转义）
function cleanBooth(b) {
  b = stripTags(b); const c = b.company; if (!c || typeof c !== 'object') throw new Error('展位数据不对');
  if (!COLOR_OK.test(String(c.color || ''))) c.color = '#0f5c63';
  for (const k of ['logo', 'hero']) if (c[k] && !SAFE_URL(c[k])) c[k] = null;
  for (const k of ['signColor', 'sealBg', 'sealColor']) if (c[k] && !COLOR_OK.test(String(c[k]))) delete c[k];
  if (b.photo && !SAFE_URL(b.photo.src)) delete b.photo;
  b.products = b.products.filter(p => p && typeof p === 'object');
  for (const p of b.products) { if (p.video && !SAFE_URL(p.video)) p.video = ''; p.images = (Array.isArray(p.images) ? p.images : []).filter(im => im && SAFE_URL(im.src)); }
  return b;
}
const detectLang = t => { t = String(t || ''); const ja = (t.match(/[\u3040-\u30ff]/g) || []).length, ko = (t.match(/[\uac00-\ud7af]/g) || []).length, zh = (t.match(/[\u3400-\u9fff]/g) || []).length; return ja ? 'ja' : ko > zh ? 'ko' : zh ? 'zh' : 'en'; };
const body = (req, max = 600000) => new Promise((ok, bad) => { const ch = []; let n = 0; req.on('data', d => { n += d.length; if (n > max) { req.destroy(); bad(new Error('太大了')); } else ch.push(d); }); req.on('end', () => ok(Buffer.concat(ch))); req.on('error', bad); });

// ---------- 展位数据：data/booths.json 是底稿；data/custom.json 存商家改过的和新搭的（按展位编号整份覆盖）
// ---------- 总规则：所有布展内容不带产品金额。读官网时不留价格；存展位、发给访客之前再筛一遍（价格字段、带金额的规格行、介绍里的金额）
const MONEY = /(?:US\$|CN¥|JP¥|RMB|USD|KRW|CNY|JPY|EUR|GBP|[¥￥₩$€£₹฿])\s?\d[\d,]*(?:\.\d+)?(?:\s?[万萬千천만]?[元원円])?|\d[\d,]*(?:\.\d+)?\s?(?:[万萬千천만]\s?(?:日元|韩元|美元|元|원|円)|万元|萬元|元(?!素)|원|円|美元|달러|欧元|韩元|日元|(?:KRW|USD|RMB|CNY|JPY|EUR|GBP|yuan|won|dollars?|yen|euros?)\b)/gi;
const PRICE_KEY = /(?<!性)价(?!比)|售(?!后)|折扣|优惠|运费|price|cost|discount|shipping|가격|금액|판매가|소비자가|할인|렌탈|적립|구매(?!처)|배송|価格|割引|送料/i;
const hasMoney = s => { MONEY.lastIndex = 0; return MONEY.test(String(s || '')); };
// 介绍里带金额的那半句整个去掉（只挖掉数字，剩下的话读不通）
const dropMoney = s => String(s).split(/(?<=[。！？!?；;，,、\n])/).filter(x => !hasMoney(x)).join('').replace(/[，,、；;]\s*$/, '').replace(/[ \t]{2,}/g, ' ').trim();
const stripMoney = s => String(s).replace(MONEY, '').replace(/[ \t]{2,}/g, ' ').trim();
function noPrice(b) {
  if (!b || !Array.isArray(b.products)) return b;
  const co = b.company; if (co && typeof co === 'object') { for (const k of ['slogan', 'intro']) if (typeof co[k] === 'string' && hasMoney(co[k])) co[k] = dropMoney(co[k]); if (typeof co.heroTag === 'string' && hasMoney(co.heroTag)) co.heroTag = stripMoney(co.heroTag);
    if (Array.isArray(co.history)) for (const h of co.history) if (h && typeof h.text === 'string' && hasMoney(h.text)) h.text = dropMoney(h.text); }
  for (const p of b.products) { delete p.price; delete p.priceConfirmed;
    for (const k of ['name', 'typeName']) if (typeof p[k] === 'string' && hasMoney(p[k])) p[k] = stripMoney(p[k]) || p[k];
    if (Array.isArray(p.images)) for (const im of p.images) if (im && typeof im.tag === 'string' && hasMoney(im.tag)) im.tag = stripMoney(im.tag);
    if (Array.isArray(p.specs)) p.specs = p.specs.filter(s => { const k = String((s && s[0]) || ''), v = String((s && s[1]) || ''); return !PRICE_KEY.test(k) && !hasMoney(k + ' ' + v) && !/할인|折扣|优惠|discount|割引/i.test(v); });
    if (typeof p.desc === 'string' && hasMoney(p.desc)) p.desc = dropMoney(p.desc); }
  if (Array.isArray(b.issues)) b.issues = b.issues.filter(i => !(i && (i.id === 'price' || /价格/.test(i.text || ''))));
  return b;
}
const customFile = path.join(DATA, 'custom.json');
const loadCustom = () => readJson(customFile, { booths: {} });
function allBooths(withDrafts) {
  const base = readJson(path.join(DATA, 'booths.json'), []), c = loadCustom().booths, seen = new Set();
  const out = base.map(b => { seen.add(b.id); return noPrice(c[b.id] || b); });
  for (const b of Object.values(c)) if (!seen.has(b.id)) out.push(noPrice({ ...b, isNew: true }));
  return withDrafts ? out : out.filter(b => !b.draft).map(b => { const { owner, verify, siteSubject, issues, regNoFound, source, builtAt, ...pub } = b; return pub; });
}
function saveBooth(b) { const c = loadCustom(); c.booths[b.id] = noPrice(b); writeJson(customFile, JSON.stringify(c, null, 1)); }

// ---------- 多语言：商家内容按访客的语言给（/api/booths?lang=en）。译文表 data/i18n/tm.json 是「原文 → 各语言」，
// 原文一个字都没变才用得上；商家改过的那句查不到，就先给原文（展位上标「暂未翻译」）。原文另附在 _o 里，给访客「看原文」用。
// 公司全称（legalName）和印章字（seal）不翻：一个是法定名称，一个是商家的标志。
const LANGS = ['zh', 'en', 'ko', 'ja'];
let tmCache = { t: 0, map: new Map() };
function tmMap() { const f = path.join(DATA, 'i18n', 'tm.json'); let t; try { t = fs.statSync(f).mtimeMs; } catch { return new Map(); }
  if (t !== tmCache.t) { let a = []; try { a = readJson(f, []); } catch { } tmCache = { t, map: new Map(a.map(x => [x.zh, x])) }; } return tmCache.map; }
function localize(b0, lang) {
  const src = b0.lang || 'zh'; if (!LANGS.includes(lang)) return { ...b0, i18n: { src, lang: src, n: 0, miss: 0 } };
  // 访客语言和展位原文一样时，别的都不翻；只有品类（精华、面霜…）商家可能是用中文填的，照样换成访客的语言。
  if (lang === src) { const M = tmMap(); return { ...b0, products: (b0.products || []).map(p => { const r = M.get(p.typeName); return r && r[lang] ? { ...p, typeName: r[lang] } : p; }), i18n: { src, lang: src, n: 0, miss: 0 } }; }
  const b = JSON.parse(JSON.stringify(b0)), M = tmMap(), has = s => src === 'zh' ? /[一-龥]/.test(s) : /\p{L}/u.test(s); let n = 0, miss = 0;
  const tr = s => { if (typeof s !== 'string' || !has(s)) return s; const r = M.get(s); if (r && r[lang]) { n++; return r[lang]; } miss++; return s; };
  const c = b.company; c._o = { name: c.name, slogan: c.slogan, intro: c.intro, site: c.site, history: c.history };
  for (const k of ['name', 'slogan', 'intro', 'site', 'heroTag']) c[k] = tr(c[k]); c.history = (c.history || []).map(h => ({ ...h, text: tr(h.text) }));
  b._o = { trade: b.trade }; b.trade = tr(b.trade);
  for (const p of b.products) { p._o = { name: p.name, typeName: p.typeName, desc: p.desc, sizeFrom: p.sizeFrom, specs: p.specs };
    for (const k of ['name', 'typeName', 'desc', 'sizeFrom']) p[k] = tr(p[k]); p.specs = (p.specs || []).map(([k, v]) => [tr(k), tr(v)]); (p.images || []).forEach(im => im.tag = tr(im.tag)); }
  b.i18n = { src, lang, n, miss }; return b;
}

// ---------- 展馆的编排：城市 → 行业 → 馆 → 展位（一个馆 10 个位，0~4 在左边由近到远，5~9 在右边）
// 加一座城市、加一个行业，在这里加一行就行；scene 是这个行业的馆用哪张画面（js/data.js 里的名字）。馆的数量不用写，跟着商家数自己长。
const TRADES20 = ['文化艺术与工艺美术', '消费电子', '美妆个护', '食品饮料', '服装时尚', '家居家具', '汽车出行', '新能源', '生物医药与健康', '农业科技', '工业装备', '建材家装', '珠宝奢侈品', '母婴', '运动户外', '文旅', '教育', '金融科技', '企业软件与 AI', '游戏动漫'];      // 全球统一的 20 个行业，画面是 h_K01…（首尔）、h_C01…（北京）
const trades20 = c => TRADES20.map((t, i) => ({ trade: t, scene: 'h_' + c + String(i + 1).padStart(2, '0') }));
const WORLD = {
  '北京': trades20('C').map((t, i) => i ? t : { ...t, main: true }),      // 北京的主馆就是「文化艺术与工艺美术」
  '首尔': [{ trade: '民俗特色产品', scene: 'seoulB', main: true }, ...trades20('K')],
};
const OLD_TRADE = { '工艺美术': '文化艺术与工艺美术', '护肤品': '美妆个护', '医疗器械': '生物医药与健康' }, canon = t => OLD_TRADE[t] || t;
// 其余 30 国里馆内已经画好的首都（2026-12-01 起）：名单写在 js/arrive30.js 的 HALLS_READY 一行，这里直接读那一行，两边不会对不上。主馆都是「文化艺术与工艺美术」（和北京一样，我定的）
const HALLS_READY = JSON.parse((fs.readFileSync(path.join(ROOT, 'js', 'arrive30.js'), 'utf8').match(/export const HALLS_READY = (\{[^}]*\})/) || [0, '{}'])[1].replace(/'/g, '"'));
for (const [city, code] of Object.entries(HALLS_READY)) WORLD[city] = trades20(code).map((t, i) => i ? t : { ...t, main: true });
const SOON = Object.fromEntries(Object.keys(WORLD).map(c => [c, []]));
const BASE_SLOTS = ['porcelain', 'tea', 'silk', 'wood', 'glass', 'enamel', 'study', 'stone', 'silver', 'bamboo'];      // 北京工艺美术 1 馆的 10 家示例商家
// 没写在这里的行业只有一个不带名字的小项（''），和以前一样。以后哪个行业要分，在这里加一行。
const SUBS = { '食品饮料': ['食品', '饮料', '酒水'] };
const SUB_SCENES = { '北京': { '食品饮料': { '酒水': ['h_C04J1', 'h_C04J2', 'h_C04J3'] } } };
const subScenes = (city, trade, sub) => ((SUB_SCENES[city] || {})[trade] || {})[sub] || null;
const subsOf = trade => SUBS[canon(trade)] || [''], subOk = (trade, sub) => subsOf(trade).includes(sub) ? sub : subsOf(trade)[0];
const tradeOf = (city, trade) => (WORLD[city] || []).find(t => t.trade === canon(trade));
const mainTrade = city => (WORLD[city].find(t => t.main) || WORLD[city][0]).trade;
const placeOf = b => b.place ? { ...b.place, trade: canon(b.place.trade), sub: subOk(b.place.trade, b.place.sub) } : (BASE_SLOTS.includes(b.id) ? { city: '北京', trade: canon('工艺美术'), sub: '', hall: 0, slot: BASE_SLOTS.indexOf(b.id) } : null);
// 现在每个馆里谁在哪个位：{ 城市: { 行业: { 小项: [ [10 个位，每个是 null 或展位] ] } } }。每个小项最后总留一个还有空位的馆。
function occupancy() {
  const occ = {}; for (const [city, T] of Object.entries(WORLD)) { occ[city] = {}; for (const t of T) { occ[city][t.trade] = {}; for (const s of subsOf(t.trade)) occ[city][t.trade][s] = []; } }
  for (const b of allBooths(true)) { const p = placeOf(b); if (!p || !occ[p.city] || !occ[p.city][p.trade]) continue; const H = occ[p.city][p.trade][p.sub]; while (H.length <= p.hall) H.push(Array(10).fill(null)); if (!H[p.hall][p.slot]) H[p.hall][p.slot] = b; }
  for (const [city, T] of Object.entries(occ)) for (const [trade, U] of Object.entries(T)) for (const [sub, H] of Object.entries(U)) { const sc = subScenes(city, trade, sub); while (sc && H.length < sc.length) H.push(Array(10).fill(null)); if (!H.length || !H[H.length - 1].includes(null)) H.push(Array(10).fill(null)); }
  return occ;
}
function firstFree(city, trade, sub) { sub = subOk(trade, sub); const H = occupancy()[city][trade][sub]; for (let h = 0; h < H.length; h++) { const s = H[h].indexOf(null); if (s >= 0) return { city, trade, sub, hall: h, slot: s }; } }
// 以前搭的展位没有记位置：按搭的先后排进北京工艺美术的 2 馆、3 馆……只做一次
function ensurePlaces() { const c = loadCustom(), todo = Object.values(c.booths).filter(b => !placeOf(b)).sort((a, b) => String(a.builtAt).localeCompare(String(b.builtAt))); const M = loadM().list; for (const b of todo) { const m = M.find(x => x.id === b.owner); b.place = (m && autoPlace(m)) || firstFree('北京', canon('工艺美术')); saveBooth(b); } }      // 排到主人注册的城市和行业；没有主人的老数据才放北京主馆

// 旧行业名改成新行业名，只做一次（改之前的数据备份在 备份\）
function migrateTrades() { const c = loadCustom(); let n = 0; for (const x of Object.values(c.booths)) { if (x.place && OLD_TRADE[x.place.trade]) { x.place.trade = canon(x.place.trade); n++; } if (OLD_TRADE[x.trade]) { x.trade = canon(x.trade); n++; } } if (n) writeJson(customFile, JSON.stringify(c, null, 1));
  const M = loadM(); let k = 0; for (const m of M.list) if (OLD_TRADE[m.trade]) { m.trade = canon(m.trade); k++; } if (k) writeJson(merchantsFile, JSON.stringify(M, null, 1)); }
// ---------- 展位骨架：按展馆类别给新展位配骨架（和 js/skeletons.js 的 TRADE_SKELETON 是同一张表，改一处要改两处）。现在只有 L 规格的 5 种
const SK_OF_TRADE = { '消费电子': 'L1', '企业软件与 AI': 'L1', '金融科技': 'L1', '游戏动漫': 'L1', '汽车出行': 'L2', '新能源': 'L2', '工业装备': 'L2', '生物医药与健康': 'L3', '美妆个护': 'L3', '母婴': 'L3',
  '服装时尚': 'L4', '珠宝奢侈品': 'L4', '家居家具': 'L4', '建材家装': 'L4', '运动户外': 'L4', '文化艺术与工艺美术': 'L5', '食品饮料': 'L5', '农业科技': 'L5', '文旅': 'L5', '教育': 'L5', '民俗特色产品': 'L5' };
const SK_OK = /^assets\/(skeletons\/(?:S|M|L|XL)[1-5](?:_(?:BA|BB|BC|BD))?\.jpg|booth\/tea_f\.jpg|merchants\/[\w-]+\/skeleton_f\.jpg)$/;
const skeletonFor = trade => 'assets/skeletons/' + (SK_OF_TRADE[canon(trade)] || 'L5') + '.jpg';
// ---------- 商家账号：注册填 4 项 + 验证码。账号存在 data/merchants.json，登录凭证（一串随机字）放在浏览器里，每次请求带上
const merchantsFile = path.join(DATA, 'merchants.json'), loadM = () => readJson(merchantsFile, { list: [] });
const codes = new Map();      // 手机号或邮箱 → { code, at, tries }
const normContact = s => { s = String(s || '').trim().toLowerCase(); if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) && s.length < 100) return s; const d = s.replace(/[\s-]/g, ''); return /^\+?\d{7,15}$/.test(d) ? d : null; };
const who = req => { const t = String(req.headers['x-merchant'] || ''); return (t.length >= 32 && loadM().list.find(m => m.token === t)) || null; };
const owned = (m, id) => { const b = loadCustom().booths[id]; return b && b.owner === m.id ? b : null; };
const clean = (s, n) => String(s || '').replace(/[<>"]/g, '').trim().slice(0, n);

// ---------- 自动核验：商家点「提交发布」后查 4 项。全过 → 自动上线；有拿不准的 → 转人工；有明确不对的 → 退回并说原因
// 没接的一项：去官方登记库查「是否在营、代表人是否一致」。那要接付费查询服务，还要把企业名称发给第三方，定了再接（接在 REGISTRY 这里）。
const REGISTRY = null;
const local = req => /^(::1|127\.0\.0\.1|::ffff:127\.0\.0\.1)$/.test(req.socket.remoteAddress || '');      // 后台接口只让本机用
function regNoCheck(raw) {
  const s = String(raw || '').toUpperCase().replace(/[\s-]/g, '');
  if (/^[0-9A-HJ-NP-RTUW-Y]{18}$/.test(s)) { const C = '0123456789ABCDEFGHJKLMNPQRTUWXY', W = [1, 3, 9, 27, 19, 26, 16, 17, 20, 29, 25, 13, 8, 24, 10, 30, 28]; let n = 0; for (let i = 0; i < 17; i++) n += C.indexOf(s[i]) * W[i];
    return { no: s, kind: '中国统一社会信用代码', ok: C[(31 - n % 31) % 31] === s[17] }; }
  if (/^\d{10}$/.test(s)) { const W = [1, 3, 7, 1, 3, 7, 1, 3, 5]; let n = 0; for (let i = 0; i < 9; i++) n += +s[i] * W[i]; n += Math.floor(+s[8] * 5 / 10);
    return { no: s, kind: '韩国事业者登记号', ok: (10 - n % 10) % 10 === +s[9] }; }
  return { no: s, kind: '', ok: null };
}
const normName = s => String(s || '').toLowerCase().replace(/股份有限公司|有限责任公司|有限公司|주식회사|\(주\)|㈜|co\.?,?\s*ltd\.?|inc\.?|llc|corp\.?|company|limited/g, '').replace(/[\s\p{P}\p{S}]/gu, '');
const sameName = (a, b) => { a = normName(a); b = normName(b); return !!a && !!b && a === b; };      // 必须整个名字一致，不再用「包含」
function verify(m, b) {
  const checks = [], add = (name, ok, text) => checks.push({ name, ok, text });      // ok：true 过；false 不对；null 拿不准
  if (b.photo && b.photo.src) add('展位内容', b.products.length > 0, b.products.length ? `用的是商家上传的布展效果图，${b.products.length} 件产品，图上钉了 ${(b.pins || []).length} 件` : '展位里一件产品都没有');
  else add('展位内容', b.products.length > 0 && b.placement.length > 0, b.products.length ? (b.placement.length ? `${b.products.length} 件产品，摆了 ${b.placement.length} 个位` : '产品都还没摆到展位上') : '展位里一件产品都没有');
  const r = regNoCheck(m.regNo);
  if (!r.no) add('企业注册号', false, '还没填企业注册号');
  else if (r.ok === null) add('企业注册号', null, '这种格式的注册号系统认不了（目前只认中国 18 位统一社会信用代码、韩国 10 位事业者登记号），转人工看');
  else add('企业注册号', r.ok, r.ok ? `${r.kind}，校验位正确` : `按${r.kind}算，校验位不对，多半是输错了一位`);
  if (r.no && r.ok !== false) { const dup = loadM().list.find(x => x.id !== m.id && x.regNo === r.no); add('有没有被别家用过', dup ? null : true, dup ? '这个注册号已经有另一个账号在用，转人工看' : '没有'); }
  const subj = (b.siteSubject || []).filter(Boolean), site = b.company.site || b.source || '';
  let host = ''; try { host = new URL(site).hostname.replace(/^www\./, ''); } catch { }
  const mail = m.contact.includes('@') ? m.contact.split('@')[1] : '';
  if (!site) add('和官网主体比对', null, '这个展位不是从官网搭的，没有官网可以比对，转人工看');
  else if (subj.some(x => sameName(x, m.company))) add('和官网主体比对', true, `官网上的主体「${subj.find(x => sameName(x, m.company))}」和注册填的企业名称一致`);
  else if (mail && host && (host === mail || host.endsWith('.' + mail))) add('和官网主体比对', null, `注册邮箱的域名和官网 ${host} 一致，但邮箱归属还没验证，转人工看`);
  else add('和官网主体比对', null, subj.length ? `官网上的主体是「${subj[0]}」，注册填的是「${m.company}」，对不上，转人工看` : '官网上没读到公司主体名称，转人工看');
  add('官方登记查询', undefined, REGISTRY ? '' : '还没接登记查询服务：是否在营、代表人是否一致，这一项没查');
  const status = checks.some(c => c.ok === false) ? 'fail' : checks.some(c => c.ok === null) ? 'review' : 'pass';
  return { status, at: new Date().toISOString(), checks };
}

// ---------- 名片夹：访客参观展位的记录存在 data/visits.json（展位 → 访客 → 记录）。留了名片的进商家的名片夹，没留的只算匿名人数
const visitsFile = path.join(DATA, 'visits.json'); let V = null, vT = null;
const visits = () => V || (V = readJson(visitsFile, {})), saveV = () => { clearTimeout(vT); vT = setTimeout(() => writeJson(visitsFile, JSON.stringify(V)), 300); };
function cardRows(b) {
  const name = Object.assign(Object.create(null), Object.fromEntries(b.products.map(p => [p.id, p.name]))), rows = Object.entries(visits()[b.id] || {}).map(([vid, r]) => ({ ...r, vid })), day = new Date(new Date().setHours(0, 0, 0, 0)).toISOString(), week = Date.now() - 7 * 864e5;
  const seen = Object.create(null); for (const r of rows) for (const pid of Object.keys(r.products)) if (name[pid]) seen[pid] = (seen[pid] || 0) + 1;
  const top = Object.keys(seen).sort((x, y) => seen[y] - seen[x])[0];
  const cards = rows.filter(r => r.card).map(r => { const ps = Object.keys(r.products).filter(pid => name[pid]), acts = r.acts.filter(a => a.type === 'ask' || a.type === 'meet');
    return { ...r.card, key: vkey(r.vid), photo: fs.existsSync(photoOf(r.vid)), first: r.first, last: r.last, stay: r.stay, products: ps.map(pid => ({ name: name[pid], video: !!r.products[pid].video })), asks: acts.filter(a => a.type === 'ask').map(a => name[a.pid] || ''), meets: acts.filter(a => a.type === 'meet').map(a => name[a.pid] || ''),
      tag: acts.length ? '主动' : (ps.length >= 2 || r.stay >= 60 || ps.some(pid => r.products[pid].video)) ? '有兴趣' : '路过' }; }).sort((x, y) => (y.tag === '主动') - (x.tag === '主动') || (y.last > x.last ? 1 : -1));
  return { cards, withPhoto: cards.filter(c => c.photo).length, today: cards.filter(c => c.last >= day).length, week: cards.filter(c => Date.parse(c.last) > week).length, anon: { all: rows.filter(r => !r.card).length, today: rows.filter(r => !r.card && r.last >= day).length, top: top ? name[top] : '' } };
}

// ---------- 拍名片自动填：照片传到这里，用装在本机的识别程序（tesseract.js，中文、英文、韩文）读出字，再挑出姓名、公司、职位、联系方式。
// 照片存在 data/cardphotos（一个访客一张），不发给别的服务；只有收到这张名片的商家能看。识别用的语言文件在 data/ocr，缺了会自动下载一次。
const photoDir = path.join(DATA, 'cardphotos'), photoOf = vid => path.join(photoDir, vid + '.jpg'), vkey = vid => crypto.createHash('sha256').update(vid).digest('hex').slice(0, 16);
let ocrWorker = null, ocrQueue = Promise.resolve(); const ocrHits = new Map();
const CJK = '\\u3400-\\u9fff\\uac00-\\ud7af';
const RE_COMPANY = /公司|集团|有限|株式会社|주식회사|㈜|\(주\)|\bco\b\.?|\bltd\b|\binc\b|\bcorp|\bllc\b|\bgmbh\b|group|trading|贸易|科技|实业|工作室|studio|事务所|商行|무역|상사/i;
const RE_TITLE = /经理|总监|主管|总裁|董事|主任|工程师|设计师|主理人|创始人|合伙人|采购|销售|顾问|助理|专员|代表|店长|厂长|总经理|대표|이사|부장|차장|과장|대리|팀장|사원|실장|ceo|cto|cfo|coo|manager|director|president|founder|engineer|designer|buyer|sales|officer|consultant|specialist|partner|owner|head of|lead\b/i;
const RE_ADDR = /地址|路|街|号|楼|室|省|市|区|县|street|road|avenue|\bst\b|\brd\b|floor|address|주소|특별시|광역시|로\s?\d|길\s?\d|,/i;
function parseCard(lines) {
  const fix = t => t.replace(new RegExp(`(?<=[${CJK}])\\s+(?=[${CJK}])`, 'g'), '').replace(/：/g, ':').replace(/\s+/g, ' ').trim();
  const L = lines.filter(l => l.conf >= 60).map(l => ({ h: l.h, t: fix(l.text) })).filter(l => l.t.length >= 2), card = { name: '', company: '', title: '', contact: '' };
  const strip = t => t.replace(/^(公司|单位|职位|职务|姓名|company|title|name)\s*[:：]\s*/i, '');
  let email = '', mobile = '', tel = '';
  for (const l of L) { const e = l.t.replace(/^(e-?mail|邮箱|电子邮件|电邮|이메일|e|m)\s*[.:]\s*/i, '').replace(/\s*([@.])\s*/g, '$1').match(/[a-z0-9][\w.+-]*@[a-z0-9-]+(\.[a-z0-9-]+)+/i); if (e && !email) email = e[0];
    if (/传真|fax|\bf[.:]/i.test(l.t)) continue;
    for (const m of l.t.matchAll(/\+?\d[\d\s().-]{5,18}\d/g)) { const d = m[0].replace(/[^\d+]/g, ''), n = d.replace(/\D/g, '').length; if (n < 7 || n > 15 || l.t.includes('@') && !/[:：]/.test(l.t)) continue;
      const mob = /手机|mobile|cell|\bm[.:]|휴대|핸드폰|\bhp\b/i.test(l.t) || /^(\+?86)?1[3-9]\d{9}$/.test(d) || /^(\+?82|0)10\d{7,8}$/.test(d);
      if (mob && !mobile) mobile = m[0].trim(); else if (!tel) tel = m[0].trim(); } }
  card.contact = email || mobile || tel;
  const plain = L.filter(l => !/@|\d{4,}|www\.|http/i.test(l.t));
  const co = plain.find(l => RE_COMPANY.test(l.t)); if (co) card.company = strip(co.t).slice(0, 60);
  const ti = plain.find(l => l !== co && RE_TITLE.test(l.t) && l.t.length <= 30); if (ti) card.title = strip(ti.t).slice(0, 30);
  const nameLike = t => new RegExp(`^[\\u4e00-\\u9fff·]{2,5}$`).test(t) || /^[가-힯]{2,4}$/.test(t) || /^[A-Z][a-zA-Z'-]+( [A-Z][a-zA-Z'.-]+){1,2}$/.test(t);
  const nm = plain.filter(l => l !== co && l !== ti && !RE_ADDR.test(l.t) && !RE_COMPANY.test(l.t) && !RE_TITLE.test(l.t) && nameLike(strip(l.t))).sort((a, b) => b.h - a.h)[0]; if (nm) card.name = strip(nm.t);
  return card;
}
async function readCard(buf) {
  if (!ocrWorker) { const dir = path.join(DATA, 'ocr'); fs.mkdirSync(dir, { recursive: true }); ocrWorker = require('tesseract.js').createWorker(['chi_sim', 'eng', 'kor'], 1, { cachePath: dir }); ocrWorker.catch(() => { ocrWorker = null; }); }
  const w = await ocrWorker, r = await w.recognize(buf, {}, { blocks: true }), lines = [];
  for (const b of r.data.blocks || []) for (const p of b.paragraphs) for (const l of p.lines) lines.push({ h: l.bbox.y1 - l.bbox.y0, conf: l.confidence, text: l.text });
  return parseCard(lines);
}

// ---------- 摆放规则：一件产品占一个位子，不重复摆，保证选中的每一件都摆得出来。
// 先摆中岛台和前面的展台（看得最清楚），再摆后墙的架子（从齐眼的那一层开始，左右对称着摆）；最高的那件（30 厘米以上）放 F1。
// keep 是已经摆好的：不动它们，新来的产品接着往空位上摆（读一件摆一件、商家自己拖过的位置都不会被打乱）。
// 陈列位在 js/skeletons.js（页面和这里用同一份）。
let SKMOD = null; import('data:text/javascript;charset=utf-8,' + encodeURIComponent(fs.readFileSync(path.join(ROOT, 'js', 'skeletons.js'), 'utf8'))).then(m => { SKMOD = m; }, e => console.error('骨架表没读进来：', e.message));      // 页面用的那个文件，原样读进来当模块用
const slotsOf = b => SKMOD ? SKMOD.skeletonOf(b.skeleton).slots : null;
const place = (products, slots, keep) => SKMOD ? SKMOD.place(products, slots, keep) : (keep || []);

// ---------- 贴链接布展，分两步：① 出清单：把链接交给「布展系统」读首页和列表页，交回一张产品清单，商家勾要哪些；
// ② 只读勾中的：读一件就往展位里放一件（放进商家正开着的那个展位；没开着的才新建一个草稿）。草稿访客看不到。
const jobs = new Map();
function builderJob(payload, on, fail) {
  const rq = http.request({ host: '127.0.0.1', port: BUILDER_PORT, path: '/api/jobs', method: 'POST', headers: { 'Content-Type': 'application/json' } }, r => {
    r.setEncoding('utf8'); let s = ''; r.on('data', d => s += d); r.on('end', () => { let j = {}; try { j = JSON.parse(s); } catch { } if (!j.id) return fail(j.message || '读网站的程序没有回应');
      http.get({ host: '127.0.0.1', port: BUILDER_PORT, path: `/api/jobs/${j.id}/events` }, ev => { ev.setEncoding('utf8'); let buf = '';
        ev.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n\n')) >= 0) { const blk = buf.slice(0, i); buf = buf.slice(i + 2); const t = (blk.match(/^event: (.+)$/m) || [])[1], dt = (blk.match(/^data: (.+)$/m) || [])[1]; if (!t || !dt) continue; let o; try { o = JSON.parse(dt); } catch { continue; }
          try { on(t, o, j.id); } catch (e) { fail('整理展位时出错：' + e.message); } } });
        ev.on('end', () => on('end', null, j.id)); }).on('error', () => fail('读网站的程序连不上'));
    });
  });
  rq.on('error', () => fail('读网站的程序没开。请先在「布展系统」文件夹双击「启动布展台.bat」。')); rq.end(JSON.stringify(payload));
}
function startScan(url, m) {
  for (const [k, j] of jobs) if (j.state !== 'run' && Date.now() - j.at > 36e5) jobs.delete(k);      // 一小时以上的任务记录清掉
  const job = { state: 'run', phase: 'scan', steps: [], url, owner: m.id, at: Date.now() }; const id = 'b' + crypto.randomBytes(4).toString('hex'); jobs.set(id, job);
  const fail = (msg, advice) => { if (job.state !== 'run') return; job.state = 'fail'; job.message = msg; job.advice = advice || []; };
  builderJob({ url, mode: 'scan' }, (t, o, jid) => { job.scanId = jid;
    if (t === 'stage') job.steps.push({ stage: o.stage, state: o.state, note: o.note || '' });
    else if (t === 'candidates') { job.company = o.company || ''; job.candidates = o.list.map(c => ({ key: String(c.key), name: stripTags(hasMoney(c.name) ? stripMoney(c.name) : c.name) || '（没读到名字）', img: /^\/cache\/[\w-]+\/img\/img\d+\.\w+$/.test(c.thumb || '') ? '/api/buildimg' + c.thumb.slice(6) : '', sure: !!c.sure })); }
    else if (t === 'fail') fail(o.message, o.advice);
    else if (t === 'done') { if (job.candidates && job.candidates.length) { job.state = 'pick'; job.at = Date.now(); } else fail('官网读到了，但一件产品也没找到。', ['贴一个产品列表页的链接再试', '或者点左下角「从空展位开始」，直接上传产品图片']); }
    else if (t === 'end' && job.state === 'run') fail('读到一半断了，请再贴一次');
  }, fail);
  return id;
}
const newBoothFor = m => ({ id: 'm' + crypto.randomBytes(5).toString('hex'), owner: m.id, place: autoPlace(m), draft: true, builtAt: new Date().toISOString(), trade: m.trade, skeleton: skeletonFor(m.trade),
  company: { name: m.display, seal: m.display.slice(0, 2), legalName: m.company, slogan: '', color: '#0f5c63', logo: null, intro: '', history: [], hero: null, heroTag: '', site: '' }, issues: [], products: [], placement: [] });
function startPick(job, keys, boothId, m) {
  let b = boothId && owned(m, boothId); if (!b) b = newBoothFor(m);
  if (!b.products.length && !(b.photo && b.photo.src) && SKMOD) b.skeleton = SKMOD.skeletonFor(canon(b.trade || m.trade), keys.length).img;      // 空展位：按选中的件数配规格（同一类里第一个摆得下的），商家不用自己挑
  saveBooth(b);
  Object.assign(job, { state: 'run', phase: 'build', steps: [], boothId: b.id, total: keys.length, n: 0, had: 0, reading: null, skipped: [], at: Date.now() });
  const get = () => loadCustom().booths[b.id], v = x => (x && x.value) || '';
  const fail = (msg, advice) => { if (job.state !== 'run') return; if (job.n) { job.state = 'done'; job.warn = msg; } else { job.state = 'fail'; job.message = msg; job.advice = advice || []; } };
  let take = () => null;
  builderJob({ url: job.url, mode: 'build', scan: job.scanId, picks: keys }, (t, o, jid) => {
    const dir = path.join(ROOT, 'assets', 'merchants', b.id), tag = jid.replace(/\W/g, '').slice(-6);      // 图片存到这个展位自己的文件夹，文件名前面带任务号，同一个展位读几次也不会互相盖掉
    take = local => { if (!local) return null; const src = path.join(BUILDER, local.replace(/^\//, '')); if (!src.startsWith(BUILDER) || !fs.existsSync(src)) return null; fs.mkdirSync(dir, { recursive: true }); const name = tag + '_' + path.basename(src); fs.copyFileSync(src, path.join(dir, name)); return `assets/merchants/${b.id}/${name}`; };
    if (t === 'stage') job.steps.push({ stage: o.stage, state: o.state, note: o.note || '' });
    else if (t === 'found') job.reading = { n: o.n, total: o.total, name: stripTags(String(o.name || '')).slice(0, 60) };
    else if (t === 'company') { const x = get(); if (!x) return; const c = o.company || {}, co = x.company;      // 公司信息：只填空着的，商家自己写过的不动
      if (!co.slogan) co.slogan = v(c.slogan); if (!co.intro) co.intro = v(c.intro); if (!co.logo) co.logo = take(c.logo && c.logo.local); if (!co.hero) { co.hero = take(c.hero && c.hero.local); co.heroTag = (c.hero && c.hero.tag) || ''; }
      if (!(co.history || []).length) co.history = (c.history || []).map(h => ({ year: h.year, text: h.text })); if (co.color === '#0f5c63' && v(c.color)) co.color = v(c.color); if (!co.site) co.site = o.site || job.url;
      if (!(x.siteSubject || []).length) x.siteSubject = [v(c.legalName), v(c.name)].filter(Boolean); if (!x.source) x.source = job.url; if (!x.regNoFound) x.regNoFound = v(c.regNo); saveBooth(cleanBooth(x)); }
    else if (t === 'product') { const x = get(), p = o.product; if (!x || !p) return;
      if (p.key && x.products.some(q => q.key === p.key)) { job.had++; return; }      // 这件展位里已经有了，不再放一遍
      const images = (p.images || []).map(im => ({ src: take(im.local), tag: im.tag || '' })).filter(im => im.src); if (!images.length) return;
      let k = x.products.length + 1; while (x.products.some(q => q.id === 'p' + k)) k++;
      x.products.push({ id: 'p' + k, key: p.key || '', name: p.name, typeName: p.typeName || '产品', desc: p.desc || '', specs: p.specs || [], h: (p.size && p.size.h) || p.h || 0.15, sizeFrom: (p.size && p.size.from) || '', page: String(p.url || '').replace(/^https?:\/\/[^/]+/, ''), video: '', images });
      x.placement = place(x.products, slotsOf(x), x.placement); if (!x.trade) x.trade = p.typeName; saveBooth(cleanBooth(x)); job.n++; }
    else if (t === 'fail') fail(o.message, o.advice);
    else if (t === 'done') { const x = get(); if (x) { const old = (x.issues || []).filter(i => !(o.issues || []).some(k => k.id === i.id)); x.issues = [...old, ...(o.issues || []).map(i => ({ id: i.id, level: i.level, text: i.text }))];
        x.lang = detectLang([x.company.name, x.company.intro, ...x.products.map(p => p.name + ' ' + p.desc)].join(' ')); saveBooth(cleanBooth(x)); const placed = new Set(x.placement.map(k => k.pid)); job.unplaced = x.products.filter(p => !placed.has(p.id)).length; job.count = x.products.length; }
      job.skipped = (o.skipped || []).map(s => ({ name: stripTags(String(s.name || '')).slice(0, 60), why: String(s.why || '') }));
      if (job.n || job.had) job.state = 'done'; else fail('选中的这几件，图片都没读下来。', ['换几件再试', '或者直接上传产品图片']); }
    else if (t === 'end' && job.state === 'run') fail('读到一半断了。已经放进展位的产品都还在，没读到的可以再贴一次链接补上。');
  }, fail);
}
// 新搭的展位自动排位：商家注册时选的城市和行业 → 第一个有空位的馆 → 第一个空位。商家以后可以自己换
function autoPlace(m) { const city = WORLD[m.city] ? m.city : '北京', trade = tradeOf(city, m.trade) ? canon(m.trade) : mainTrade(city); return firstFree(city, trade, m.sub); }

http.createServer(async (req, res) => {
  let u, p0; try { u = new URL(req.url, 'http://x'); p0 = u.pathname; } catch { res.writeHead(400); return res.end(); }
  try {
    if (p0 === '/api/ad') {
      const f = path.join(DATA, 'ad.json');
      if (req.method === 'GET') return send(res, readJson(f, { video: '' }));
      if (req.method === 'POST') { const v = String(JSON.parse(await body(req, 4000)).video || '').trim();
        if (v && !/^https?:\/\/[^\s"'<>]{4,1500}$/.test(v)) return send(res, { ok: false, error: '链接要以 http:// 或 https:// 开头' }, 400);
        writeJson(f, JSON.stringify({ video: v, at: new Date().toISOString() })); return send(res, { ok: true }); }
      return send(res, { ok: false }, 405);
    }
    if (p0 === '/api/register/code' && req.method === 'POST') { const contact = normContact(JSON.parse(await body(req, 2000)).contact);
      if (!contact) return send(res, { ok: false, error: '请填手机号（带区号更好）或邮箱' }, 400);
      for (const [k, v] of codes) if (Date.now() - v.at > 600000) codes.delete(k);      // 过期的验证码顺手清掉
      const old = codes.get(contact); if (old && Date.now() - old.at < 20000) return send(res, { ok: true, demoCode: old.code, exists: loadM().list.some(x => x.contact === contact) });
      if (codes.size >= 5000) return send(res, { ok: false, error: '现在请求的人太多，请稍后再试' }, 429);
      const code = String(crypto.randomInt(100000, 1000000)); codes.set(contact, { code, at: Date.now(), tries: 0 });
      // 演示版：没有接短信和邮件服务，验证码直接回给页面显示。正式版这里改成真的发出去，不再回 demoCode。
      return send(res, { ok: true, demoCode: code, exists: loadM().list.some(x => x.contact === contact) }); }
    if (p0 === '/api/register' && req.method === 'POST') { const j = JSON.parse(await body(req, 4000)), contact = normContact(j.contact), c = contact && codes.get(contact);
      if (!c || Date.now() - c.at > 600000) return send(res, { ok: false, error: '验证码过期了，请重新获取' }, 400);
      if (++c.tries > 6 || String(j.code).trim() !== c.code) return send(res, { ok: false, error: c.tries > 6 ? '试的次数太多，请重新获取验证码' : '验证码不对' }, 400);
      const M = loadM(); let m = M.list.find(x => x.contact === contact);
      if (!m) { const company = clean(j.company, 80), display = clean(j.display, 20), city = WORLD[j.city] ? j.city : '北京', trade = tradeOf(city, j.trade) ? canon(j.trade) : mainTrade(city), sub = subOk(trade, j.sub);       // 城市、行业不认识的，放到北京或那座城市的主馆
        if (company.length < 2 || display.length < 1) return send(res, { ok: false, error: '企业名称、展示名称都要填' }, 400);
        m = { id: 'u' + crypto.randomBytes(5).toString('hex'), token: crypto.randomBytes(24).toString('hex'), company, display, city, trade, sub, contact, at: new Date().toISOString() }; M.list.push(m); writeJson(merchantsFile, JSON.stringify(M, null, 1)); }
      codes.delete(contact); return send(res, { ok: true, token: m.token, merchant: { display: m.display, company: m.company, city: m.city || '北京', trade: m.trade } }); }
    if (p0 === '/api/me' && req.method === 'GET') { const m = who(req); if (!m) return send(res, { ok: false }, 401);
      return send(res, { ok: true, merchant: { display: m.display, company: m.company, city: m.city || '北京', trade: m.trade, sub: subOk(m.trade, m.sub), regNo: m.regNo || '' }, booths: Object.values(loadCustom().booths).filter(b => b.owner === m.id).map(b => ({ id: b.id, name: b.company.name, place: placeOf(b), draft: !!b.draft, status: b.verify && b.verify.status, products: b.products.length, at: b.builtAt || '' })) }); }
    if (p0 === '/api/mybooth' && req.method === 'GET') { const m = who(req), b = m && owned(m, u.searchParams.get('id') || ''); return b ? send(res, { ok: true, booth: b }) : send(res, { ok: false, error: '没找到这个展位' }, 404); }
    if (p0 === '/api/publish' && req.method === 'POST') { const m = who(req); if (!m) return send(res, { ok: false, error: '请先注册' }, 401);
      const j = JSON.parse(await body(req, 4000)), b = owned(m, String(j.id || '')); if (!b) return send(res, { ok: false, error: '这不是你的展位' }, 403);
      if (j.regNo !== undefined) { const M = loadM(), me = M.list.find(x => x.id === m.id); me.regNo = m.regNo = regNoCheck(clean(j.regNo, 40)).no; writeJson(merchantsFile, JSON.stringify(M, null, 1)); }
      b.verify = verify(m, b); b.draft = b.verify.status !== 'pass'; saveBooth(b); return send(res, { ok: true, verify: b.verify, draft: b.draft }); }
    if (p0 === '/api/admin/reviews' && req.method === 'GET') { if (!local(req)) return send(res, { ok: false, error: '后台只能在这台电脑上打开' }, 403); const M = loadM().list;
      return send(res, { ok: true, list: Object.values(loadCustom().booths).filter(b => b.verify && b.verify.status === 'review').map(b => { const m = M.find(x => x.id === b.owner) || {}; return { id: b.id, name: b.company.name, company: m.company, regNo: m.regNo, contact: m.contact, trade: b.trade, site: b.company.site || '', products: b.products.length, at: b.verify.at, checks: b.verify.checks }; }) }); }
    if (p0 === '/api/admin/review' && req.method === 'POST') { if (!local(req)) return send(res, { ok: false, error: '后台只能在这台电脑上打开' }, 403);
      const j = JSON.parse(await body(req, 4000)), b = loadCustom().booths[String(j.id || '')]; if (!b || !b.verify || b.verify.status !== 'review') return send(res, { ok: false, error: '这个展位不在待核对的名单里' }, 400);
      b.verify.status = j.pass ? 'pass' : 'fail'; b.verify.by = 'human'; b.verify.decidedAt = new Date().toISOString(); b.verify.reason = j.pass ? '' : (clean(j.reason, 200) || '人工核对没通过'); b.draft = !j.pass; saveBooth(b); return send(res, { ok: true }); }
    if (p0 === '/api/booth/new' && req.method === 'POST') { const m = who(req); if (!m) return send(res, { ok: false, error: '请先注册' }, 401);      // 没有官网：从空展位开始
      const b = newBoothFor(m); saveBooth(b); return send(res, { ok: true, id: b.id }); }
    if (p0 === '/api/visit' && req.method === 'POST') { const j = JSON.parse(await body(req, 3000)), vid = String(j.vid || ''), bid = String(j.booth || ''), pid = String(j.pid || '').slice(0, 40);
      if (!/^[\w-]{16,64}$/.test(vid) || !allBooths(false).some(b => b.id === bid)) return send(res, { ok: false, error: '参数不对' }, 400);
      const B = visits()[bid] || (visits()[bid] = {}); if (!B[vid] && Object.keys(B).length >= 20000) return send(res, { ok: false, error: '记录满了' }, 429);
      const now = new Date().toISOString(), r = B[vid] || (B[vid] = { first: now, stay: 0, products: {}, acts: [], card: null }); r.last = now;
      if (j.ev === 'withdraw') r.card = null;
      else if (j.card && typeof j.card === 'object') { const c = { name: clean(j.card.name, 30), company: clean(j.card.company, 60), title: clean(j.card.title, 30), contact: clean(j.card.contact, 80) }; if (c.name && c.contact) r.card = c; }
      if ((j.ev === 'ask' || j.ev === 'meet') && !r.card) return send(res, { ok: false, error: '先填名片上的姓名和联系方式，商家才能回复你' }, 400);
      if (pid && pid !== '__proto__' && (j.ev === 'product' || j.ev === 'video') && (own(r.products, pid) || Object.keys(r.products).length < 200)) { const p = own(r.products, pid) ? r.products[pid] : (r.products[pid] = { n: 0 }); if (j.ev === 'video') p.video = true; else p.n++; }
      if (j.ev === 'stay') r.stay = Math.min(86400, r.stay + Math.max(0, Math.min(3600, j.sec | 0)));
      if ((j.ev === 'ask' || j.ev === 'meet') && r.acts.length < 50) r.acts.push({ type: j.ev, pid, at: now });
      saveV(); return send(res, { ok: true }); }
    if (p0 === '/api/card/read' && req.method === 'POST') { const ip = req.socket.remoteAddress || '', hr = Math.floor(Date.now() / 36e5), hk = ip + '|' + hr, n = (ocrHits.get(hk) || 0) + 1;
      if (ocrHits.size > 5000) ocrHits.clear(); ocrHits.set(hk, n); if (n > 40) return send(res, { ok: false, error: '识别的次数太多了，过一会儿再试，或者直接手填' }, 429);
      const buf = await body(req, 6 * 1024 * 1024), jpg = buf[0] === 0xff && buf[1] === 0xd8, png = buf[0] === 0x89 && buf[1] === 0x50, webp = buf.slice(8, 12).toString() === 'WEBP';
      if (!jpg && !png && !webp) return send(res, { ok: false, error: '只认 jpg、png、webp 照片' }, 400);
      const vid = u.searchParams.get('vid') || ''; if (/^[\w-]{16,64}$/.test(vid)) { fs.mkdirSync(photoDir, { recursive: true }); fs.writeFileSync(photoOf(vid), buf); }
      const job = ocrQueue.then(() => readCard(buf)); ocrQueue = job.catch(() => { });
      const card = await Promise.race([job, new Promise((_, bad) => setTimeout(() => bad(new Error('识别超时了，请直接手填')), 40000))]);
      return send(res, { ok: true, card, found: Object.values(card).filter(Boolean).length }); }
    if (p0 === '/api/card/photo/delete' && req.method === 'POST') { const vid = String(JSON.parse(await body(req, 500)).vid || ''); if (/^[\w-]{16,64}$/.test(vid)) fs.rmSync(photoOf(vid), { force: true }); return send(res, { ok: true }); }
    if (p0 === '/api/cards/photo' && req.method === 'GET') { const m = who(req), b = m && owned(m, u.searchParams.get('b') || ''), k = u.searchParams.get('k') || ''; if (!b) return send(res, { ok: false }, 403);
      const hit = Object.entries(visits()[b.id] || {}).find(([vid, r]) => r.card && vkey(vid) === k), f = hit && photoOf(hit[0]); if (!f || !fs.existsSync(f)) return send(res, { ok: false }, 404);
      res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-store' }); return res.end(fs.readFileSync(f)); }
    if (p0 === '/api/cards' && req.method === 'GET') { const m = who(req), b = m && owned(m, u.searchParams.get('b') || ''); if (!b) return send(res, { ok: false, error: '只能看自己展位的名片夹' }, 403);
      const d = cardRows(b); if (!u.searchParams.has('csv')) return send(res, { ok: true, name: b.company.name, ...d });
      const q = s => '"' + String(s == null ? '' : s).replace(/"/g, '""').replace(/^([=+\-@])/, "'$1") + '"';
      const csv = '﻿' + [['姓名', '公司', '职位', '联系方式', '有名片照片', '标记', '最近来访', '停留秒数', '看过的产品', '询价', '预约洽谈'], ...d.cards.map(c => [c.name, c.company, c.title, c.contact, c.photo ? '有' : '', c.tag, c.last, c.stay, c.products.map(p => p.name + (p.video ? '（开声音看了视频）' : '')).join('、'), c.asks.join('、'), c.meets.join('、')])].map(r => r.map(q).join(',')).join('\r\n');
      res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(csv); }
    if (p0 === '/api/hallpick') { const f = path.join(__dirname, 'data', 'hallpick.json'); let P = {}; try { P = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) {}      // 选图页（pick.html）：每个行业馆挑了哪一张。键 K01~K20 / C01~C20，值 A/B/C
      if (req.method === 'POST') { const j = JSON.parse(await body(req, 400)); if (!/^[KC](0[1-9]|1[0-9]|20)$/.test(String(j.k)) || !/^[ABC]?$/.test(String(j.v))) return send(res, { ok: false }, 400); if (j.v) P[j.k] = j.v; else delete P[j.k]; writeJson(f, JSON.stringify(P)); }
      return send(res, { ok: true, picks: P }); }
    if (p0 === '/api/world' && req.method === 'GET') { const m = who(req), occ = occupancy();       // 访客和商家都用：每个馆每个位的情况。没上线的展位只说「有人了」，不给名字
      const cities = {}; for (const [city, T] of Object.entries(WORLD)) cities[city] = T.map(t => ({ ...t, subs: subsOf(t.trade), hallSub: subsOf(t.trade).flatMap((s, k) => occ[city][t.trade][s].map(() => k)), hallScene: subsOf(t.trade).flatMap(s => { const sc = subScenes(city, t.trade, s); return occ[city][t.trade][s].map((_, i) => sc ? sc[i % sc.length] : t.scene); }), halls: subsOf(t.trade).flatMap(s => occ[city][t.trade][s]).map(H => H.map(b => b ? { id: b.draft ? undefined : b.id, live: !b.draft, name: b.draft ? undefined : b.company.name, mine: !!(m && b.owner === m.id) || undefined, myId: m && b.owner === m.id ? b.id : undefined } : null)) }));
      return send(res, { ok: true, cities, soon: SOON }); }
    if (p0 === '/api/place' && req.method === 'POST') { const m = who(req); if (!m) return send(res, { ok: false, error: '请先注册' }, 401);
      const j = JSON.parse(await body(req, 2000)), b = owned(m, String(j.id || '')), hall = j.hall | 0, slot = j.slot | 0; if (!b) return send(res, { ok: false, error: '这不是你的展位' }, 403);
      if (!tradeOf(j.city, j.trade)) return send(res, { ok: false, error: '这个城市或行业还没开放' }, 400);
      j.trade = canon(j.trade); j.sub = subOk(j.trade, j.sub); const H = occupancy()[j.city][j.trade][j.sub]; if (hall < 0 || hall >= H.length || slot < 0 || slot > 9) return send(res, { ok: false, error: '没有这个位子' }, 400);
      if (H[hall][slot] && H[hall][slot].id !== b.id) return send(res, { ok: false, error: '这个位子刚被别人订了，换一个' }, 409);
      b.place = { city: j.city, trade: j.trade, sub: j.sub, hall, slot }; b.trade = j.trade; saveBooth(b); return send(res, { ok: true, place: b.place }); }
    if (p0 === '/api/booths' && req.method === 'GET') { const lang = u.searchParams.get('lang'), all = allBooths(u.searchParams.has('all') && local(req)); return send(res, lang ? all.map(b => localize(b, lang)) : all); }
    if (p0 === '/api/booth' && req.method === 'POST') { const m = who(req); if (!m) return send(res, { ok: false, error: '请先注册' }, 401); let b = JSON.parse(await body(req)).booth;
      if (!b || !/^[\w-]{1,40}$/.test(b.id || '') || !Array.isArray(b.products) || !Array.isArray(b.placement)) return send(res, { ok: false, error: '展位数据不对' }, 400);
      const old = owned(m, b.id); if (!old) return send(res, { ok: false, error: '这不是你的展位' }, 403);
      if ([...jobs.values()].some(j => j.state === 'run' && j.phase === 'build' && j.boothId === b.id)) return send(res, { ok: false, error: '官网的产品还在一件件读进这个展位，读完再改' }, 409);      // 读的时候服务端在往展位里加产品，这时页面整份存回来会把刚加的盖掉
      b = cleanBooth(b);
      if (b.photo && !(b.photo.src && String(b.photo.src).startsWith(`assets/uploads/${b.id}/`))) delete b.photo;       // 效果图只能是传到自己展位下面的图
      delete b.isNew; if (!SK_OK.test(String(b.skeleton || ''))) b.skeleton = old.skeleton; b.owner = m.id; b.lang = old.lang; b.place = old.place; b.draft = old.draft; b.verify = old.verify; b.siteSubject = old.siteSubject; b.source = old.source; b.regNoFound = old.regNoFound; b.company.site = old.company.site;
      if (!b.draft && !b.products.length) return send(res, { ok: false, error: '已经上线的展位至少要留一件产品' }, 400);
      saveBooth(b); return send(res, { ok: true }); }
    if (p0 === '/api/upload' && req.method === 'POST') { const bid = u.searchParams.get('b') || '', ext = path.extname(u.searchParams.get('name') || '').toLowerCase();
      const m = who(req); if (!m || !owned(m, bid)) return send(res, { ok: false, error: '请先注册，并且只能往自己的展位传文件' }, 403);
      if (!UPLOAD_OK[ext]) return send(res, { ok: false, error: '只收 jpg、png、webp 图片和 mp4、webm 视频' }, 400);
      const buf = await body(req, UPLOAD_MAX), dir = path.join(ROOT, 'assets', 'uploads', bid); fs.mkdirSync(dir, { recursive: true });
      const name = Date.now().toString(36) + crypto.randomBytes(3).toString('hex') + ext; fs.writeFileSync(path.join(dir, name), buf);
      return send(res, { ok: true, src: `assets/uploads/${bid}/${name}`, kind: ext === '.mp4' || ext === '.webm' ? 'video' : 'image' }); }
    if (p0 === '/api/build' && req.method === 'POST') { const url = String(JSON.parse(await body(req, 4000)).url || '').trim();
      if (!/^https?:\/\/[^\s"'<>]{4,1500}$/.test(url)) return send(res, { ok: false, error: '请贴一个 http:// 或 https:// 开头的官网链接' }, 400);
      const m = who(req); if (!m) return send(res, { ok: false, error: '请先注册' }, 401);
      const runs = [...jobs.values()].filter(j => j.state === 'run');      // 每个商家同时只读一个官网；全部加起来最多 6 个（每个都要开一个浏览器）
      if (runs.some(j => j.owner === m.id)) return send(res, { ok: false, error: '上一个官网还在读，读完再贴下一个' }, 429);
      if (runs.length >= 6) return send(res, { ok: false, error: '现在读官网的人太多，请过几分钟再试' }, 429);
      return send(res, { ok: true, id: startScan(url, m) }); }
    const pk = p0.match(/^\/api\/build\/(\w+)\/pick$/); if (pk && req.method === 'POST') { const m = who(req), j = jobs.get(pk[1]); if (!m || !j || j.owner !== m.id) return send(res, { ok: false, error: '没有这个任务' }, 404);      // 商家勾完了：只读勾中的
      if (j.state !== 'pick') return send(res, { ok: false, error: j.state === 'run' ? '已经在读了' : '这张清单已经用过了，请重新贴一次链接' }, 409);
      const q = JSON.parse(await body(req, 60000)), ok = new Set(j.candidates.map(c => c.key)), keys = [...new Set((Array.isArray(q.keys) ? q.keys : []).map(String))].filter(k => ok.has(k)).slice(0, 60);
      if (!keys.length) return send(res, { ok: false, error: '至少勾一件产品' }, 400);
      startPick(j, keys, String(q.booth || ''), m); return send(res, { ok: true, boothId: j.boothId, total: keys.length }); }
    const bi = p0.match(/^\/api\/buildimg\/([\w-]+)\/img\/(img\d+\.(?:jpg|jpeg|png|webp|avif|gif))$/); if (bi && req.method === 'GET') { const f = path.join(BUILDER, 'cache', bi[1], 'img', bi[2]);      // 清单上的小图：读取程序存在本机的副本（svg 不发）
      if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': TYPES[path.extname(f).toLowerCase()], 'Cache-Control': 'max-age=3600' }); return fs.createReadStream(f).on('error', () => res.destroy()).pipe(res); }
    const m = p0.match(/^\/api\/build\/(\w+)$/); if (m) { const j = jobs.get(m[1]); if (!j) return send(res, { state: 'fail', message: '没有这个任务' }, 404); const { scanId, owner, ...pub } = j; return send(res, pub); }
  } catch (e) { return send(res, { ok: false, error: e.message }, 400); }

  let p; try { p = decodeURIComponent(p0); } catch { res.writeHead(400); return res.end(); }
  if (p === '/') p = '/index.html';
  if (/[:\0]|[\/\\. ]$/.test(p)) { res.writeHead(403); return res.end(); }      // 冒号（Windows 的备用数据流）、结尾的斜杠/点/空格会绕过下面的拦截
  const file = path.normalize(path.join(ROOT, p)), rel = file.slice(ROOT.length);
  if (!file.startsWith(ROOT) || (/^[\\/]data([\\/]|$)/i.test(rel) && !/^[\\/]data[\\/](booths\.json|booth\.json|ad\.json|hallpick\.json|i18n[\\/][^\\/]+)$/i.test(rel))) { res.writeHead(403); return res.end(); }      // data 下只发白名单里的；账号、草稿、名片不当文件发出去
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end('not found'); }
    const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', head = { 'Content-Type': type, 'Cache-Control': 'no-cache', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Private-Network': 'true', 'Accept-Ranges': 'bytes', ...(type === 'image/svg+xml' ? { 'Content-Security-Policy': "sandbox; default-src 'none'; style-src 'unsafe-inline'" } : {}) };      // svg 直接打开时不让它跑脚本
    const rg = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');      // 视频要能拖着看，得支持分段取
    if (rg) { const s = rg[1] ? +rg[1] : 0, e = rg[2] ? Math.min(+rg[2], st.size - 1) : st.size - 1; if (s > e) { res.writeHead(416); return res.end(); }
      res.writeHead(206, { ...head, 'Content-Range': `bytes ${s}-${e}/${st.size}`, 'Content-Length': e - s + 1 }); return fs.createReadStream(file, { start: s, end: e }).on('error', () => res.destroy()).pipe(res); }
    res.writeHead(200, { ...head, 'Content-Length': st.size }); fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });
}).listen(PORT, () => { try { migrateTrades(); ensurePlaces(); } catch (e) { console.error('启动时整理数据失败（数据文件可能损坏，没有改动任何数据）：', e.message); } console.log('万境 2D: http://localhost:' + PORT); });
process.on('unhandledRejection', e => console.error('unhandledRejection', e));
process.on('uncaughtException', e => console.error('uncaughtException', e));
