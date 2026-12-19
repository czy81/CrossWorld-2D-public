// 自查：形象工坊里的「我的名片」+ 拍名片自动填。要先开着万境2D（4400）。测试名片先用 node tools/mkcards.js 生成（都是虚构的人）。
// node tools/check_scan.js
const path = require('path'), fs = require('fs');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const root = path.join(__dirname, '..'), wait = ms => new Promise(r => setTimeout(r, ms)), H = 'http://localhost:4400', card = n => path.join(root, 'tools', 'testcards', n + '.jpg');
(async () => {
  const out = {}, errs = [];
  // 三张测试名片直接交给识别接口，看各认出什么
  for (const n of ['cn', 'kr', 'en_photo']) { const t = Date.now(), r = await (await fetch(H + '/api/card/read', { method: 'POST', body: fs.readFileSync(card(n)) })).json(); out[n] = { ...r.card, ms: Date.now() - t }; }
  out.notImage = (await fetch(H + '/api/card/read', { method: 'POST', body: 'hello' })).status;
  const br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
  const shot = (p, n) => p.screenshot({ path: path.join(root, 'shots', n + '.jpg'), type: 'jpeg', quality: 80 });
  for (const [name, w, h] of [['形象工坊_名片', 1440, 810], ['形象工坊_名片_手机横屏', 812, 375]]) {
    const cx = await br.createBrowserContext(), g = await cx.newPage(); g.on('pageerror', e => errs.push(e.message)); await g.setViewport({ width: w, height: h });
    await g.goto(H + '/', { waitUntil: 'load' }); await g.waitForFunction('document.querySelector("#wsChip").textContent.length > 0', { timeout: 20000 }); await wait(1200);
    const fits = sel => g.$eval(sel, e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth; });
    const r = out[name] = { firstHint: await g.$eval('#wsHint', e => !e.hidden), chip: await g.$eval('#wsChip', e => e.textContent), chipFits: await fits('#wsChip') };
    r.chipCoversEnter = await g.evaluate(() => { const b = e => document.querySelector(e).getBoundingClientRect(), a = b('#wsChip'), c = b('#enter'); return !(a.right <= c.left || c.right <= a.left || a.bottom <= c.top || c.bottom <= a.top); });
    await shot(g, name + '_收起');
    await g.click('#wsChip'); await g.waitForSelector('#mycard .mcbox'); r.buttons = await g.$$eval('#mycard .mcbtn button:not([hidden])', bs => bs.map(b => b.textContent)); r.hintGone = await g.$eval('#wsHint', e => e.hidden);
    const fc = g.waitForFileChooser(); await g.click('#mycard [data-cap=""]'); await (await fc).accept([card('cn')]);
    await g.waitForFunction('/认出|没认出|读不了/.test(document.querySelector("#mycard .cmsg").textContent)', { timeout: 60000 });
    Object.assign(r, await g.evaluate(() => ({ fields: [...document.querySelectorAll('#mycard .cin')].map(i => i.value), msg: document.querySelector('#mycard .cmsg').textContent, photoShown: !!document.querySelector('#mycard .mcimg img') && document.querySelector('#mycard .mcimg img').naturalWidth, boxScrolls: document.querySelector('.mcbox').scrollHeight > document.querySelector('.mcbox').clientHeight + 1 })));
    r.boxFits = await fits('#mycard .mcbox'); await shot(g, name + '_展开');
    await g.click('#mycard .mcx'); await wait(300); r.chipAfter = await g.$eval('#wsChip', e => e.textContent); await shot(g, name + '_填好后收起');
    await g.click('#enter'); await g.waitForFunction('window.__game && window.__game.me', { timeout: 30000 }); await wait(1500);
    await g.reload({ waitUntil: 'load' }); await wait(2500); r.secondVisit = await g.evaluate(() => ({ hint: !document.querySelector('#wsHint').hidden, chip: document.querySelector('#wsChip').textContent, photoKept: (localStorage.wjCardPhoto || '').length > 1000 }));
    await cx.close(); }
  console.log(JSON.stringify({ out, errs }, null, 1)); await br.close(); process.exit(0);
})().catch(e => { console.log('FAILED', e.message); process.exit(1); });
