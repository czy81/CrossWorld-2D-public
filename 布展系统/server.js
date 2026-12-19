// 万境 · 布展台（样板）的本机服务
//   http://localhost:4300        读官网的程序（只有接口，没有页面）：贴进来的官网链接 → 读、认公司、找产品。商家布展的页面在万境2D（4400/merchant.html）
//   http://localhost:4301        示例商家的官网（虚构品牌，图是 AI 生成的示例图），用来测“贴链接”
// 用法：node server.js           （或双击「启动布展台.bat」）
//
// 读官网在这台电脑上跑（lib/reader.js 用本机 Chrome），读回来的图片存进 cache/，展位里只引用本机的副本。
// 原来这里还有一个 3D 的布展台页面，2026-11-30 删掉了。
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { readSite, saveImage, sanitizeSvg, ReadError, READER_NAME, LIMITS } from './lib/reader.js';
import { analyze, productOf, productsOfShopify, pageChrome } from './lib/analyze.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = +(process.env.PORT || 4300), SAMPLE_PORT = PORT + 1;
const ALLOW_LOCAL = new Set([`localhost:${SAMPLE_PORT}`, `127.0.0.1:${SAMPLE_PORT}`, ...(process.env.ALLOW_LOCAL || '').split(',').filter(Boolean)]);   // 只有本机的示例官网可以读
const CACHE = path.join(ROOT, 'cache');

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif', '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.txt': 'text/plain; charset=utf-8' };

function sendFile(res, file) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('找不到'); return; }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-store', ...(ext === '.svg' ? { 'Content-Security-Policy': "sandbox; default-src 'none'; style-src 'unsafe-inline'" } : {}) });      // svg 直接打开时不让它跑脚本
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });
}
function serveDir(res, dir, rel) {
  const file = path.normalize(path.join(dir, rel));
  if (!file.startsWith(dir)) { res.writeHead(403); res.end(); return; }
  sendFile(res, file.endsWith(path.sep) ? path.join(file, 'index.html') : file);
}
const json = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };
const body = req => new Promise((ok, bad) => { let s = ''; req.on('data', c => { s += c; if (s.length > 2e6) req.destroy(); }); req.on('end', () => { try { ok(s ? JSON.parse(s) : {}); } catch (e) { bad(e); } }); });

// ------------------------------------------------------------------ 布展任务
const jobs = new Map();
function newJob(url, opt = {}) {
  const id = new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '') + '-' + crypto.randomBytes(3).toString('hex');
  const job = { id, url, events: [], clients: new Set(), finished: false, dir: path.join(CACHE, id), mode: opt.mode || 'full', prior: opt.prior || null, picks: opt.picks || null };
  jobs.set(id, job);
  runJob(job);
  return job;
}
function sse(res, ev) { res.write(`event: ${ev.type}\ndata: ${JSON.stringify(ev.data)}\n\n`); }

