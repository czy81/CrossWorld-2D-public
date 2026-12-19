// ①界面上的东西有没有伸出屏幕 ②顶栏、馆名、记录条、小地图、卡片、面板这些互相有没有叠 ③字有没有被截掉（框比字窄、省略号、两行只露一行）
// 手机再加一遍「系统字体调大」（字号 × 1.3，模拟手机设置里把字调大的人）。有问题的画面存图到 shots/排版审查/。
// node tools/audit_layout.js [端口，默认 4400]
const path = require('path'), fs = require('fs');
const pp = path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core');      // 在 worktree 里跑时这里没有 node_modules，用主文件夹的
const puppeteer = require(fs.existsSync(pp) ? pp : pp.replace(/[\\/]\.claude[\\/]worktrees[\\/][^\\/]+/, ''));
const PORT = process.argv[2] || '4400', root = path.join(__dirname, '..'), dir = path.join(root, 'shots', '排版审查'), wait = ms => new Promise(r => setTimeout(r, ms));
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const VIEWS = [['电脑1440', 1440, 810], ['大屏1920', 1920, 1080], ['笔记本1366', 1366, 768], ['小笔记本1280', 1280, 720], ['手机横屏812', 812, 375], ['手机横屏740', 740, 360], ['小手机667', 667, 375], ['手机字大740', 740, 360, true], ['平板竖820', 820, 1180]];
const LANGS = ['zh', 'en', 'ko', 'ja'];
const STATES = [
  ['形象工坊', null],
  ['出发大厅', G => G.goScene('hall')],
  ['北京落地页', async G => { G.setCity('北京'); await G.goScene('plaza'); }],
  ['北京中轴大道', G => G.goScene('avenue')],
  ['北京主馆', async G => { G.setCity('北京'); await G.goScene('atrium'); }],
  ['首尔落地页', async G => { G.setCity('首尔'); await G.goScene('plaza'); }],
  ['首尔美妆个护馆', async G => { G.setCity('首尔'); await G.goScene('atrium'); const ti = G.WORLD['首尔'].findIndex(t => /美妆/.test(t.trade)); await G.toHall(Math.max(0, ti), 0); }],
  ['展馆导览', async G => { await G.openHalls(); }],
  ['全息地球', async G => { await G.goScene('hall'); await G.openGlobe(); }],
  ['展位', async G => { G.setCity('首尔'); await G.goScene('atrium'); const b = (G.list || []).find(x => x.place && x.place.city === '首尔') || (G.list || [])[0]; if (b) await G.enterBooth(b.id); }],
  ['到达视频', async G => { G.setCity('首尔'); G.fly(); await new Promise(r => setTimeout(r, 2600)); }],
];
const UI = '#top .search,#top .pill:not([hidden]),#where,#hallNav button,#back,#log,#mini,#strip,#card,#panel,#toasts .toast,#skip,.vbrand,#cutCap,.wsL,.wsB,.wsChip,.wsLang,.gbox,#results,.toMa,#labels .lab';
const measure = (big, UI) => {
  const vis = e => { if (!e.isConnected) return false; const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false; const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && !e.closest('[hidden]'); };
  if (big) document.querySelectorAll('body *').forEach(e => { if (e.dataset.big || !e.childNodes.length || ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return; e.dataset.big = 1; e.style.fontSize = parseFloat(getComputedStyle(e).fontSize) * 1.3 + 'px'; });
  const name = e => (e.id ? '#' + e.id : e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : e.tagName) + '「' + (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 14) + '」';
  // 被全屏的面板、视频盖住的不算（看不见）：元素中心点最上面那层得是它自己
  const top = e => { const r = e.getBoundingClientRect(), p = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2))); return !p || e.contains(p) || p.contains(e); };
  const els = [...document.querySelectorAll(UI)].filter(vis).filter(top), R = e => e.getBoundingClientRect(), W = innerWidth, H = innerHeight, out = [];
  const hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 3 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3;
  for (const e of els) { const r = R(e); if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) out.push('出屏 ' + name(e) + ` [${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}]`); }
  const chrome = els.filter(e => !e.matches('#labels .lab, #mini'));
  for (let i = 0; i < chrome.length; i++) for (let j = i + 1; j < chrome.length; j++) { const a = chrome[i], b = chrome[j]; if (a.contains(b) || b.contains(a)) continue; if (hit(R(a), R(b))) out.push('叠 ' + name(a) + ' / ' + name(b)); }
  // 门牌、提示牌别压在顶栏、馆名、记录条上（门牌之间互相叠由 audit_doors.js 查）
  for (const l of els.filter(e => e.matches('#labels .lab'))) for (const c of chrome) if (hit(R(l), R(c))) out.push('叠 ' + name(l) + ' / ' + name(c));
  // 字被截：本身或里面的文字块比框宽/高（省略号也算）；文字伸出框外（框是 overflow:visible 的时候）
  for (const e of els) { for (const t of [e, ...e.querySelectorAll('*')]) { if (!vis(t) || !t.textContent.trim()) continue; const s = getComputedStyle(t);
      if (!/auto|scroll/.test(s.overflow + s.overflowX + s.overflowY) && (s.overflow !== 'visible' || s.textOverflow === 'ellipsis') && !t.closest('.lab.door') && (t.scrollWidth > t.clientWidth + 2 || t.scrollHeight > t.clientHeight + 3) && t.clientWidth > 0) { out.push('字被截 ' + name(t) + ` (${t.scrollWidth}×${t.scrollHeight} 装进 ${t.clientWidth}×${t.clientHeight})`); break; } }
    const rg = document.createRange(); rg.selectNodeContents(e); const tr = rg.getBoundingClientRect(), r = R(e);
    if (tr.width && (tr.left < r.left - 2 || tr.right > r.right + 2) && getComputedStyle(e).overflow === 'visible' && !e.matches('#labels .lab')) out.push('字伸出框 ' + name(e)); }
  return [...new Set(out)];
};
(async () => {
  const br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
  const report = [], errs = []; let n = 0;
  for (const [vn, w, h, big] of VIEWS) for (const lang of LANGS) {
    const g = await br.newPage(); g.on('pageerror', e => errs.push(`${vn}/${lang}: ${e.message}`)); await g.setViewport({ width: w, height: h });
    // 形象工坊：不带 skip 进来，先量一次
    await g.goto(`http://localhost:${PORT}/index.html?lang=${lang}&res=2k`, { waitUntil: 'load' }); await wait(2500);
    for (const [sn, go] of STATES) {
      try {
        if (go) { await g.evaluate(() => { const G = window.__game; if (G && !G.S.started) return G.start && G.start(); }).catch(() => {}); await g.waitForFunction('window.__game && window.__game.S.started', { timeout: 30000 });
          await g.evaluate(() => { const G = window.__game; document.querySelector('#globe').hidden = true; document.querySelector('#panel').hidden = true; if (G.S.view === 'booth') G.leaveBooth(); });
          await g.evaluate(async s => { const G = window.__game; await (0, eval)('(' + s + ')')(G); }, go.toString()); await wait(1600); }
        const o = await g.evaluate(measure, !!big, UI); n++;
        if (o.length) { const f = `${vn}_${lang}_${sn}.jpg`; await g.screenshot({ path: path.join(dir, f), type: 'jpeg', quality: 80 }); report.push({ 屏幕: vn, 语言: lang, 画面: sn, 问题: o, 图: f }); }
        if (sn === '到达视频') await g.evaluate(() => { const s = document.querySelector('#skip'); if (s) s.click(); }).then(() => wait(3000));
      } catch (e) { report.push({ 屏幕: vn, 语言: lang, 画面: sn, 问题: ['没跑完：' + e.message.slice(0, 120)] }); }
    }
    await g.close(); process.stdout.write(`${vn}/${lang} `);
  }
  await br.close();
  fs.writeFileSync(path.join(dir, 'report.json'), JSON.stringify({ 查了: n, 有问题: report.length, report, errs }, null, 1));
  console.log(`\n查了 ${n} 个画面，有问题 ${report.length} 个；页面报错 ${errs.length} 条。详情 shots/排版审查/report.json`);
})();
