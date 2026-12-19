// 自查：贴链接布展的新流程。空展位开着 → 贴链接 → 全屏勾选（去掉 2 件）→ 读一件摆一件，放进开着的那个展位 → 每件都摆出来、不重复
// → 点产品「换一件」→ 点空位 ＋ 放一件 → 访客（商家自己预览）点开产品、翻下一件。
// 要先开着万境2D 和布展台。默认读本机的示例官网；也可以给一个真实官网链接。
// node tools/check_buildflow.js [官网链接] [万境2D 端口=4400] [示例官网端口=4301] [照片文件夹名]
const path = require('path'), fs = require('fs');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const port = process.argv[3] || '4400', url = process.argv[2] && process.argv[2] !== '-' ? process.argv[2] : `http://localhost:${process.argv[4] || '4301'}/`, base = 'http://localhost:' + port;
const root = path.join(__dirname, '..'), dir = path.join(root, 'shots', process.argv[5] || '自查_贴链接布展'), wait = ms => new Promise(r => setTimeout(r, ms)); fs.mkdirSync(dir, { recursive: true });
(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', protocolTimeout: 900000 });
  const pg = await b.newPage(), errs = [], bad = [], out = {}; pg.on('pageerror', e => errs.push(e.message)); await pg.setViewport({ width: 1600, height: 900 });
  const shot = (n, p = pg) => p.screenshot({ path: path.join(dir, n + '.jpg'), type: 'jpeg', quality: 86 }), need = (ok, what) => { if (!ok) bad.push(what); };
  await pg.goto(base + '/merchant.html', { waitUntil: 'load' });
  await pg.type('#rc', '布展流程自查有限公司'); await pg.type('#rd', '流程自查'); await pg.waitForFunction('document.querySelector("#rt").options.length > 0'); await pg.select('#rcity', '首尔'); await wait(300); await pg.select('#rt', '美妆个护'); await pg.type('#rk', 'buildflow-' + Date.now().toString(36) + '@example.com');
  await pg.waitForFunction('/验证码是 \\d{6}/.test(document.querySelector("#rmsg").textContent)', { timeout: 8000 });
  await pg.type('#rv', await pg.$eval('#rmsg', e => e.textContent.match(/(\d{6})/)[1])); await pg.waitForFunction('document.querySelector("#reg").hidden', { timeout: 8000 }); await wait(1500);
  await pg.click('#blank'); await pg.waitForFunction('window.__m && window.__m.B', { timeout: 15000 }); const id0 = await pg.evaluate(() => __m.B.id); await wait(1200); await shot('1_开着一个空展位');
  out.emptyMarks = await pg.$$eval('.slotAdd', a => a.length);
  const t0 = Date.now(); await pg.click('#url', { clickCount: 3 }); await pg.type('#url', url);
  await pg.waitForFunction('!document.querySelector("#pk").hidden || document.querySelector("#msg.bad")', { timeout: 120000 }); out.scanSeconds = Math.round((Date.now() - t0) / 1000);
  if (await pg.$('#msg.bad')) throw new Error('出清单失败：' + await pg.$eval('#msg', e => e.textContent));
  await wait(2500); out.pick = await pg.evaluate(() => ({ title: document.querySelector('#pk h2').textContent, n: document.querySelectorAll('.pc').length, on: document.querySelectorAll('.pc.on').length, noImg: [...document.querySelectorAll('.pc')].filter(c => !c.querySelector('img') || !c.querySelector('img').naturalWidth).length, tip: document.querySelector('#pkTip').textContent, go: document.querySelector('#pkGo').textContent, names: [...document.querySelectorAll('.pc .nm')].map(e => e.textContent) }));
  await shot('2_全屏勾选_默认全选'); need(out.pick.n >= 3 && out.pick.on === out.pick.n, '清单没出来或没有默认全选'); need(new Set(out.pick.names).size === out.pick.names.length, '清单里有重名的');
  const cards = await pg.$$('.pc'); await cards[1].click(); await cards[cards.length - 1].click(); await wait(300);
  out.pick2 = await pg.evaluate(() => ({ on: document.querySelectorAll('.pc.on').length, tip: document.querySelector('#pkTip').textContent, go: document.querySelector('#pkGo').textContent })); await shot('3_去掉两件');
  const want = out.pick2.on; need(want === out.pick.n - 2, '点一下没去掉'); need(out.pick2.go.includes(String(want)), '按钮上的件数不对');
  const t1 = Date.now(); await pg.click('#pkGo'); await wait(9000); await shot('4_正在一件件读'); out.mid = await pg.evaluate(() => ({ steps: document.querySelector('#steps').textContent, msg: document.querySelector('#msg').textContent.slice(0, 60) }));
  out.saveBlocked = await pg.evaluate(async () => { const r = await fetch('/api/booth', { method: 'POST', headers: { 'X-Merchant': localStorage.wjMerchant }, body: JSON.stringify({ booth: __m.B }) }); return r.status; }); need(out.saveBlocked === 409, '读的时候还能整份存回去（会盖掉刚读的）');
  await pg.waitForFunction('/展位搭好了/.test(document.querySelector("#msg").textContent) || document.querySelector("#msg.bad")', { timeout: 600000 }); out.fillSeconds = Math.round((Date.now() - t1) / 1000); await wait(2500);
  out.done = await pg.evaluate(() => { const B = __m.B, pids = B.placement.map(x => x.pid), slots = B.placement.map(x => x.slot); return { id: B.id, msg: document.querySelector('#msg').textContent, products: B.products.length, placed: new Set(pids).size, dupPid: pids.length - new Set(pids).size, dupSlot: slots.length - new Set(slots).size, onScreen: document.querySelectorAll('#bw .prod').length, tray: document.querySelectorAll('#tray .t').length, marks: document.querySelectorAll('.slotAdd').length, sum: document.querySelector('#sum').textContent, names: B.products.map(p => p.name), logo: !!B.company.logo, hero: !!B.company.hero, skeleton: B.skeleton, booths: document.querySelector('#pick').options.length - 1 }; });
  await shot('5_搭好的展位');
  need(out.done.id === id0, '没有放进开着的那个展位'); need(out.done.products === want, `选了 ${want} 件，展位里是 ${out.done.products} 件`); need(out.done.placed === out.done.products && out.done.onScreen === out.done.products, '有产品没摆出来'); need(!out.done.dupPid && !out.done.dupSlot, '有重复摆的'); need(new Set(out.done.names).size === out.done.names.length, '产品有重名的');
  // 点一件 → 换一件
  const before = await pg.evaluate(() => { const x = __m.B.placement.find(x => x.slot === 'I1'); return x && x.pid; }); await pg.click('#bw .prod[data-slot="I1"]'); await pg.waitForSelector('#ed .sw .t', { timeout: 5000 }); await shot('6_点产品_换一件');
  const pickId = await pg.$eval('#ed .sw .t', e => e.dataset.sw), was = await pg.evaluate(id => (__m.B.placement.find(x => x.pid === id) || {}).slot, pickId); await pg.click('#ed .sw .t'); await wait(1500);
  out.swap = await pg.evaluate((a, c, was) => { const P = __m.B.placement; return { nowAtI1: (P.find(x => x.slot === 'I1') || {}).pid === c, oldMoved: was ? (P.find(x => x.slot === was) || {}).pid === a : !P.some(x => x.pid === a), dup: P.length - new Set(P.map(x => x.slot)).size }; }, before, pickId, was); need(out.swap.nowAtI1 && out.swap.oldMoved && !out.swap.dup, '换一件没换对'); await shot('7_换好了');
  await pg.click('#edx'); await wait(300);
  // 点空位 ＋ → 放一件
  if (await pg.$('.slotAdd')) { const slot = await pg.$eval('.slotAdd', e => e.dataset.slot); await pg.evaluate(() => document.querySelector('.slotAdd').click()); await pg.waitForSelector('#ed .sw .t', { timeout: 5000 }); await shot('8_点空位'); const pid = await pg.$eval('#ed .sw .t', e => e.dataset.sw); await pg.click('#ed .sw .t'); await wait(1500);
    out.empty = await pg.evaluate((slot, pid) => ({ ok: (__m.B.placement.find(x => x.slot === slot) || {}).pid === pid, placed: new Set(__m.B.placement.map(x => x.pid)).size }), slot, pid); need(out.empty.ok && out.empty.placed === out.done.placed, '点空位放产品没放对'); }
  await wait(1200); const saved = await pg.evaluate(async () => (await (await fetch('/api/mybooth?id=' + __m.B.id, { headers: { 'X-Merchant': localStorage.wjMerchant } })).json()).booth.placement.length); need(saved === out.done.placed, '改动没存上');
  // 访客看：商家自己预览草稿
  const g = await b.newPage(); g.on('pageerror', e => errs.push('game: ' + e.message)); await g.setViewport({ width: 1600, height: 900 }); await g.goto(await pg.$eval('#go', a => a.href), { waitUntil: 'load' }); await g.waitForFunction('document.querySelectorAll(".boothBox .prod").length > 0', { timeout: 60000 }).catch(() => {}); await wait(4000);
  out.visitor = await g.evaluate(() => ({ prods: document.querySelectorAll('.boothBox .prod').length, strip: document.querySelectorAll('#strip button[data-pid]').length })); await shot('9_访客看展位', g); need(out.visitor.prods === out.done.products && out.visitor.strip === out.done.products, '访客看到的产品数不对');
  if (out.visitor.prods) { await g.click('.boothBox .prod'); await wait(2500); const t1 = await g.evaluate(() => (document.querySelector('#stage3')?.innerText || '').replace(/\s+/g, ' ').slice(0, 80)); await shot('10_访客点开产品', g); await g.click('.s3a.r'); await wait(2000); const t2 = await g.evaluate(() => (document.querySelector('#stage3')?.innerText || '').replace(/\s+/g, ' ').slice(0, 80)); out.card = { first: t1, next: t2 }; need(t1 && t2 && t1 !== t2, '访客点开产品或翻下一件不对'); await shot('11_访客翻到下一件', g); }
  console.log(JSON.stringify({ out, errs, bad }, null, 1)); await b.close(); process.exit(bad.length || errs.length ? 1 : 0);
})().catch(e => { console.log('FAILED', e.message, String(e.stack || '').split('\n').slice(1, 4).join(' ; ')); process.exit(1); });
