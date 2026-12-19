// 读官网：用这台电脑装的 Chrome（不弹窗口）把商家官网读一遍，交出原始材料给 analyze.js 整理。
//
// 读的顺序：首页 → 「关于」页 → 产品列表页 → 一个个产品详情页。只读同一个网站（含子域名），不跟到别的网站。
// 守的线（方案第五节第 1 步）：
//   - 只读公网的 http/https 地址；指向内部网络的地址一律不读（不让人借我们的服务器探别人的内网）。
//   - 遵守网站的 robots 规则；读取程序亮明身份（浏览器标识后面带 WanjingBoothReader）。
//   - 被拦了就停：不换身份、不绕验证码、不找别的入口，把原因和替代办法告诉商家。
//   - 页面之间至少隔 1 秒。
// 上限是初值，测过再改：见 LIMITS。
import puppeteer from 'puppeteer-core';
import dns from 'node:dns/promises';
import dnsCb from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import fs from 'node:fs/promises';
import path from 'node:path';

export const READER_NAME = 'WanjingBoothReader/0.1';
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export const LIMITS = {
  pages: 75,            // 一次最多读多少页
  productPages: 60,     // 其中产品详情页最多多少页
  candidates: 120,      // 清单里最多列多少件给商家勾
  probes: 5,            // 出清单时，拿不准是不是产品的页面最多点开几个看看
  totalMs: 8 * 60e3,    // 一次最多读多久
  pageMs: 30e3,         // 一页最多等多久
  gapMs: 1000,          // 页面之间隔多久
  imgsPerProduct: 4,    // 每件产品最多存几张图
  imgBytes: 15e6,       // 一张图最大多少字节
};

export class ReadError extends Error {
  constructor(kind, message, advice) { super(message); this.kind = kind; this.advice = advice || []; }
}
const ADVICE_UPLOAD = ['上传产品图片和画册（PDF）', '上传官网页面的截图', '请官网管理员放行读取程序 ' + READER_NAME];