// 同时最多读 MAX_RUN 个官网（每个都要开一个 Chrome）；多的排队。任务记录读完 30 分钟后清掉；cache 里超过 CACHE_DAYS 天的旧任务启动时清掉
const MAX_RUN = +process.env.MAX_RUN || 2; let running = 0; const waitQ = [];
const slot = () => new Promise(ok => { if (running < MAX_RUN) { running++; ok(); } else waitQ.push(ok); });
const release = () => { const n = waitQ.shift(); if (n) n(); else running--; };
async function runJob(job) {
  await slot();
  try { await runJob0(job); } finally { release(); setTimeout(() => jobs.delete(job.id), 30 * 60e3).unref(); }
}
function cleanCache() {
  const maxAge = (+process.env.CACHE_DAYS || 30) * 864e5;
  try { for (const d of fs.readdirSync(CACHE)) { const f = path.join(CACHE, d); if (jobs.has(d)) continue; try { if (Date.now() - fs.statSync(f).mtimeMs > maxAge) fs.rmSync(f, { recursive: true, force: true }); } catch { } } } catch { }
}
// 三种任务：scan 出产品清单（给商家勾）；build 只读勾中的，读一件交一件；full 一口气读完（老流程，自查脚本还在用）
async function runScan(job, emit, store) {
  const raw = await readSite(job.url, { emit, jobDir: job.dir, allowLocal: ALLOW_LOCAL, mode: 'scan' });
  job.raw = raw;      // 留着，商家勾完接着用（任务记录 30 分钟后清掉）
  const list = raw.queue; let i = 0;
  emit('stage', { stage: 'products', state: 'run', note: '找到 ' + list.length + ' 件，正在取小图' });
  await Promise.all(Array.from({ length: 8 }, async () => { for (;;) { const c = list[i++]; if (!c) return; c.thumb = c.img ? await store(c.img, c.from || raw.home.url, true) : ''; } }));
  const name = analyze({ home: raw.home, about: null, productPages: [] }).company.name;
  emit('candidates', { site: raw.site, company: name ? name.value : '', shop: !!raw.shopify, list: list.map(c => ({ key: c.key, name: c.name, thumb: c.thumb, sure: !!c.sure, home: !!c.homeCard })) });
  emit('stage', { stage: 'products', state: 'done', note: '找到 ' + list.length + ' 件' });
  emit('done', { id: job.id, scan: true, count: list.length, readMs: raw.ms });
}
async function runBuild(job, emit, store) {
  const prior = job.prior, picks = new Set(job.picks), total = picks.size, products = [], seen = new Set(), pend = [];
  let pagesSoFar = [prior.home], company = null, n = 0;
  const ship = async p => {
    const sig = p.name + '|' + ((p.images[0] || {}).src || ''); if (seen.has(sig)) { emit('note', { text: '重复的一件没再放：' + p.name }); return; } seen.add(sig);
    p.images = p.images.slice(0, LIMITS.imgsPerProduct);
    await Promise.all(p.images.map(async im => { im.local = await store(im.src, p.url); }));
    p.images = p.images.filter(im => im.local); if (!p.images.length) { emit('note', { text: '这件的图都没存下来，没放：' + p.name }); return; }
    p.id = 'p' + String(++n).padStart(2, '0'); products.push(p); emit('product', { product: p, n, total });
  };
  // 全站每页都有的图（页头、广告条）不算产品图：要有几页才比得出来，所以头 3 件攒一下再一起交，之后读一件交一件
  const flush = async () => { const chrome = pageChrome(pagesSoFar); while (pend.length) await ship(productOf(pend.shift(), chrome)); };
  const raw = await readSite(job.url, { emit, jobDir: job.dir, allowLocal: ALLOW_LOCAL, mode: 'build', prior, picks,
    onReady: async ({ home, about }) => {
      if (about) pagesSoFar.push(about);
      emit('stage', { stage: 'company', state: 'run', note: '整理公司信息' });
      company = analyze({ home, about, productPages: [] }).company; await saveCompanyImages(company, { home, about }, job, store);
      emit('company', { company, site: prior.site });
      emit('stage', { stage: 'company', state: 'done', note: company.name ? company.name.value : '没认出公司名' });
    },
    onProduct: async d => { pagesSoFar.push(d); pend.push(d); if (pend.length >= 3 || products.length) await flush(); } });
  await flush();
  if (raw.shopify) { emit('stage', { stage: 'products', state: 'run', note: '存选中的 ' + raw.shopify.length + ' 件的图' }); for (const p of productsOfShopify(raw)) await ship(p); }
  const full = analyze(raw);
  emit('stage', { stage: 'products', state: 'done', note: products.length + ' 件产品' });
  const result = { id: job.id, url: job.url, site: raw.site, readAt: new Date().toISOString(), readMs: raw.ms, reader: READER_NAME, limits: LIMITS, pages: raw.pages, company: company || full.company, products, issues: full.issues.filter(i => i.id !== 'none' || !products.length), skipped: raw.skipped || [] };
  await fsp.writeFile(path.join(job.dir, 'result.json'), JSON.stringify(result, null, 1));
  job.result = result; emit('done', result);
}
async function saveCompanyImages(c, raw, job, store) {
  if (c.logo && c.logo.svg) { const f = 'logo.svg'; await fsp.writeFile(path.join(job.dir, f), sanitizeSvg(c.logo.svg.includes('xmlns') ? c.logo.svg : c.logo.svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'))); c.logo.local = `/cache/${job.id}/${f}`; }
  else if (c.logo) c.logo.local = await store(c.logo.value, raw.home.url);
  if (c.hero) c.hero.local = await store(c.hero.value, raw.home.url);
  if (c.aboutImage) c.aboutImage.local = await store(c.aboutImage.value, (raw.about || raw.home).url);
}
async function runJob0(job) {
  const emit = (type, data) => { const ev = { type, data }; job.events.push(ev); for (const c of job.clients) sse(c, ev); };
  try {
    await fsp.mkdir(job.dir, { recursive: true });
    if (job.mode !== 'full') {
      let k = 0;
      const store = async (src, referer, quiet) => { try { const s = await saveImage(src, job.dir, ++k, { referer, allowLocal: ALLOW_LOCAL }); return `/cache/${job.id}/${s.file}`; } catch (e) { if (!quiet) emit('note', { text: '有一张图没存下来：' + e.message }); return ''; } };
      await (job.mode === 'scan' ? runScan : runBuild)(job, emit, store);
      job.finished = true; for (const c of job.clients) c.end(); job.clients.clear(); return;
    }
    const raw = await readSite(job.url, { emit, jobDir: job.dir, allowLocal: ALLOW_LOCAL });
    emit('stage', { stage: 'company', state: 'run', note: '整理公司信息' });
    const res = analyze(raw);
    let n = 0;
    const store = async (src, referer) => {
      try { const s = await saveImage(src, job.dir, ++n, { referer, allowLocal: ALLOW_LOCAL }); return `/cache/${job.id}/${s.file}`; }
      catch (e) { emit('note', { text: '有一张图没存下来：' + e.message }); return ''; }
    };
    const c = res.company;
    if (c.logo && c.logo.svg) { const f = 'logo.svg'; await fsp.writeFile(path.join(job.dir, f), sanitizeSvg(c.logo.svg.includes('xmlns') ? c.logo.svg : c.logo.svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'))); c.logo.local = `/cache/${job.id}/${f}`; }
    else if (c.logo) c.logo.local = await store(c.logo.value, raw.home.url);
    if (c.hero) c.hero.local = await store(c.hero.value, raw.home.url);
    if (c.aboutImage) c.aboutImage.local = await store(c.aboutImage.value, (raw.about || raw.home).url);
    emit('company', { company: c, site: raw.site, pages: raw.pages });
    emit('stage', { stage: 'company', state: 'done', note: c.name ? c.name.value : '没认出公司名' });

    emit('stage', { stage: 'products', state: 'run', note: '存产品图' });
    for (const p of res.products) {
      p.images = p.images.slice(0, LIMITS.imgsPerProduct);      // 每件最多存 4 张，同一件的几张同时存
      await Promise.all(p.images.map(async im => { im.local = await store(im.src, p.url); }));
      p.images = p.images.filter(im => im.local);
      if (p.images.length) emit('product', { product: p });
    }
    res.products = res.products.filter(p => p.images.length);
    emit('stage', { stage: 'products', state: 'done', note: res.products.length + ' 件产品' });

    const result = { id: job.id, url: job.url, site: raw.site, readAt: new Date().toISOString(), readMs: raw.ms, reader: READER_NAME, limits: LIMITS, pages: raw.pages, company: c, products: res.products, issues: res.issues };
    await fsp.writeFile(path.join(job.dir, 'result.json'), JSON.stringify(result, null, 1));
    job.result = result;
    emit('done', result);
  } catch (e) {
    const known = e instanceof ReadError;
    if (!known) console.error(e);
    emit('fail', { kind: known ? e.kind : 'error', message: known ? e.message : '读取时出错：' + e.message, advice: known ? e.advice : [] });
  }
  job.finished = true;
  for (const c of job.clients) c.end();
  job.clients.clear();
}

// ------------------------------------------------------------------ 布展台
const app = http.createServer(async (req, res) => {
  let p;
  try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400); res.end(); return; }
  try {
    if (p === '/api/jobs' && req.method === 'POST') {
      const { url, mode, scan, picks } = await body(req);
      if (!url) return json(res, 400, { message: '没有网址' });
      let opt = {};
      if (mode === 'scan') opt = { mode };
      else if (mode === 'build') { const sj = jobs.get(String(scan || '')); if (!sj || !sj.raw) return json(res, 410, { message: '产品清单放太久，已经清掉了。请重新贴一次链接。' });
        if (!Array.isArray(picks) || !picks.length) return json(res, 400, { message: '一件都没选' });
        opt = { mode, prior: sj.raw, picks: picks.map(String).slice(0, LIMITS.productPages) }; }
      const job = newJob(String(url), opt);
      return json(res, 200, { id: job.id });
    }
    let m = p.match(/^\/api\/jobs\/([\w-]+)\/events$/);
    if (m) {
      const job = jobs.get(m[1]); if (!job) return json(res, 404, { message: '没有这个任务' });
      res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
      for (const ev of job.events) sse(res, ev);
      if (job.finished) { res.end(); return; }
      job.clients.add(res); req.on('close', () => job.clients.delete(res));
      return;
    }
    m = p.match(/^\/api\/jobs\/([\w-]+)$/);
    if (m) {
      const f = path.join(CACHE, m[1], 'result.json');
      if (!/^[\w-]+$/.test(m[1]) || !fs.existsSync(f)) return json(res, 404, { message: '没有这个结果' });
      return sendFile(res, f);
    }
    if (p.startsWith('/cache/')) return serveDir(res, CACHE, p.slice('/cache/'.length));
    if (p.startsWith('/sample-assets/')) return serveDir(res, path.join(ROOT, 'sample-site/images'), p.slice('/sample-assets/'.length));
    res.writeHead(p === '/' ? 200 : 404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(p === '/' ? '这里是读官网的程序，没有页面。商家布展请到 http://localhost:4400/merchant.html' : '找不到');
  } catch (e) {
    console.error(e); json(res, 500, { message: e.message });
  }
});

// ------------------------------------------------------------------ 示例商家的官网（当成一个外面的网站来读）
const sample = http.createServer((req, res) => {
  let p; try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400); res.end(); return; }
  serveDir(res, path.join(ROOT, 'sample-site'), p === '/' ? 'index.html' : p.slice(1));
});

cleanCache();
for (const [srv, port, name] of [[app, PORT, '布展台'], [sample, SAMPLE_PORT, '示例商家官网']]) {
  srv.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `端口 ${port} 已经被占用：${name}可能已经开着了` : e.message); process.exitCode = 1; });
  srv.listen(port, () => console.log(`${name}：http://localhost:${port}`));
}