// ------------------------------------------------------------------ 地址检查
function privateV4(ip) {
  const [a, b] = ip.split('.').map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
}
function privateIp(ip) {
  if (net.isIPv4(ip)) return privateV4(ip);
  const v = ip.toLowerCase();
  if (v === '::1' || v === '::') return true;
  if (v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe8') || v.startsWith('fe9') || v.startsWith('fea') || v.startsWith('feb')) return true;
  const m = v.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  return m ? privateV4(m[1]) : false;
}
const dnsCache = new Map();
async function hostIsPublic(hostname) {
  if (net.isIP(hostname)) return !privateIp(hostname);
  if (!dnsCache.has(hostname)) {
    dnsCache.set(hostname, dns.lookup(hostname, { all: true }).then(a => a.length > 0 && a.every(x => !privateIp(x.address)), () => false));
  }
  return dnsCache.get(hostname);
}

// 取一个网址的内容：每一跳（包括重定向）都重新检查是不是公网；连接时用的就是检查过的那个 IP（自己的 lookup，检查和连接是同一次解析，
// 不会「检查时是公网、连的时候变成 127.0.0.1」）。读 robots、网店清单、存图片都走这里，不用默认会自己跟着跳的 fetch。
function pinnedLookup(allowed) {
  return (hostname, opts, cb) => {
    if (typeof opts === 'function') { cb = opts; opts = {}; }
    dnsCb.lookup(hostname, { ...opts, all: true }, (err, addrs) => {
      if (err) return cb(err);
      if (!allowed && !addrs.every(a => !privateIp(a.address))) return cb(new Error('地址指向内部网络'));
      if (opts && opts.all) cb(null, addrs); else cb(null, addrs[0].address, addrs[0].family);
    });
  };
}
async function safeGet(url, { headers = {}, timeout = 20000, allowLocal = new Set(), maxBytes = 30e6, hops = 5 } = {}) {
  let u = new URL(url);
  for (let i = 0; i <= hops; i++) {
    if (!/^https?:$/.test(u.protocol)) throw new Error('不是网页地址');
    const local = allowLocal.has(u.host), host = u.hostname.replace(/^\[|\]$/g, '');
    if (!local && net.isIP(host) && privateIp(host)) throw new Error('地址指向内部网络');
    const cur = u;
    const r = await new Promise((ok, bad) => {
      const req = (cur.protocol === 'https:' ? https : http).request(cur, { method: 'GET', headers: { 'Accept-Encoding': 'identity', ...headers }, lookup: pinnedLookup(local), signal: AbortSignal.timeout(timeout) }, res => {
        const st = res.statusCode;
        if (st >= 300 && st < 400 && res.headers.location) { res.resume(); try { return ok({ redirect: new URL(res.headers.location, cur) }); } catch { return bad(new Error('跳转地址不对')); } }
        const ch = []; let n = 0;
        res.on('data', d => { n += d.length; if (n > maxBytes) req.destroy(new Error('内容太大')); else ch.push(d); });
        res.on('end', () => ok({ status: st, headers: res.headers, buf: Buffer.concat(ch) }));
        res.on('error', bad);
      });
      req.on('error', bad); req.end();
    });
    if (r.redirect) { u = r.redirect; continue; }
    const buf = r.buf;
    return { ok: r.status >= 200 && r.status < 300, status: r.status, buf, headers: { get: k => { const v = r.headers[String(k).toLowerCase()]; return Array.isArray(v) ? v.join(', ') : (v ?? null); } }, text: () => buf.toString('utf8'), json: () => JSON.parse(buf.toString('utf8')) };
  }
  throw new Error('跳转太多次');
}
// 去掉 svg 里能执行的东西（脚本、事件属性、foreignObject、javascript: 链接）。svg 是商家官网的东西，直接打开这个文件不能让它跑脚本
export function sanitizeSvg(s) {
  return String(s).replace(/<!DOCTYPE[^>[]*(\[[\s\S]*?\])?[^>]*>/gi, '').replace(/<!ENTITY[\s\S]*?>/gi, '')
    .replace(/<(script|foreignObject|iframe|object|embed)\b[\s\S]*?<\/\1\s*>/gi, '').replace(/<(script|foreignObject|iframe|object|embed)\b[^>]*>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '').replace(/(href\s*=\s*["'])\s*(?:javascript|data):[^"']*/gi, '$1#');
}

// allowLocal：本机的示例官网（localhost:4301）这类事先登记过的地址，可以读
export async function checkUrl(raw, allowLocal = new Set()) {
  let u;
  try { u = new URL(String(raw || '').trim()); } catch { throw new ReadError('bad-url', '这不是一个网址。请贴完整的官网地址，比如 https://www.example.com'); }
  if (!/^https?:$/.test(u.protocol)) throw new ReadError('bad-url', '只能读 http 或 https 开头的网址。');
  u.hash = '';
  if (allowLocal.has(u.host)) return u;
  if (u.port && u.port !== '80' && u.port !== '443') throw new ReadError('bad-url', '只读普通网站端口（80、443）的网址。');
  if (net.isIP(u.hostname)) throw new ReadError('bad-url', '请贴网站的域名，不要贴数字地址。');
  if (!(await hostIsPublic(u.hostname))) throw new ReadError('not-found', '找不到这个网站，或它指向内部网络。请检查网址。');
  return u;
}

// 同一个网站：主域名相同（www.a.com 和 shop.a.com 算一个）
const SLD = new Set(['com', 'net', 'org', 'gov', 'edu', 'co', 'ac', 'or', 'ne', 'go']);      // com.cn、co.uk、com.au、co.kr 这类：可注册的域名是三段，不是两段
const baseDomain = h => { const p = h.split('.'); return p.slice(-(p.length >= 3 && p[p.length - 1].length === 2 && SLD.has(p[p.length - 2]) ? 3 : 2)).join('.'); };
const sameSite = (a, b) => a.host === b.host || (!net.isIP(a.hostname) && baseDomain(a.hostname) === baseDomain(b.hostname) && a.port === b.port);

// ------------------------------------------------------------------ robots 规则（Disallow / Allow，认 * 和结尾的 $；最长的那条说了算）
async function loadRobots(origin, allowLocal = new Set()) {
  const rules = [];
  try {
    const r = await safeGet(origin + '/robots.txt', { headers: { 'User-Agent': READER_NAME }, timeout: 8000, allowLocal, maxBytes: 1e6 });
    if (r.ok && /text\/plain/.test(r.headers.get('content-type') || 'text/plain')) {
      let mine = false, any = false;
      for (const line of (await r.text()).split(/\r?\n/)) {
        const m = line.replace(/#.*/, '').trim().match(/^([\w-]+)\s*:\s*(.*)$/); if (!m) continue;
        const k = m[1].toLowerCase(), v = m[2].trim();
        if (k === 'user-agent') { const a = v.toLowerCase(); mine = a === '*' || a.includes('wanjing'); any = any || mine; }
        else if (mine && (k === 'disallow' || k === 'allow') && v) rules.push({ allow: k === 'allow', p: v, re: new RegExp('^' + v.replace(/\$$/, '').split('*').map(x => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + (v.endsWith('$') ? '$' : '')) });      // * 代表任意一段字，结尾的 $ 代表到此为止
      }
    }
  } catch { /* 读不到 robots 就当没有限制 */ }
  return { allowed(p) { let best = null; for (const r of rules) if (r.re.test(p) && (!best || r.p.length > best.p.length || (r.p.length === best.p.length && r.allow))) best = r; return !best || best.allow; }, count: rules.length };
}

// ------------------------------------------------------------------ 在页面里跑的提取（只取人眼看得见的东西）
/* eslint-disable no-undef */
function extractInPage() {
  const vis = el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && parseFloat(s.opacity || '1') > 0.05; };
  const txt = el => (el && el.innerText || '').replace(/\s+/g, ' ').trim();
  const abs = s => { try { return new URL(s, location.href).href; } catch { return ''; } };
  const meta = n => (document.querySelector(`meta[name="${n}"],meta[property="${n}"]`) || {}).content || '';
  const bestSrc = img => {
    let best = img.currentSrc || img.src || img.getAttribute('data-src') || img.getAttribute('data-original') || '';
    const ss = img.getAttribute('srcset') || img.getAttribute('data-srcset');
    if (ss) { let bw = 0; for (const part of ss.split(',')) { const [u, d] = part.trim().split(/\s+/); const w = parseFloat(d) || 1; if (u && w >= bw) { bw = w; best = u; } } }
    return abs(best);
  };
  const inChrome = el => !!el.closest('header,nav,footer,[class*="footer"],[id*="footer"],[class*="header"],[id*="header"]');
  const ld = [];
  for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
    try { const j = JSON.parse(s.textContent); const push = o => { if (Array.isArray(o)) o.forEach(push); else if (o && typeof o === 'object') { if (o['@graph']) push(o['@graph']); else ld.push(o); } }; push(j); } catch { /* 坏的就跳过 */ }
  }
  const images = [];
  for (const img of document.images) {
    const w = img.naturalWidth, h = img.naturalHeight; if (!vis(img) || w < 120 || h < 120) continue;
    const r = img.getBoundingClientRect(), a = img.closest('a');
    images.push({ src: bestSrc(img), w, h, alt: img.alt || '', tag: img.dataset.tag || '', chrome: inChrome(img), top: Math.round(r.top + scrollY), rw: Math.round(r.width), rh: Math.round(r.height), link: a ? abs(a.getAttribute('href') || '') : '', cls: (img.className || '') + ' ' + (img.id || '') });
  }
  const bg = [];
  for (const el of document.querySelectorAll('section,div,header,figure')) {
    const m = getComputedStyle(el).backgroundImage.match(/url\(["']?(.*?)["']?\)/); if (!m) continue;
    const r = el.getBoundingClientRect(); if (r.width < 600 || r.height < 250) continue;
    bg.push({ src: abs(m[1]), rw: Math.round(r.width), rh: Math.round(r.height), top: Math.round(r.top + scrollY) }); if (bg.length > 6) break;
  }
  // 卡片：带图的链接，按“父元素的样子”分组，同样子的有 3 个以上就是一排商品
  const links = [];
  const sig = el => { const p = el.parentElement, g = p && p.parentElement; return [el.tagName, el.className, p && p.tagName, p && p.className, g && g.tagName, g && g.className].join('|'); };
  for (const a of document.querySelectorAll('a[href]')) {
    const href = abs(a.getAttribute('href')); if (!href || href.startsWith('javascript')) continue;
    const img = a.querySelector('img') || (a.closest('li,article,div') && a.closest('li,article,div').querySelector('img'));
    const card = img ? (a.closest('article,li,[class*="card"],[class*="item"],[class*="product"],[class*="goods"]') || a) : null;
    links.push({ href, text: txt(a).slice(0, 80), nav: !!a.closest('header,nav'), foot: !!a.closest('footer'), img: img ? bestSrc(img) : '', imgW: img ? img.naturalWidth : 0, alt: img ? (img.alt || '').slice(0, 120) : '', card: card ? sig(card) : '', cardText: card ? txt(card).slice(0, 160) : '', visible: vis(a) });
    if (links.length > 400) break;
  }
  const paras = [];
  const main = document.querySelector('main,article,[role="main"]') || document.body;
  for (const el of main.querySelectorAll('h1,h2,h3,p,li,blockquote')) {
    if (inChrome(el) || !vis(el) || el.closest('a')) continue;
    const t = txt(el); if (t.length < 4) continue;
    paras.push({ tag: el.tagName.toLowerCase(), t: t.slice(0, 500), cls: el.className || '' }); if (paras.length > 80) break;
  }
  const specs = [];
  for (const dl of main.querySelectorAll('dl')) { const dts = dl.querySelectorAll('dt'); for (const dt of dts) { const dd = dt.nextElementSibling; if (dd && dd.tagName === 'DD') specs.push([txt(dt), txt(dd)]); } }
  for (const tr of main.querySelectorAll('table tr')) { const c = tr.querySelectorAll('th,td'); if (c.length === 2) specs.push([txt(c[0]), txt(c[1])]); }
  const priceEl = [...main.querySelectorAll('[class*="price"],[itemprop="price"],[id*="price"]')].find(vis);
  const priceText = priceEl ? txt(priceEl) : ((txt(main).match(/[¥￥]\s?\d[\d,]*(\.\d+)?|RMB\s?\d[\d,]*|\$\s?\d[\d,]*(\.\d+)?/) || [])[0] || '');
  const h1 = document.querySelector('h1');
  const logoImg = [...document.images].find(i => /logo/i.test((i.className || '') + (i.id || '') + (i.alt || '') + (i.src || '') + ((i.parentElement && i.parentElement.className) || ''))) ||
    [...document.querySelectorAll('header img')].find(i => i.naturalHeight > 0 && i.getBoundingClientRect().height <= 140);
  const logoSvg = !logoImg && document.querySelector('header svg, [class*="logo"] svg');
  return {
    url: location.href, title: document.title, lang: document.documentElement.lang || '',
    meta: { desc: meta('description'), ogTitle: meta('og:title'), ogSite: meta('og:site_name'), ogImage: abs((() => { const all = [...document.querySelectorAll('meta[property="og:image"],meta[name="og:image"]')].map(m => m.content).filter(Boolean); return all.find(u => { try { return new URL(u, location.href).host.replace(/^www\./, '') === location.host.replace(/^www\./, ''); } catch { return false; } }) || all[all.length - 1] || ''; })()), ogDesc: meta('og:description'), ogType: meta('og:type'), themeColor: meta('theme-color'), appName: meta('application-name') },
    icons: [...document.querySelectorAll('link[rel*="icon"]')].map(l => ({ href: abs(l.getAttribute('href')), sizes: l.getAttribute('sizes') || '' })),
    ld, h1: h1 ? txt(h1) : '', h1Top: h1 ? Math.round(h1.getBoundingClientRect().top + scrollY) : 0,
    logo: logoImg ? { src: bestSrc(logoImg), w: logoImg.naturalWidth, h: logoImg.naturalHeight, alt: logoImg.alt || '' } : (logoSvg ? { svg: logoSvg.outerHTML.slice(0, 20000) } : null),
    nav: links.filter(l => l.nav && l.text).slice(0, 40).map(l => ({ text: l.text, href: l.href })),
    links, images, bg, paras, specs: specs.slice(0, 30), priceText,
    videos: [...document.querySelectorAll('video')].map(v => ({ src: abs(v.currentSrc || v.getAttribute('src') || (v.querySelector('source') || {}).src || ''), poster: abs(v.getAttribute('poster') || '') })).filter(v => v.src),
    embeds: [...document.querySelectorAll('iframe')].map(f => abs(f.getAttribute('src') || '')).filter(s => /youtube|youku|bilibili|vimeo|v\.qq|ixigua|douyin/.test(s)),
    footer: txt(document.querySelector('footer') || document.body).slice(-1200),
    blocked: /阻断|拒绝访问|访问被拒|Access Denied|Forbidden|Attention Required|captcha|验证码|安全验证|请完成验证/i.test(document.title + ' ' + txt(document.body).slice(0, 400)),
    shopify: !!window.Shopify,
  };
}
/* eslint-enable no-undef */

async function autoScroll(page, steps = 14) {      // 往下滚几屏，让懒加载的图出来。产品页滚得少一些，省时间
  await page.evaluate(async steps => {
    for (let i = 0; i < steps; i++) { const y = scrollY; scrollBy(0, innerHeight * 0.9); await new Promise(r => setTimeout(r, steps > 8 ? 220 : 160)); if (scrollY === y) break; }
    scrollTo(0, 0); await new Promise(r => setTimeout(r, 150));
  }, steps);
}

// ------------------------------------------------------------------ 读一个网站
// emit(type, data)：读到一点报一点，界面上出来一点显示一点
// mode：'full' 一口气读完（老流程）；'scan' 只读首页和列表页，交出一张产品清单（queue）给商家勾；
//       'build' 接着 scan 的结果（prior），只读勾中的那些（picks 是清单里的 key），读一件交一件（onProduct）。
export async function readSite(startUrl, { emit = () => {}, jobDir, allowLocal = new Set(), mode = 'full', prior = null, picks = null, onReady = async () => {}, onProduct = async () => {} } = {}) {
  const t0 = Date.now();
  const start = await checkUrl(startUrl, allowLocal);
  const local = allowLocal.has(start.host);
  emit('stage', { stage: 'read', state: 'run', note: '打开 ' + start.host });
  let robots = await loadRobots(start.origin, allowLocal), lastErr = '';
  const robotsBy = new Map([[start.origin, robots]]);      // 每个网站（含子域名）各用各自的 robots 规则
  const robotsOf = async o => { if (!robotsBy.has(o)) robotsBy.set(o, await loadRobots(o, allowLocal)); return robotsBy.get(o); };
  if (!robots.allowed(start.pathname + start.search)) throw new ReadError('robots', '这个网站的 robots 规则不让程序读这一页，我们照规矩没有读。', ADVICE_UPLOAD);

  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-first-run', '--no-default-browser-check', '--disable-extensions', '--mute-audio'] });
  const pages = [];             // 读过的页：{url, kind, title}
  const raw = {};               // url → 提取结果
  try {
    const page = await browser.newPage();
    await page.setUserAgent((await browser.userAgent()) + ' ' + READER_NAME);
    await page.setViewport({ width: 1366, height: 900 });
    await page.setRequestInterception(true);
    page.on('request', req => {
      if (req.isInterceptResolutionHandled()) return;
      const type = req.resourceType();
      if (type === 'media' || type === 'font' || type === 'websocket') { req.abort().catch(() => {}); return; }
      let u; try { u = new URL(req.url()); } catch { req.abort().catch(() => {}); return; }
      if (u.protocol === 'data:' || u.protocol === 'blob:') { req.continue().catch(() => {}); return; }
      if (allowLocal.has(u.host)) { req.continue().catch(() => {}); return; }
      hostIsPublic(u.hostname).then(ok => (ok ? req.continue() : req.abort())).catch(() => {});
    });

    let last = 0;
    const visit = async (url, kind) => {
      if (pages.length >= LIMITS.pages || Date.now() - t0 > LIMITS.totalMs) return null;
      if (raw[url]) return raw[url];
      const u = new URL(url);
      if (!(await robotsOf(u.origin)).allowed(u.pathname + u.search)) { emit('note', { text: 'robots 规则不让读：' + u.pathname }); return null; }
      const wait = LIMITS.gapMs - (Date.now() - last); if (wait > 0) await new Promise(r => setTimeout(r, wait));
      last = Date.now();
      let res = null;
      try { res = await page.goto(url, { waitUntil: 'load', timeout: LIMITS.pageMs }); }
      catch (e) { if (!/timeout/i.test(e.message)) { lastErr = e.message.slice(0, 80); emit('note', { text: '打不开：' + url + '（' + lastErr + '）' }); return null; } }
      await page.waitForNetworkIdle({ idleTime: 400, timeout: kind === 'home' || kind === 'list' ? 4000 : 2000 }).catch(() => {});   // 一直有请求的网站（长连接、统计）不死等
      const status = res ? res.status() : 0;
      await autoScroll(page, kind === 'home' || kind === 'list' ? 14 : 8).catch(() => {});
      const d = await page.evaluate(extractInPage).catch(e => ({ error: e.message }));
      if (d.error) { emit('note', { text: '这一页读不出内容：' + url }); return null; }
      d.status = status; d.kind = kind; d.readAt = new Date().toISOString();
      if ([401, 403, 407, 429, 503].includes(status) || d.blocked) {
        if (!pages.length) throw new ReadError('blocked', `官网拒绝了自动读取（返回 ${status || '拦截页'}：“${(d.title || '').slice(0, 40)}”）。我们照规矩停下了，没有换身份或绕过。`, ADVICE_UPLOAD);
        emit('note', { text: '这一页拒绝了读取：' + url }); return null;
      }
      raw[d.url] = raw[url] = d;
      pages.push({ url: d.url, kind, title: d.title });
      emit('page', { url: d.url, kind, title: d.title, n: pages.length });
      return d;
    };

    // 1 首页（build：用出清单时读过的那份，不再读一遍）
    let home = prior ? prior.home : await visit(start.href, 'home');
    if (prior) raw[home.url] = home;
    // 贴的是短链接、分享链接：落地的可能是中转页、登录页、会员页，或者已经换了一个网站。这种时候改读那个网站的首页（robots 规则也换成那个网站的）。
    if (home && !prior) {
      let target = new URL(home.url), goto = null;
      const hop = /(^|\.)link\.naver\.com$/i.test(target.host) && target.searchParams.get('url');      // 中转页自己没跳走，就取它带着的目标网址
      if (hop) { try { target = await checkUrl(hop, allowLocal); goto = target.href; } catch { /* 目标不是能读的网址，就按原样往下走 */ } }
      if (target.origin !== start.origin) robots = await robotsOf(target.origin);
      const inner = /\/(member|members|login|signin|sign-in|account|accounts|myshop|mypage|my-page|cart|basket|checkout|order|orders|auth)(\/|\.|$)/i.test(target.pathname);
      if (inner || !robots.allowed(target.pathname + target.search)) goto = target.origin + '/';
      if (goto && goto.split('#')[0] !== home.url.split('#')[0]) {
        emit('note', { text: (inner ? '贴的链接是登录或会员页，改读官网首页：' : '贴的链接跳到了别处，改读：') + goto });
        pages.length = 0; for (const k of Object.keys(raw)) delete raw[k];
        home = await visit(goto, 'home');
      }
    }
    if (!home) {      // 打不开：先分清是官网把读取拦了，还是网址真的不通
      let st = 0, body = '';
      try { const r = await fetch(start.href, { headers: { 'User-Agent': READER_NAME }, redirect: 'manual', signal: AbortSignal.timeout(8000) }); st = r.status; body = (await r.text()).slice(0, 4000); } catch { /* 连不上 */ }
      if ([401, 403, 407, 429, 503].includes(st) || /PROXY_AUTH|ERR_BLOCKED|ERR_HTTP_RESPONSE_CODE_FAILURE/.test(lastErr) || /拦截|阻断|拒绝访问|访问被拒|Access Denied|Forbidden|captcha|安全验证/i.test(body))
        throw new ReadError('blocked', `官网把自动读取拦下了（返回 ${st || '拦截页'}）。我们照规矩停下了，没有换身份或绕过。`, ADVICE_UPLOAD);
      throw new ReadError('not-found', '首页打不开' + (lastErr ? '（' + lastErr + '）' : '') + '。请检查网址，或稍后再试。', ADVICE_UPLOAD);
    }
    const site = new URL(home.url);
    const onSite = h => { try { const u = new URL(h); return /^https?:$/.test(u.protocol) && sameSite(u, site); } catch { return false; } };
    // 在导航里按先后几条规则找页面；指回首页的链接（LOGO、品牌名）不算
    const norm = h => h.split('#')[0].replace(/\/(index\.html?)?$/i, '');
    const navFind = (...res) => {
      for (const re of res) { const n = home.nav.find(x => re.test(x.text) && onSite(x.href) && norm(x.href) !== norm(home.url)); if (n) return n.href; }
      return undefined;
    };

    // 2 关于页
    const aboutUrl = navFind(/关于|品牌故事|品牌介绍|公司简介|企业介绍|about|story/i, /^品牌$|our\s/i);
    const about = aboutUrl && mode !== 'scan' ? await visit(aboutUrl, 'about') : null;      // 出清单时先不读「关于」页，省时间
    emit('stage', { stage: 'read', state: 'done', note: mode === 'build' ? '公司信息读好了' : '读了 ' + pages.length + ' 页' });
    if (mode === 'build') await onReady({ home, about });

    // 3 产品：Shopify 网店直接读它公开的商品清单；别的网站找产品列表页和详情页
    let shopify = null;
    if (prior) shopify = prior.shopify;
    else if (home.shopify) shopify = await readShopify(site.origin, await robotsOf(site.origin), allowLocal);
    if (shopify && !prior) {   // 首页上展示了的算主推
      const onHome = new Set(home.links.filter(l => /\/products\//.test(l.href)).map(l => l.href.split('?')[0].split('/products/')[1]));
      for (const sp of shopify) sp._onHome = onHome.has(sp.handle);
    }
    const productPages = [], skipped = [];
    let queue = [];
    if (mode === 'build') {      // 只读勾中的
      if (shopify) shopify = shopify.filter(sp => picks.has('h:' + sp.handle));
      else {
        const list = prior.queue.filter(q => picks.has(q.key)).slice(0, LIMITS.productPages);
        emit('stage', { stage: 'products', state: 'run', note: '读选中的 ' + list.length + ' 件' });
        for (let i = 0; i < list.length; i++) {
          const q = list[i], d = (prior.raw && prior.raw[q.href]) || await visit(q.href, 'product?');
          if (d && looksLikeProduct(d)) { d.kind = 'product'; d.homeCard = q.homeCard; d.key = q.key; productPages.push(d); await onProduct(d); }
          else skipped.push({ key: q.key, name: q.name, why: d ? '点开不是产品页' : '这一页没读出来' });
          emit('found', { n: i + 1, total: list.length, name: d ? productName(d) : q.name });
        }
      }
    } else if (!shopify) {
      const listingUrls = [];
      const pUrl = navFind(/全部产品|全部商品|产品中心|所有产品|all products|shop all/i, /产品|商品|products?|shop|collection|store/i, /茶器|茶具|系列/);
      if (pUrl && pUrl !== home.url) listingUrls.push(pUrl);
      const seen = new Set();
      const addCards = d => {
        const groups = {}; let added = 0;
        for (const l of d.links) if (l.card && l.img && onSite(l.href) && l.href.split('#')[0] !== d.url.split('#')[0]) (groups[l.card] = groups[l.card] || []).push(l);
        for (const [sig, g] of Object.entries(groups)) {
          const uniq = [...new Set(g.map(l => l.href.split('#')[0]))];
          if (uniq.length < 3 && !g.some(l => PROD_URL.test(l.href))) continue;
          for (const h of uniq) { const key = prodKey(h), ls = g.filter(l => l.href.split('#')[0] === h);
            if (seen.has(key)) { const old = queue.find(q => q.key === key), nm = cardName(ls, h); if (old && old.name.length > 40 && nm.length >= 3 && nm.length <= 40) old.name = nm; continue; }      // 同一件产品在官网常有好几个网址，按产品编号算一件；首页大图上的那句是广告语，列表里的才是名字
            seen.add(key); added++;
            queue.push({ key, href: h, from: d.url, homeCard: d === home, name: cardName(ls, h), img: (ls.find(l => l.img) || {}).img || '', g: d.url + '|' + sig, sure: PROD_URL.test(h) }); }
        }
        return added;
      };
      addCards(home);
      for (const u of listingUrls) { const d = await visit(u, 'list'); if (d) addCards(d); }
      emit('stage', { stage: 'products', state: 'run', note: '找到 ' + queue.length + ' 个可能是产品的页面' });
      if (mode === 'scan') {
        // 网址看不出是不是产品的：每组点开一个看。是产品，这一组都算；是列表页，把里面的卡片加进来；都不是，这一组不要。
        const verdict = {}; let probes = 0;
        for (let i = 0; i < queue.length; i++) { const q = queue[i]; if (q.sure || verdict[q.g] !== undefined || probes >= LIMITS.probes) continue;
          probes++; const d = await visit(q.href, 'product?');
          if (d && looksLikeProduct(d)) { verdict[q.g] = true; d.kind = 'product'; }
          else { verdict[q.g] = false; q.drop = true; if (d) { d.kind = 'list'; addCards(d); } } }
        queue = queue.filter(q => !q.drop && (q.sure || verdict[q.g] !== false));
        for (const q of queue) if (verdict[q.g]) q.sure = true;
      } else {
        for (let i = 0; i < queue.length && productPages.length < LIMITS.productPages; i++) {
          const q = queue[i];
          const d = await visit(q.href, 'product?');
          if (!d) continue;
          if (looksLikeProduct(d)) { d.kind = 'product'; d.key = q.key; d.homeCard = q.homeCard || home.links.some(l => l.href.split('#')[0] === d.url.split('#')[0] && l.card); productPages.push(d); emit('found', { url: d.url, name: productName(d) }); }
          else { d.kind = 'list'; addCards(d); }
        }
      }
    }
    if (mode === 'scan' && shopify) queue = shopify.map(sp => ({ key: 'h:' + sp.handle, href: site.origin + '/products/' + sp.handle, name: String(sp.title || '').trim(), img: ((sp.images || [])[0] || {}).src ? sp.images[0].src + (sp.images[0].src.includes('?') ? '&' : '?') + 'width=480' : '', homeCard: !!sp._onHome, sure: true }));
    if (mode === 'scan') return { start: start.href, site: site.origin, local, pages, home, about: null, productPages, shopify, queue: queue.slice(0, LIMITS.candidates), raw, robotsRules: robots.count, ms: Date.now() - t0 };
    return { start: start.href, site: site.origin, local, pages, home, about, productPages, shopify, skipped, robotsRules: robots.count, ms: Date.now() - t0 };
  } finally {
    await browser.close().catch(() => {});
  }
}

// 网址一看就是产品详情页的写法
const PROD_URL = /\/products?\/|product_no=|goods_?(no|view|detail)|\/goods\/|\/items?\/|detail|\/p\/|\/sku|\/dp\//i;
// 同一件产品的记号：官网常把一件产品挂在好几个网址下（不同分类、不同陈列组），按产品编号认；认不出编号的，用去掉分类、排序这类参数后的网址
export function prodKey(href) {
  try {
    const u = new URL(href), q = u.searchParams;
    let m = u.pathname.match(/\/product\/[^/]+\/(\d+)(?:\/|$)/); if (m) return 'no:' + m[1];
    const no = q.get('product_no') || q.get('goods_no') || q.get('goodsNo') || q.get('goodsno') || q.get('branduid') || q.get('it_id') || q.get('item_id');
    if (no) return 'no:' + no;
    m = u.pathname.match(/\/products\/([^/?#]+)/); if (m) return 'h:' + decodeURIComponent(m[1]);
    const keep = [...q.entries()].filter(([k]) => !/^(cate_no|display_group|category|cate|page|sort|ref|from|utm_\w+|gclid|fbclid|srsltid)$/i.test(k)).sort().map(([k, v]) => k + '=' + v).join('&');
    let p = u.pathname; try { p = decodeURIComponent(p); } catch { /* 原样用 */ }
    return p.replace(/\/(index\.html?)?$/i, '').toLowerCase() + (keep ? '?' + keep : '');
  } catch { return href; }
}
// 清单上显示的名字：卡片里指向这件产品的几个链接的字、图片的说明，挑最像名字的（不带金额、不是「查看详情」这类按钮字）。读详情页时会换成准的
function cardName(ls, href) {
  const money = /[₩¥￥$€£]\s?\d|\d[\d,]{2,}\s?(원|元|円|won)/i, btn = /^(more|view|detail|details|buy|shop now|add to cart|quick view|자세히|더보기|상세보기|장바구니|구매|查看|详情|了解更多|立即购买|加入购物车)/i;
  const strip = t => String(t || '').replace(/\s+/g, ' ').replace(/^(상품명|商品名|品名|name)\s*[:：]\s*/i, '').trim();
  const ts = [...ls.map(l => strip(l.text)), ...ls.map(l => strip(l.alt))].filter(t => t.length >= 3 && t.length <= 80 && !money.test(t) && !btn.test(t));
  if (ts.length) return ts.sort((a, b) => b.length - a.length)[0];
  const c = strip((ls[0] || {}).cardText).split(/[₩¥￥$€£]|\d[\d,]{3,}/)[0].trim(); if (c.length >= 3) return c.slice(0, 60);
  try { return decodeURIComponent(new URL(href).pathname.split('/').filter(Boolean).pop() || '').replace(/[-_]+/g, ' ').slice(0, 60); } catch { return ''; }
}
export function looksLikeProduct(d) {
  if (d.ld.some(o => /Product/i.test([].concat(o['@type'] || []).join(',')))) return true;
  if (/product/i.test(d.meta.ogType)) return true;
  const big = d.images.filter(i => !i.chrome && i.w >= 400 && i.h >= 400 && !i.link);
  return !!d.h1 && big.length >= 1 && (!!d.priceText || d.specs.length >= 2);
}
export function productName(d) {
  const p = d.ld.find(o => /Product/i.test([].concat(o['@type'] || []).join(',')));
  return (p && p.name) || d.h1 || d.meta.ogTitle || d.title;
}

async function readShopify(origin, robots, allowLocal = new Set()) {
  if (!robots.allowed('/products.json')) return null;
  try {
    const r = await safeGet(origin + '/products.json?limit=' + LIMITS.productPages, { headers: { 'User-Agent': READER_NAME }, timeout: 15000, allowLocal, maxBytes: 20e6 });
    if (!r.ok) return null;
    const j = await r.json();
    return Array.isArray(j.products) ? j.products : null;
  } catch { return null; }
}

// ------------------------------------------------------------------ 把图片存进平台自己的存储（展位里不引用外部地址）
export async function saveImage(url, jobDir, n, { referer, allowLocal = new Set() } = {}) {
  const u = new URL(url);
  if (!/^https?:$/.test(u.protocol)) throw new Error('不是网页图片');
  let r; try { r = await safeGet(u.href, { headers: { 'User-Agent': READER_NAME, ...(referer ? { Referer: referer } : {}) }, timeout: 20000, allowLocal, maxBytes: LIMITS.imgBytes }); }      // 每一跳重定向都重新检查，不会被官网转到内网
  catch (e) { throw new Error(/内部网络/.test(e.message) ? '图片地址指向内部网络' : e.message); }
  if (!r.ok) throw new Error('图片下载失败 ' + r.status);
  const type = (r.headers.get('content-type') || '').split(';')[0];
  let ext = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/avif': '.avif', 'image/gif': '.gif', 'image/svg+xml': '.svg' }[type] || (path.extname(u.pathname).toLowerCase().match(/^\.(jpe?g|png|webp|avif|gif)$/) ? path.extname(u.pathname).toLowerCase() : '');
  if (!ext) throw new Error('不是图片：' + type);
  let buf = r.buf;
  if (buf.length > LIMITS.imgBytes) throw new Error('图片太大');
  const SNIFF = { '.jpg': b => b[0] === 0xff && b[1] === 0xd8, '.jpeg': b => b[0] === 0xff && b[1] === 0xd8, '.png': b => b.slice(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])), '.webp': b => b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP', '.gif': b => b.slice(0, 3).toString() === 'GIF', '.avif': b => b.slice(4, 8).toString() === 'ftyp', '.svg': b => /<svg[\s>]/i.test(b.slice(0, 4096).toString('utf8')) };
  if (!SNIFF[ext](buf)) { const real = Object.keys(SNIFF).find(k => k !== '.jpeg' && SNIFF[k](buf)); if (!real) throw new Error('内容不是图片'); ext = real; }      // 只看后缀和类型不够：内网返回的 JSON/网页也可能挂着 .jpg。内容确实是图片、只是后缀写错了的（官网常见），按内容的格式存
  if (ext === '.svg') buf = Buffer.from(sanitizeSvg(buf.toString('utf8')));
  const name = 'img' + String(n).padStart(3, '0') + ext;
  await fs.mkdir(path.join(jobDir, 'img'), { recursive: true });
  await fs.writeFile(path.join(jobDir, 'img', name), buf);
  return { file: 'img/' + name, bytes: buf.length, type };
}
